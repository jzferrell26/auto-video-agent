// Usage:
//   npm run demo:creator -- [checklist|type-cut|pinboard|journal|field-notes|spotlight]
import { spawnSync } from "node:child_process";
import { join, relative } from "node:path";
import { mkdtempSync } from "node:fs";
import { main, outputDirectory, render, ROOT, run, writeJson } from "../engine/pipeline/runtime.mjs";
import { prepareReel, readInput } from "../engine/pipeline/reel-styles/prepare.mjs";
import { probe } from "../engine/pipeline/vsl/common.mjs";
import { checkToolchain } from "../engine/pipeline/vsl/check-toolchain.mjs";

const kit = "engine/pipeline/reel-styles";
const examples = kit + "/example";
const styles = readInput(kit + "/styles.json").styles;

function python() {
  const commands = process.platform === "win32" ? ["py", "python", "python3"] : ["python3", "python"];
  for (const command of commands) {
    const args = command === "py" ? ["-3"] : [];
    const check = spawnSync(command, [...args, "-I", "-c", "import sys; sys.exit(sys.version_info < (3,9))"]);
    if (check.status === 0) return params => run(command, [...args, "-I", kit + "/reel_style.py", ...params]);
  }
  throw new Error("Install Python 3.9+ for the cue sheet, or try npm run demo with Node alone.");
}

export function sampleJob(key) {
  if (!Object.hasOwn(styles, key)) throw new Error("Choose one of " + Object.keys(styles).join(", "));
  const project = readInput(examples + "/project.json");
  if (key !== "checklist") project.content = readInput(examples + "/variants.json")[key];
  const example = readInput(examples + "/anchors.json");
  const indices = styles.checklist.beats.map(beat => example[beat.name]);
  const anchors = Object.fromEntries(styles[key].beats.map((beat, i) => [beat.name, indices[i]]));
  return { project, anchors };
}

function gradient(file, start, end) {
  const source = "gradients=s=540x960:r=30:d=12:seed=12:speed=0.025:x0=50:y0=240:x1=480:y1=720" +
    ":c0=0x" + start + ":c1=0x" + end + ":type=spiral";
  run("ffmpeg", ["-nostdin", "-loglevel", "error", "-n", "-f", "lavfi", "-i", source,
    "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", file]);
}

main(import.meta.url, (args) => {
  if (args.length > 1) throw new Error("Choose one style at a time.");
  const [key = "checklist"] = args;
  const { project, anchors } = sampleJob(key);
  checkToolchain();
  const planner = python();
  const dir = relative(ROOT, mkdtempSync(join(outputDirectory("out"), "creator-")));
  const job = join(dir, "job");
  const media = relative(ROOT, outputDirectory(join(dir, "media")));
  const words = examples + "/words.json";
  const propsPath = join(dir, "props.json");
  const video = join(dir, "proof.mp4");
  writeJson(join(ROOT, dir, "anchors.json"), anchors);
  writeJson(join(ROOT, dir, "project.json"), project);
  planner(["start", key, job, "--anchors", join(dir, "anchors.json")]);
  planner(["plan", job, words, "--fps", "30", "--duration", "12"]);
  const plan = readInput(join(job, "timing/cues.json"));
  const props = prepareReel(plan, readInput(words), project);
  writeJson(join(ROOT, propsPath), props);
  gradient(join(media, "palette.mp4"), "122459", "00A998");
  if (key === "spotlight") gradient(join(media, "blue.mp4"), "182D83", "428BFF");
  if (key === "spotlight" || key === "pinboard") gradient(join(media, "green.mp4"), "055440", "9DDC56");
  render(["render", "src/index.tsx", "ReelStyle", video, "--props=" + propsPath, "--public-dir=" + media,
    "--scale=0.5", "--codec=h264", "--concurrency=2", "--muted"]);
  const stream = probe(join(ROOT, video)).streams.find(s => s.codec_type === "video");
  if (stream?.width !== 540 || stream.height !== 960 || Number(stream.nb_frames) !== props.durationInFrames ||
      stream.codec_name !== "h264" || stream.avg_frame_rate !== "30/1") throw new Error("Unexpected proof format");
  run("ffmpeg", ["-nostdin", "-loglevel", "error", "-xerror", "-i", video, "-f", "null", "-"]);
  console.log("Silent synthetic proof (540x960, 360 frames, full decode): " + video);
  console.log("Review the picture with " + join(job, "timing/cues.csv"));
});
