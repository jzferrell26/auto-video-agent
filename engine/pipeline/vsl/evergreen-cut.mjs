// Usage:
//   npm run cut -- --source <video> --plan <plan.json> --words <words.json> --cuts <cuts.json> --output-dir out/<new-folder>
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { main } from "../runtime.mjs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { assert, fromRoot, inputOptions, localMedia, probe, readJson, receiptPath,
  requireValue, run, validatePlan, validateWords } from "./common.mjs";

export function validateCuts(cuts, plan) {
  validatePlan(plan);
  assert(Array.isArray(cuts?.keepRanges) && cuts.keepRanges.length > 0 && cuts.keepRanges.length <= 100,
    "cuts.keepRanges must contain 1 to 100 frame ranges");
  let previousEnd = 0;
  for (const range of cuts.keepRanges) {
    assert(Number.isSafeInteger(range.startFrame) && Number.isSafeInteger(range.endFrame), "cut bounds must be integers");
    assert(range.startFrame >= previousEnd && range.endFrame > range.startFrame && range.endFrame <= plan.durationInFrames,
      "cut ranges must be sorted, non-overlapping, and inside the source plan");
    previousEnd = range.endFrame;
  }
  return cuts.keepRanges;
}

export function intervalPieces(start, end, ranges, fps) {
  assert(Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start, "invalid timed interval");
  const pieces = [];
  let elapsedFrames = 0;
  for (const range of ranges) {
    const lo = Math.max(start, range.startFrame / fps);
    const hi = Math.min(end, range.endFrame / fps);
    if (hi > lo) pieces.push({ start: elapsedFrames / fps + lo - range.startFrame / fps,
      end: elapsedFrames / fps + hi - range.startFrame / fps });
    elapsedFrames += range.endFrame - range.startFrame;
  }
  return pieces;
}

export function retime(plan, words, cuts) {
  const ranges = validateCuts(cuts, plan);
  validateWords(words, plan);
  const fps = plan.fps;
  const updated = structuredClone(plan);
  updated.durationInFrames = ranges.reduce((n, r) => n + r.endFrame - r.startFrame, 0);
  updated.duration = updated.durationInFrames / fps;
  for (const key of ["shots", "cards", "overlays"]) {
    updated[key] = (plan[key] ?? []).flatMap(item => intervalPieces(item.start, item.end, ranges, fps)
      .map((piece, index) => ({ ...item, ...piece, ...(item.id ? { id: `${item.id}-cut-${index + 1}` } : {}) })));
  }
  updated.soundCues = (plan.soundCues ?? []).flatMap(cue => {
    let elapsed = 0;
    for (const range of ranges) {
      if (cue.time >= range.startFrame / fps && cue.time < range.endFrame / fps) {
        return [{ ...cue, time: elapsed + cue.time - range.startFrame / fps }];
      }
      elapsed += (range.endFrame - range.startFrame) / fps;
    }
    return [];
  });
  // Proof selections refer to the old timeline and must be reauthored.
  delete updated.proofRanges;
  const retimedWords = words.words.flatMap(word => {
    return intervalPieces(word.startMs / 1000, word.endMs / 1000, ranges, fps)
      .map(piece => ({ ...word, startMs: Math.round(piece.start * 1000), endMs: Math.round(piece.end * 1000) }))
      .filter(word => word.endMs > word.startMs);
  });
  // Overlapping words may split across a cut. Keep fragments in output order.
  retimedWords.sort((a, b) => a.startMs - b.startMs);
  return { plan: updated, words: { words: retimedWords } };
}

export function cutFilter(ranges, fps) {
  const filters = [];
  ranges.forEach((range, index) => {
    const samplesPerFrame = 48000 / fps;
    const samples = (range.endFrame - range.startFrame) * samplesPerFrame;
    // fps uses timestamps, not frame count, so a VFR/60fps input keeps normal speed.
    filters.push(`[0:v]setpts=PTS-STARTPTS,fps=${fps},trim=start_frame=${range.startFrame}:end_frame=${range.endFrame},setpts=N/(${fps}*TB)[v${index}]`);
    filters.push(`[0:a]aresample=48000:async=1:first_pts=0,aformat=channel_layouts=stereo,atrim=start_sample=${range.startFrame * samplesPerFrame}:end_sample=${range.endFrame * samplesPerFrame},asetpts=PTS-STARTPTS,apad=whole_len=${samples},atrim=end_sample=${samples}[a${index}]`);
  });
  filters.push(ranges.map((_, i) => `[v${i}]`).join("") + `concat=n=${ranges.length}:v=1:a=0[vout]`);
  filters.push(ranges.map((_, i) => `[a${i}]`).join("") + `concat=n=${ranges.length}:v=0:a=1[aout]`);
  return filters.join(";");
}

export function buildCut({ source, outputDir, plan, words, cuts }) {
  source = localMedia(source);
  const ranges = validateCuts(cuts, plan);
  const retimed = retime(plan, words, cuts);
  const media = probe(source);
  const video = media.streams?.find(s => s.codec_type === "video");
  const audio = media.streams?.find(s => s.codec_type === "audio");
  assert(video?.width === plan.width && video?.height === plan.height && audio, "source dimensions/audio disagree with plan");
  const duration = Number(video.duration ?? media.format?.duration);
  assert(Number.isFinite(duration) && ranges.at(-1).endFrame <= Math.round(duration * plan.fps),
    "kept range exceeds source video duration");
  const outputRoot = fromRoot("out");
  const requested = fromRoot(outputDir);
  const child = relative(outputRoot, requested);
  assert(child && !child.startsWith(`..${sep}`) && child !== ".." && !isAbsolute(child), "output directory must be a new child of repository out/");
  mkdirSync(outputRoot, { recursive: true });
  // Require a direct child so an intermediate symlink cannot redirect writes.
  assert(!child.includes(sep), "output directory must be a direct child of out/");
  assert(realpathSync(outputRoot) === outputRoot, "out/ must not be a symlink");
  mkdirSync(requested); // Exclusive: an existing directory is never overwritten.
  const output = resolve(requested, "cut.mp4");
  run("ffmpeg", ["-nostdin", "-hide_banner", "-nostats", "-v", "error", "-xerror", "-n", ...inputOptions, "-i", source,
    "-filter_complex", cutFilter(ranges, plan.fps), "-map", "[vout]", "-map", "[aout]",
    "-map_metadata", "-1", "-map_chapters", "-1",
    "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
    "-r", String(plan.fps), "-fps_mode", "cfr", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
    "-movflags", "+faststart", output]);
  for (const [name, value] of Object.entries(retimed)) {
    writeFileSync(resolve(requested, `${name}.json`), `${JSON.stringify(value, null, 2)}\n`, { flag: "wx" });
  }
  const encoded = probe(output).streams.find(stream => stream.codec_type === "video");
  assert(Number(encoded?.nb_frames) === retimed.plan.durationInFrames, "Cut frame count disagrees with plan");
  const receipt = { source: receiptPath(source), output: receiptPath(output), keepRanges: ranges,
    fps: plan.fps, outputFrames: retimed.plan.durationInFrames,
    outputDuration: retimed.plan.duration, wordCount: retimed.words.words.length,
    reviewRequired: "Review every cut, word boundary, surviving date reference, and sound tail before rendering." };
  writeFileSync(resolve(requested, "cut-map.json"), `${JSON.stringify(receipt, null, 2)}\n`, { flag: "wx" });
  return receipt;
}

main(import.meta.url, () => {
  const { values } = parseArgs({ options: {
    source: { type: "string" }, plan: { type: "string" }, words: { type: "string" },
    cuts: { type: "string" }, "output-dir": { type: "string" },
  } });
  const path = key => fromRoot(requireValue(values[key], `--${key}`));
  console.log(JSON.stringify(buildCut({ source: path("source"), outputDir: path("output-dir"),
    plan: readJson(path("plan")), words: readJson(path("words")), cuts: readJson(path("cuts")) }), null, 2));
});
