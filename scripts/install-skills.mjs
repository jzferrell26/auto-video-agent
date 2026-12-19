// Only copy the named files. Never traverse a checkout for add-ons or user data.
import { readFileSync, mkdirSync, lstatSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = fileURLToPath(new URL("../", import.meta.url));
export const names = [
  "video-editor", "reel-editor", "storyboard-director", "performance-director",
  "motion-graphics", "heygen-creator", "video-qa",
];
const usage = `Usage: npm run skills:install -- <all|codex|claude|cursor> [skill ...] (--global | --project <existing-folder>) [--dry-run | --check]
Project installs use .agents/skills for Codex and Cursor, .claude/skills for Claude Code.
Global installs use the assistant's own skills directory. Preview with --dry-run.
Omit the names to install all seven. Existing differences stop the install.
Available: ${names.join(", ")}`;

function stat(path) {
  const info = lstatSync(path, { throwIfNoEntry: false });
  if (info?.isSymbolicLink()) throw new Error("Refusing linked path " + path);
  return info;
}

function folder(path, create = false) {
  const entry = stat(path);
  if (entry && !entry.isDirectory()) throw new Error("Expected directory " + path);
  if (!entry && create) mkdirSync(path);
  return Boolean(entry);
}

function file(path) {
  if (!stat(path)?.isFile()) throw new Error("Expected regular file " + path);
  return readFileSync(path);
}

function payload(name) {
  const path = join(root, ".agents", "skills", name);
  for (const part of [".agents", ".agents/skills", ".agents/skills/" + name, ".agents/skills/" + name + "/agents"]) {
    if (!folder(join(root, part))) throw new Error("Missing source " + part);
  }
  return [
    ["SKILL.md", file(join(path, "SKILL.md"))],
    ["agents/openai.yaml", file(join(path, "agents/openai.yaml"))],
    ["LICENSE", file(join(root, "LICENSE"))],
  ];
}

function destinations(target, project) {
  const hosts = target === "all" ? ["codex", "claude", "cursor"] : [target];
  if (project !== undefined) {
    const base = resolve(project);
    if (!folder(base)) throw new Error("Choose an existing folder for installation.");
    if (base === resolve(root)) throw new Error("The toolkit already contains project skills.");
    return new Set(hosts.map(host => join(base, host === "claude" ? ".claude" : ".agents")));
  }
  const settings = { codex: process.env.CODEX_HOME, claude: process.env.CLAUDE_CONFIG_DIR };
  return new Set(hosts.map(host => {
    const path = settings[host] || join(homedir(), "." + host);
    if (!isAbsolute(path) || !folder(dirname(path))) {
      throw new Error("Use an absolute " + host + " configuration path with an existing parent.");
    }
    return resolve(path);
  }));
}

export function install(args) {
  const { positionals: [target, ...selected], values } = parseArgs({
    args, allowPositionals: true, options: {
      global: { type: "boolean" }, project: { type: "string" },
      "dry-run": { type: "boolean" }, check: { type: "boolean" }, help: { type: "boolean" },
    },
  });
  if (values.help || !args.length) return [usage];
  if (!["codex", "cursor", "claude", "all"].includes(target) ||
      Boolean(values.global) === (values.project !== undefined) || values.project === "" ||
      (values.check && values["dry-run"])) {
    throw new Error(usage);
  }
  const chosen = selected.length ? [...new Set(selected)] : names;
  if (chosen.some(name => !names.includes(name))) throw new Error(usage);
  const locations = destinations(target, values.project);
  const entries = chosen.map(name => [name, payload(name)]);
  const jobs = [];
  // Check every requested destination before creating even the first folder.
  for (const parent of locations) {
    const skills = join(parent, "skills");
    folder(parent);
    folder(skills);
    for (const [name, files] of entries) {
      const dest = join(skills, name);
      const exists = folder(dest);
      if (exists) {
        folder(join(dest, "agents"));
        for (const [part, bytes] of files) {
          const path = join(dest, part);
          if (!stat(path)?.isFile() || !file(path).equals(bytes)) {
            throw new Error("Existing skill differs. Review it before installing: " + dest);
          }
        }
      } else if (values.check) {
        throw new Error("Missing skill " + dest);
      }
      jobs.push({ parent, skills, dest, files, exists });
    }
  }

  return jobs.map(({ parent, skills, dest, files, exists }) => {
    if (exists) return "Verified " + dest;
    if (values["dry-run"]) return "Would install " + dest;
    folder(parent, true);
    folder(skills, true);
    mkdirSync(dest);
    mkdirSync(join(dest, "agents"));
    for (const [part, bytes] of files) writeFileSync(join(dest, part), bytes, { flag: "wx" });
    return "Installed " + dest;
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    for (const line of install(process.argv.slice(2))) console.log(line);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
