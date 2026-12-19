// Usage:
//   npm run verify:master -- --master <video> --plan <plan.json> --words <words.json> [--policy <limits.json>] [--metadata-only]
import { createHash } from "node:crypto";
import { main } from "../runtime.mjs";
import { createReadStream } from "node:fs";
import { parseArgs } from "node:util";
import { assert, fromRoot, inputOptions, localMedia, probe, readJson, receiptPath,
  requireValue, run, validatePlan, validateWords, wordText } from "./common.mjs";

const rate = value => {
  const [n, d = 1] = String(value).split("/").map(Number);
  return n / d;
};

export function checkStreams(media, plan) {
  validatePlan(plan);
  assert(Array.isArray(media?.streams), "ffprobe streams are missing");
  const video = media.streams.find(s => s.codec_type === "video");
  const audio = media.streams.find(s => s.codec_type === "audio");
  assert(media.streams.length === 2, "Expected exactly one video stream and one audio stream");
  assert(video?.codec_name === "h264" && ["yuv420p", "yuvj420p"].includes(video.pix_fmt), "expected H.264 8-bit 4:2:0 video");
  assert(video.width === plan.width && video.height === plan.height, "master dimensions disagree with plan");
  assert(Math.abs(rate(video.avg_frame_rate) - plan.fps) < 0.001, "average frame rate disagrees with plan");
  assert(Number(video.nb_frames) === plan.durationInFrames, "frame count disagrees with plan (or is unavailable)");
  assert(audio?.codec_name === "aac" && Number(audio.sample_rate) === 48000 && audio.channels === 2, "expected AAC stereo 48 kHz audio");
  const expectedDuration = plan.durationInFrames / plan.fps;
  const duration = Number(media.format?.duration);
  assert(Math.abs(Number(audio.duration) - expectedDuration) <= 0.15, "audio duration disagrees with plan");
  assert(Number.isFinite(duration) && Math.abs(duration - expectedDuration) <= 0.15, "master duration disagrees with plan");
  return { video, audio, duration };
}

export function checkCadence(frames, plan) {
  assert(Array.isArray(frames) && frames.length === plan.durationInFrames, "decoded frame count disagrees with plan");
  const times = frames.map(f => Number(f.best_effort_timestamp_time));
  assert(times.every(Number.isFinite), "missing frame timestamp");
  // ffprobe prints microseconds. Allow rounding, not missing or duplicated frames.
  assert(Math.abs(times[0]) <= 0.0001, "video does not start at zero");
  for (let i = 1; i < times.length; i++) {
    assert(Math.abs(times[i] - times[i - 1] - 1 / plan.fps) <= 0.0001, `irregular frame cadence at frame ${i}`);
  }
}

export function checkPolicy(plan, words, policy) {
  assert(Array.isArray(words?.words), "words.words must be an array");
  const { forbiddenPhrases: forbidden = [], forbiddenCues = [] } = policy ?? {};
  const keys = ["forbiddenPhrases", "forbiddenCues", "minLufs", "maxLufs", "maxPeakDbfs"];
  assert(policy && typeof policy === "object" && !Array.isArray(policy) &&
    Object.keys(policy).every(k => keys.includes(k)), "Invalid or unknown policy field");
  for (const list of [forbidden, forbiddenCues]) {
    assert(Array.isArray(list) && list.every(p => typeof p === "string" && p.trim()), "Policy entries must contain text");
  }
  for (const key of ["minLufs", "maxLufs", "maxPeakDbfs"]) {
    assert(policy[key] === undefined || Number.isFinite(policy[key]), "Invalid loudness limit");
  }
  const normalize = text => text.toLowerCase().replace(/\s+/g, " ");
  const strings = value => typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
  // Join word tokens so phrases spanning adjacent words are checked too.
  const text = normalize([...strings(plan.cards), ...strings(plan.overlays), words.words.map(wordText).join(" ")].join(" "));
  assert(!forbidden.some(phrase => text.includes(normalize(phrase.trim()))), "forbidden authoring text");
  const cues = normalize(strings(plan.soundCues).join(" "));
  assert(!forbiddenCues.some(label => cues.includes(normalize(label.trim()))), "forbidden sound cue");
  return { forbiddenPhrasesChecked: forbidden.length, forbiddenCuesChecked: forbiddenCues.length,
    scope: "Authoring text and cue metadata only. Not OCR, speech recognition, or an audit of baked-in audio." };
}

export function parseLoudness(stderr) {
  const summary = stderr.slice(stderr.lastIndexOf("Summary:"));
  const value = pattern => {
    const match = summary.match(pattern);
    assert(match, "FFmpeg loudness summary is missing or non-finite");
    const number = Number(match[1]);
    assert(Number.isFinite(number), "non-finite loudness measurement");
    return number;
  };
  return { integratedLufs: value(/I:\s+(-?[\d.]+)\s+LUFS/), loudnessRangeLu: value(/LRA:\s+(-?[\d.]+)\s+LU/),
    truePeakDbfs: value(/Peak:\s+(-?[\d.]+)\s+dBFS/) };
}

export async function verifyMaster({ master, plan, words, policy = {}, metadataOnly = false }) {
  validatePlan(plan);
  validateWords(words, plan);
  const authoring = checkPolicy(plan, words, policy);
  const limits = { minLufs: policy.minLufs ?? -24, maxLufs: policy.maxLufs ?? -12, maxPeakDbfs: policy.maxPeakDbfs ?? -1 };
  assert(Object.values(limits).every(Number.isFinite) && limits.minLufs <= limits.maxLufs && limits.maxPeakDbfs <= 0,
    "invalid loudness policy");
  const path = localMedia(master);
  const streams = checkStreams(probe(path), plan);
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  const sha256 = hash.digest("hex");
  let loudness = null;
  if (!metadataOnly) {
    const frames = JSON.parse(run("ffprobe", ["-v", "error", ...inputOptions, "-select_streams", "v:0", "-show_frames",
      "-show_entries", "frame=best_effort_timestamp_time", "-of", "json", path]).stdout).frames;
    checkCadence(frames, plan);
    const decoded = run("ffmpeg", ["-nostdin", "-hide_banner", "-nostats", "-xerror", ...inputOptions, "-i", path,
      "-map", "0:v:0", "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"]);
    loudness = parseLoudness(decoded.stderr);
    assert(loudness.integratedLufs >= limits.minLufs && loudness.integratedLufs <= limits.maxLufs, "integrated loudness is outside policy");
    assert(loudness.truePeakDbfs <= limits.maxPeakDbfs, "true peak exceeds policy");
  }
  return { status: metadataOnly ? "metadata-only" : "passed", master: receiptPath(path), sha256, ...streams, loudness, limits, authoring,
    fullDecode: !metadataOnly, perFrameCadence: !metadataOnly,
    humanReviewRequired: "Watch every edit and overlay. Listen for changing dialogue level, speed, cut words, music masking, and unwanted effects. Check skin tones and PII." };
}

main(import.meta.url, async () => {
  const { values } = parseArgs({ options: { master: { type: "string" }, plan: { type: "string" }, words: { type: "string" },
    policy: { type: "string" }, "metadata-only": { type: "boolean" } } });
  const path = key => fromRoot(requireValue(values[key], `--${key}`));
  console.log(JSON.stringify(await verifyMaster({ master: path("master"), plan: readJson(path("plan")), words: readJson(path("words")),
    policy: values.policy ? readJson(path("policy")) : {}, metadataOnly: values["metadata-only"] }), null, 2));
});
