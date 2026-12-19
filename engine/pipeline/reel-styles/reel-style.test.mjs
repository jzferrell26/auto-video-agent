import assert from "node:assert/strict";
import { test } from "vitest";
import { validateProps } from "../validate-props.mjs";
import { reelEdition, reelStyles } from "../../reel-style.mjs";
import { prepareReel, readInput } from "./prepare.mjs";
import { sampleJob } from "../../../scripts/creator-proof.mjs";

const kit = "engine/pipeline/reel-styles";
const catalog = readInput(kit + "/styles.json");
const words = readInput(kit + "/example/words.json");
const first = {
  edition: reelEdition, style: "Checklist", fps: 30, duration: 12,
  cues: [{ move: "headline", word_index: 1, word: "teal", frame: 15 }],
};
const project = { videoSrc: "palette.mp4", content: { headline: { lines: ["Mix teal"] } } };
const fixture = prepareReel(first, words, project);
const check = overrides => validateProps("ReelStyle", { ...fixture, ...overrides });

test("all six public styles have complete, renderable sample jobs", () => {
  assert.equal(reelStyles.length, 6);
  for (const [key, preset] of Object.entries(catalog.styles)) {
    const { project, anchors } = sampleJob(key);
    const cues = preset.beats.map(({ name }) => {
      const word_index = anchors[name];
      const { word, start } = words[word_index];
      return { word_index, word, move: name, frame: Math.round(30 * start) };
    });
    const props = prepareReel({ ...first, style: preset.name, cues }, words, project);
    assert.deepEqual(validateProps("ReelStyle", props), []);
    assert.equal(props.durationInFrames, 360);
    assert.equal(props.captions[1].startMs, 500);
  }
  assert.throws(() => sampleJob("unknown"), /Choose/);
});

test("the planner and project must agree with the selected words", () => {
  assert.throws(() => prepareReel(first, [], project), /disagree/);
  assert.throws(() => prepareReel(first, words.map(w => ({ ...w, start: w.start * 0.8 })), project), /Stale/);
  assert.throws(() => prepareReel(first, words, { ...project, content: { unused: {} } }), /Unused/);
  assert.throws(() => prepareReel({ ...first, edition: "other" }, words, project), /Expected/);
  assert.throws(() => prepareReel(first, words, { ...project, accidental: true }));
});

test("a decimal duration only rounds up for a genuine partial frame", () => {
  const frames = duration => prepareReel({ ...first, duration }, words.slice(0, 2), project).durationInFrames;
  assert.equal(frames(8.3), 249);
  assert.equal(frames(8.301), 250);
});

test("malformed or missing copy, unsafe media, out-of-order moves and bad times are refused", () => {
  for (const videoSrc of ["../other.mp4", "https://example.org/test.mp4", "a.png", "a/%2e%2e/b.mp4",
    "a/.. /b.mp4", "/root.mp4", "file.mp4?x=1", "a\\b.mp4", "a//b.mov"]) {
    assert.ok(check({ videoSrc }).length, videoSrc);
  }
  for (const props of [
    { style: "Unknown" }, { accent: "red" }, { fps: 0 }, { cues: [] }, { cues: [null] },
    { cues: [{ frame: 0 }] }, { cues: [{ move: "unknown", frame: 1 }] },
    { cues: [{ move: "headline", frame: 360, lines: ["Late"] }] },
    { cues: [{ move: "next step", frame: 2, lines: ["Missing first"] }] },
    { cues: [{ move: "count", frame: 1, lines: ["2"] }] },
    { cues: [{ move: "return", frame: 1, lines: ["Unused"] }] },
    { cues: [...fixture.cues, ...fixture.cues] },
    { style: "Type Cut", cues: [{ move: "masks", frame: 0, lines: ["Too", "few"] }] },
    { style: "Spotlight", cues: [{ move: "first detail", frame: 0 }] },
    { style: "Pinboard", cues: [{ move: "framed insert", frame: 0, asset: "../other.mp4" }] },
    { captions: [{ word: "Past", startMs: 500, endMs: 12001 }] },
    { captions: [{ word: " ", startMs: 0, endMs: 20 }] },
  ]) assert.ok(check(props).length, JSON.stringify(props));
});
