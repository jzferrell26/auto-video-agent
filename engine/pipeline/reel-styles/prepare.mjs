// Usage:
//   npm run reel:prepare -- <cues.json> <words.json> <project.json> <new-props.json>
import { readFileSync } from "node:fs";
import { dirname, relative, sep } from "node:path";
import { z } from "zod";
import { assertInsideRoot, main, outputDirectory, ROOT, writeJson } from "../runtime.mjs";
import { reelEdition, reelStyles } from "../../reel-style.mjs";
import { assertValidProps } from "../validate-props.mjs";

const projectSchema = z.strictObject({
  videoSrc: z.string(),
  accent: z.string().optional(),
  content: z.record(z.string(), z.strictObject({
    lines: z.array(z.string()).optional(), asset: z.string().optional(),
  })).default({}),
});

export function prepareReel(plan, words, project) {
  if (plan?.edition !== reelEdition || !Array.isArray(plan.cues) || !Array.isArray(words)) {
    throw new Error("Expected a " + reelEdition + " plan and timed word list");
  }
  if (!reelStyles.some(style => style.name === plan.style) ||
      !Number.isFinite(plan.duration) || plan.duration <= 0 || !Number.isFinite(plan.fps)) {
    throw new Error("Unknown style or invalid timeline");
  }
  const { content, videoSrc, accent } = projectSchema.parse(project);
  for (const name of Object.keys(content)) {
    if (!plan.cues.some(cue => cue.move === name)) throw new Error("Unused move in project copy: " + name);
  }
  const cues = plan.cues.map(({ move, word_index, word, frame }) => {
    const anchor = words[word_index];
    if (!Number.isSafeInteger(word_index) || !anchor || anchor.word !== word) {
      throw new Error("Plan and transcript disagree at " + move);
    }
    if (frame !== Math.floor(anchor.start * plan.fps + 0.5)) {
      throw new Error("Stale timing at " + move + ". Rebuild the plan.");
    }
    return { move, frame, ...content[move] };
  });
  const captions = words.map(({ word, start, end }, index) => {
    const stop = end === undefined ? Math.min(start + 0.65, words[index + 1]?.start ?? plan.duration) : end;
    if (!Number.isFinite(start) || !Number.isFinite(stop) || stop > plan.duration) {
      throw new Error("Bad word timing at " + index);
    }
    return { word, startMs: start * 1000, endMs: stop * 1000 };
  });
  const props = {
    style: plan.style, videoSrc, accent, fps: plan.fps,
    // Match the Python planner. Ignore floating-point noise at whole frames.
    durationInFrames: Math.max(1, Math.ceil(plan.duration * plan.fps - 1e-9)), cues, captions,
  };
  assertValidProps("ReelStyle", props);
  return props;
}

export function readInput(path) {
  return JSON.parse(readFileSync(assertInsideRoot(path), "utf8").replace(/^\uFEFF/, ""));
}

main(import.meta.url, args => {
  if (args.length !== 4) throw new Error("Expected cues.json words.json project.json new-props.json");
  const [timing, words, project, dest] = args;
  const plan = readInput(timing);
  const props = prepareReel(plan, readInput(words), readInput(project));
  const target = assertInsideRoot(dest, "Props destination");
  const [folder] = relative(ROOT, target).split(sep);
  if (!["tmp", "brand-props", "out"].includes(folder) || !target.endsWith(".json")) {
    throw new Error("Write props JSON under tmp/, brand-props/ or out/");
  }
  outputDirectory(relative(ROOT, dirname(target)));
  writeJson(target, props);
  console.log("Prepared " + relative(ROOT, target));
});
