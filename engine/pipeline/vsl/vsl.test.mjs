import assert from "node:assert/strict";
import { test } from "vitest";
import { cutFilter, intervalPieces, retime, validateCuts } from "./evergreen-cut.mjs";
import { checkCadence, checkPolicy, checkStreams, parseLoudness } from "./verify-master.mjs";
import { localMedia, readJson, validateWords } from "./common.mjs";

const plan = { width: 320, height: 180, fps: 30, durationInFrames: 120,
  shots: [{ id: "wide", start: 0, end: 4 }], cards: [], overlays: [],
  soundCues: [{ time: 0.5 }, { time: 1.5 }, { time: 2.5 }], proofRanges: { old: [0, 4] } };
const cuts = { keepRanges: [{ startFrame: 0, endFrame: 30 }, { startFrame: 60, endFrame: 120 }] };
const words = { words: [{ text: "keep", startMs: 100, endMs: 300 }, { text: "remove", startMs: 1200, endMs: 1800 }, { text: "later", startMs: 2200, endMs: 2500 }] };

test("cuts are sorted integer half-open ranges with no speed multiplier", () => {
  assert.equal(validateCuts(cuts, plan).length, 2);
  for (const keepRanges of [[], [{ startFrame: 0.1, endFrame: 2 }], [{ startFrame: 30, endFrame: 20 }],
    [{ startFrame: 0, endFrame: 121 }], [{ startFrame: 0, endFrame: 31 }, { startFrame: 30, endFrame: 60 }]]) {
    assert.throws(() => validateCuts({ keepRanges }, plan));
  }
  assert.throws(() => validateCuts(cuts, { ...plan, fps: 29.97 }));
});

test("media and data inputs stay in the checkout", () => {
  assert.throws(() => localMedia("../outside.mp4"), /inside/);
  assert.throws(() => localMedia("package.json"), /local/);
  assert.throws(() => readJson("../words.json"), /inside/);
});

test("rejects misplaced authoring data even if that section would be cut", () => {
  assert.throws(() => retime({ ...plan, cards: [{ start: 1, end: 5 }] }, words, cuts), /interval/);
  assert.throws(() => retime(plan, { words: words.words.slice().reverse() }, cuts), /timing/);
  assert.throws(() => retime({ ...plan, soundCues: [{ time: 4 }] }, words, cuts), /cue/);
});

test("retiming splits crossing intervals and removes words and cues in discarded footage", () => {
  const result = retime(plan, words, cuts);
  assert.equal(result.plan.durationInFrames, 90);
  assert.equal(result.plan.duration, 3);
  assert.deepEqual(result.plan.shots.map(({ start, end }) => ({ start, end })), [{ start: 0, end: 1 }, { start: 1, end: 3 }]);
  assert.deepEqual(result.plan.soundCues, [{ time: 0.5 }, { time: 1.5 }]);
  assert.equal(result.words.words.length, 2);
  assert.equal(result.words.words[1].startMs, 1200);
  assert.equal(result.plan.proofRanges, undefined);
  assert.equal(plan.durationInFrames, 120);
  assert.equal(words.words.length, 3);
});

test("split fragments of overlapping words remain ordered for verification", () => {
  const result = retime(plan, { words: [
    { text: "long", startMs: 700, endMs: 2010 },
    { text: "short", startMs: 950, endMs: 1020 },
  ] }, cuts);
  assert.deepEqual(result.words.words.map(w => w.startMs), [700, 950, 1000]);
  validateWords(result.words, result.plan);
});

test("cut boundary is half open, bad timing is rejected", () => {
  assert.deepEqual(intervalPieces(1, 2, cuts.keepRanges, 30), []);
  assert.deepEqual(intervalPieces(2, 3, cuts.keepRanges, 30), [{ start: 1, end: 2 }]);
  assert.throws(() => intervalPieces(NaN, 1, cuts.keepRanges, 30));
  assert.throws(() => retime(plan, { words: [{ text: "broken", startMs: 100, endMs: 90 }] }, cuts));
});

test("filter normalizes by timestamps before trimming and keeps audio concat separate", () => {
  const filter = cutFilter(cuts.keepRanges, 30);
  assert.match(filter, /fps=30,trim=start_frame=60:end_frame=120,setpts=N\/\(30\*TB\)/);
  assert.match(filter, /atrim=start_sample=96000:end_sample=192000/);
  assert.match(filter, /concat=n=2:v=1:a=0/);
  assert.match(filter, /concat=n=2:v=0:a=1/);
  assert.doesNotMatch(filter, /atempo|eq=|colorbalance|saturation/);
});

const media = { format: { duration: "4.01" }, streams: [
  { codec_type: "video", codec_name: "h264", pix_fmt: "yuv420p", width: 320, height: 180, avg_frame_rate: "30/1", nb_frames: "120" },
  { codec_type: "audio", codec_name: "aac", sample_rate: "48000", channels: 2, duration: "4" },
] };
test("stream gate checks frame count, duration, pixel format, and audio", () => {
  assert.equal(checkStreams(media, plan).video.width, 320);
  assert.throws(() => checkStreams(media, { ...plan, durationInFrames: 121 }), /frame count/);
  assert.throws(() => checkStreams({ ...media, format: { duration: "6" } }, plan), /duration/);
  assert.throws(() => checkStreams({ streams: [] }, plan));
  const broken = structuredClone(media); broken.streams[1].channels = 1;
  assert.throws(() => checkStreams(broken, plan), /stereo/);
  const truncated = structuredClone(media); truncated.streams[1].duration = "1.5";
  assert.throws(() => checkStreams(truncated, plan), /audio duration/);
  assert.throws(() => checkStreams({ ...media, streams: [...media.streams, media.streams[1]] }, plan), /exactly/);
  const fullRange = structuredClone(media); fullRange.streams[0].pix_fmt = "yuvj420p";
  assert.equal(checkStreams(fullRange, plan).video.pix_fmt, "yuvj420p");
  fullRange.streams[0].pix_fmt = "yuv444p";
  assert.throws(() => checkStreams(fullRange, plan), /4:2:0/);
});

test("cadence check rejects a timestamp gap even when average FPS could pass", () => {
  const frames = Array.from({ length: 120 }, (_, i) => ({ best_effort_timestamp_time: (i / 30).toFixed(6) }));
  checkCadence(frames, plan);
  frames[60].best_effort_timestamp_time = "2.1";
  assert.throws(() => checkCadence(frames, plan), /frame 60/);
  assert.throws(() => checkCadence(frames.slice(1), plan), /frame count/);
});

test("policy detects multiword dates and user-defined cue labels", () => {
  const dateWords = { words: [{ text: "September" }, { text: "10" }] };
  assert.throws(() => checkPolicy(plan, dateWords, { forbiddenPhrases: ["September 10"] }), /forbidden/);
  assert.throws(() => checkPolicy(plan, { words: [{ word: " September" }, { word: " 10" }] },
    { forbiddenPhrases: ["September 10"] }), /forbidden/);
  assert.throws(() => checkPolicy({ ...plan, soundCues: [{ file: "Bell.wav" }] }, words, { forbiddenCues: ["bell"] }), /sound cue/);
  assert.equal(checkPolicy(plan, words, {}).forbiddenCuesChecked, 0);
  assert.throws(() => checkPolicy(plan, words, { forbiddenCue: ["bell"] }), /policy/);
  assert.throws(() => checkPolicy(plan, words, { forbiddenPhrases: [""] }));
});

test("the original faster-whisper word field is preserved through retiming", () => {
  const result = retime(plan, { words: [{ word: " Later", startMs: 2200, endMs: 2500, probability: 0.9 }] }, cuts);
  assert.deepEqual(result.words.words, [{ word: " Later", startMs: 1200, endMs: 1500, probability: 0.9 }]);
});

test("loudness parser requires complete finite summary measurements", () => {
  assert.deepEqual(parseLoudness("Summary:\n I: -16.8 LUFS\n LRA: 3.0 LU\n Peak: -3.7 dBFS"),
    { integratedLufs: -16.8, loudnessRangeLu: 3, truePeakDbfs: -3.7 });
  assert.throws(() => parseLoudness(""));
  assert.throws(() => parseLoudness("Summary:\n I: -inf LUFS\n LRA: 0 LU\n Peak: -inf dBFS"));
});
