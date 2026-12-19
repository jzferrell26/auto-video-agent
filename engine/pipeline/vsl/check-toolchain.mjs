import { main } from "../runtime.mjs";
import { run } from "./common.mjs";

export function checkToolchain() {
  const versions = { node: process.version };
  for (const command of ["ffmpeg", "ffprobe"]) {
    try {
      versions[command] = run(command, ["-version"]).stdout.split(/\r?\n/)[0];
    } catch {
      throw new Error("Could not launch " + command + ". Install FFmpeg and check PATH.");
    }
  }
  return versions;
}

main(import.meta.url, () => console.log(checkToolchain()));
