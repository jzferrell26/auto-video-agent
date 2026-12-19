import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { relative, sep } from "node:path";
import { assertInsideRoot, ROOT as REPO_ROOT } from "../runtime.mjs";

export const fromRoot = (path) => assertInsideRoot(path);
export const readJson = (path) => JSON.parse(readFileSync(fromRoot(path), "utf8").replace(/^\uFEFF/, ""));
export const receiptPath = path => relative(REPO_ROOT, path).split(sep).join("/");

export function localMedia(path) {
  const file = realpathSync(fromRoot(path));
  assert(/\.(mp4|mov|webm|mkv)$/i.test(file) && statSync(file).isFile(), "Use a local MP4, MOV, WebM or MKV file");
  return file;
}

// Restrict demuxing to local containers, including when a playlist has a video extension.
export const inputOptions = ["-protocol_whitelist", "file", "-format_whitelist", "mov,matroska,webm"];
export function requireValue(value, label) {
  if (!value) throw new Error(`${label} is required`);
  return value;
}
export function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: REPO_ROOT, encoding: "utf8", shell: false, maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status}): ${result.stderr}`);
  return result;
}
export function assert(condition, message) {
  if (!condition) throw new Error(message);
}
export function wordText(word) {
  const value = word?.text ?? word?.word;
  assert(typeof value === "string" && value.trim(), "word.text or word.word must contain text");
  return value;
}
export function validatePlan(plan) {
  assert(plan && typeof plan === "object", "plan must be an object");
  for (const key of ["width", "height", "durationInFrames"]) {
    assert(Number.isSafeInteger(plan[key]) && plan[key] > 0, `plan.${key} must be a positive integer`);
  }
  assert([24, 25, 30, 50, 60].includes(plan.fps), "plan.fps must be 24, 25, 30, 50, or 60");
  const duration = plan.durationInFrames / plan.fps;
  for (const key of ["shots", "cards", "overlays", "soundCues"]) {
    if (plan[key] === undefined) continue;
    assert(Array.isArray(plan[key]), "Expected an array for " + key);
    for (const item of plan[key]) {
      if (key === "soundCues") {
        assert(Number.isFinite(item?.time) && item.time >= 0 && item.time < duration, "Invalid sound cue time");
      } else {
        assert(Number.isFinite(item?.start) && Number.isFinite(item.end) &&
          item.start >= 0 && item.end > item.start && item.end <= duration + 1e-6, "Invalid interval in " + key);
      }
    }
  }
  return plan;
}

export function validateWords(words, plan) {
  assert(Array.isArray(words?.words), "words.words must be an array");
  let previous = 0;
  for (const word of words.words) {
    wordText(word);
    assert(Number.isFinite(word.startMs) && Number.isFinite(word.endMs) &&
      word.startMs >= previous && word.endMs > word.startMs &&
      word.endMs <= Math.ceil(1000 * plan.durationInFrames / plan.fps), "Invalid word timing");
    previous = word.startMs;
  }
}

export function probe(path) {
  return JSON.parse(run("ffprobe", [
    "-v", "error", ...inputOptions, "-show_entries",
    "format=duration,size:stream=codec_type,codec_name,width,height,pix_fmt,color_range,color_space,r_frame_rate,avg_frame_rate,nb_frames,duration,sample_rate,channels",
    "-of", "json", localMedia(path),
  ]).stdout);
}
