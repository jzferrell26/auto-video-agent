import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync,
  rmSync, symlinkSync, unlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { test } from "vitest";
import { install, names } from "../scripts/install-skills.mjs";
import { ROOT } from "../engine/pipeline/runtime.mjs";

const source = join(ROOT, ".agents/skills");
const bridge = join(ROOT, ".claude/skills");
const read = path => readFileSync(path, "utf8").replaceAll("\r\n", "\n");

function workspace(t) {
  const parent = realpathSync(tmpdir());
  const dir = realpathSync(mkdtempSync(join(parent, "video skills test-")));
  t.onTestFinished(() => {
    assert.equal(dirname(dir), parent);
    assert.ok(basename(dir).startsWith("video skills test-"));
    assert.equal(realpathSync(dir), dir);
    rmSync(dir, { recursive: true });
  });
  return dir;
}

test("both project entry points resolve to the same seven distinct skills", () => {
  const { scripts } = JSON.parse(read(join(ROOT, "package.json")));
  assert.equal(names.length, 7);
  assert.equal(new Set(names).size, 7);
  const descriptions = new Set();
  for (const name of names) {
    const entry = join(bridge, name, "SKILL.md");
    const full = join(source, name, "SKILL.md");
    const [front, body] = read(full).split("\n---\n");
    const [header, loader] = read(entry).split("\n---\n");
    assert.equal(header, front);
    assert.equal(front.split("\n")[1], "name: " + name);
    const description = front.match(/^description: (.+)$/m)?.[1];
    assert.ok(description && body.trim().length);
    descriptions.add(description);
    for (const [, command] of body.matchAll(/npm run ([a-z:-]+)/g)) {
      assert.ok(Object.hasOwn(scripts, command), name + " references unknown command " + command);
    }
    for (const [, ref] of body.matchAll(/`((?:engine|docs)\/[\w./-]+)`/g)) {
      assert.ok(existsSync(join(ROOT, ref)), name + " references missing file " + ref);
    }
    const link = loader.match(/\]\(([^)]+)\)/)?.[1];
    assert.equal(resolve(dirname(entry), link), full);
    const metadata = read(join(source, name, "agents/openai.yaml"));
    const field = key => JSON.parse(metadata.match(new RegExp("^  " + key + ": (.+)$", "m"))[1]);
    assert.ok(field("default_prompt").includes("$" + name));
    assert.ok(field("display_name"));
    assert.ok(field("short_description").length <= 64);
  }
  assert.equal(descriptions.size, names.length);
});

test("all installs complete standalone copies, keeps unrelated files and verifies without writing", t => {
  const dir = workspace(t);
  const args = ["all", "--project", dir];
  const local = join(dir, ".agents/skills/unrelated");
  mkdirSync(local, { recursive: true });
  writeFileSync(join(local, "SKILL.md"), "mine");
  assert.equal(install([...args, "--dry-run"]).length, 14);
  assert.throws(() => install([...args, "--check"]), /Missing skill/);
  assert.deepEqual(readdirSync(dir), [".agents"]);
  assert.deepEqual(readdirSync(dirname(local)), ["unrelated"]);
  assert.equal(install(args).length, 14);
  for (const host of [".agents", ".claude"]) {
    for (const name of names) {
      const dest = join(dir, host, "skills", name);
      assert.deepEqual(readdirSync(dest).sort(), ["LICENSE", "SKILL.md", "agents"]);
      assert.deepEqual(readdirSync(join(dest, "agents")), ["openai.yaml"]);
      for (const part of ["SKILL.md", "agents/openai.yaml"]) {
        assert.equal(read(join(dest, part)), read(join(source, name, part)));
      }
      assert.equal(read(join(dest, "LICENSE")), read(join(ROOT, "LICENSE")));
    }
  }
  assert.equal(read(join(local, "SKILL.md")), "mine");
  assert.ok(install(args).every(line => line.startsWith("Verified ")));
  assert.equal(install([...args, "--check"]).length, 14);
});

for (const [host, directory] of [["codex", ".codex"], ["cursor", ".cursor"], ["claude", ".claude"]]) {
  test(host + " installs a selected skill under an isolated user home", t => {
    const home = workspace(t);
    const script = join(ROOT, "scripts/install-skills.mjs");
    execFileSync(process.execPath, [script, host, "video-qa", "--global"], {
      env: { ...process.env, USERPROFILE: home, HOME: home, CODEX_HOME: "", CLAUDE_CONFIG_DIR: "" },
    });
    assert.deepEqual(readdirSync(home), [directory]);
    assert.deepEqual(readdirSync(join(home, directory, "skills")), ["video-qa"]);
  });
}

test("global install respects custom config folders and verifies all three native locations", t => {
  const home = workspace(t);
  const env = {
    ...process.env, USERPROFILE: home, HOME: home,
    CODEX_HOME: join(home, "custom-codex"), CLAUDE_CONFIG_DIR: join(home, "custom-claude"),
  };
  const args = [join(ROOT, "scripts/install-skills.mjs"), "all", "--global"];
  execFileSync(process.execPath, [...args, "--dry-run"], { env });
  assert.deepEqual(readdirSync(home), []);
  execFileSync(process.execPath, args, { env });
  execFileSync(process.execPath, [...args, "--check"], { env });
  assert.deepEqual(readdirSync(home).sort(), [".cursor", "custom-claude", "custom-codex"]);
  for (const folder of readdirSync(home)) {
    assert.deepEqual(readdirSync(join(home, folder, "skills")).sort(), [...names].sort());
  }
});

test("a conflict at the last destination prevents earlier writes", t => {
  const dir = workspace(t);
  const args = ["all", "--project", dir];
  install(["claude", "video-qa", "--project", dir]);
  const custom = join(dir, ".claude/skills/video-qa/SKILL.md");
  writeFileSync(custom, "my local changes");
  assert.throws(() => install(args), /differs/);
  assert.throws(() => install(["claude", "video-qa", "--project", dir, "--check"]), /differs/);
  assert.equal(read(custom), "my local changes");
  assert.equal(existsSync(join(dir, ".agents")), false);
});

test("bad arguments, unknown names and ambiguous scopes never start an install", t => {
  const dir = workspace(t);
  assert.throws(() => install(["all"]), /Usage/);
  for (const args of [["other"], ["codex", "../other"], ["all", "--global"],
    ["claude", "--force"], ["cursor", "--dry-run", "--check"]]) {
    assert.throws(() => install([...args, "--project", dir]));
  }
  assert.deepEqual(readdirSync(dir), []);
});

test("a linked destination cannot redirect installation", t => {
  const dir = workspace(t);
  const outside = join(dir, "untouched");
  mkdirSync(outside);
  const link = join(dir, ".claude");
  symlinkSync(outside, link, process.platform === "win32" ? "junction" : "dir");
  try {
    assert.throws(() => install(["all", "--project", dir]), /linked/);
    assert.deepEqual(readdirSync(outside), []);
    assert.equal(existsSync(join(dir, ".agents")), false);
  } finally {
    unlinkSync(link);
  }
});
