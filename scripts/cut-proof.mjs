// Usage:
//   npm run demo:cut
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { main, outputDirectory, run, writeJson } from "../engine/pipeline/runtime.mjs";
import { buildCut } from "../engine/pipeline/vsl/evergreen-cut.mjs";
import { readJson, receiptPath } from "../engine/pipeline/vsl/common.mjs";
import { checkToolchain } from "../engine/pipeline/vsl/check-toolchain.mjs";
import { verifyMaster } from "../engine/pipeline/vsl/verify-master.mjs";

main(import.meta.url, async () => {
  checkToolchain();
  const dir = mkdtempSync(join(outputDirectory("out"), "practice-"));
  const source = join(dir, "pattern.mp4");
  const outputDir = dir + "-cut";
  const example = name => readJson("engine/examples/vsl/" + name + ".json");
  run("ffmpeg", ["-nostdin", "-loglevel", "error", "-n",
    "-f", "lavfi", "-i", "testsrc2=s=320x180:r=60:d=4",
    "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000:duration=4",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-ac", "2", source]);
  const result = buildCut({ source, outputDir, plan: example("plan"), words: example("words"), cuts: example("cuts") });
  const receipt = await verifyMaster({
    master: result.output, plan: readJson(join(outputDir, "plan.json")),
    words: readJson(join(outputDir, "words.json")), policy: example("policy"),
  });
  if (result.wordCount !== 2 || result.outputFrames !== 90) throw new Error("Unexpected practice cut");
  const path = join(outputDir, "review.json");
  writeJson(path, receipt);
  console.log("Synthetic pattern and tone: " + result.output);
  console.log("Technical checks " + receipt.status + ". Review " + receiptPath(path));
});
