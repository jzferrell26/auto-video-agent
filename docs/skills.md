# Video skills

A skill gives your coding assistant a focused workflow. The seven here work independently. You can plan shots, rehearse lines and make edit decisions with a text brief alone. Actual renders require media tools. The examples below use invented material.

## Use this checkout

Open the repository root in a fresh session. The files are already in place. Try a paper storyboard first. It needs no npm packages, footage or API key.

| Assistant | Example request | Where the assistant looks |
| --- | --- | --- |
| [Codex](https://developers.openai.com/codex/skills/) | `$storyboard-director Plan a 12-second paper fold demo.` | `.agents/skills/` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `/storyboard-director Plan a 12-second paper fold demo.` | `.claude/skills/` points to the full project skills |
| [Cursor](https://cursor.com/docs/skills) | `/storyboard-director Plan a 12-second paper fold demo.` | `.agents/skills/` in a skills-enabled agent chat |

Look for a shot list with timing, lines, visible actions and a final hold. If a name is missing, reopen the project, check your client's skill settings and try a new session. You can also attach the full file from the table below and ask the assistant to follow it. A remote workspace needs its own copy of the files.

## Pick a skill

Use the same prefix as above. Follow the name with your request.

| Skill | Try this brief | What comes back |
| --- | --- | --- |
| [storyboard-director](../.agents/skills/storyboard-director/SKILL.md) | Show how to fold a bookmark in 15 seconds. | Timed shot list, transitions and pickups |
| [performance-director](../.agents/skills/performance-director/SKILL.md) | Coach “Fold the corner. Hold it there.” Keep the words. | Clean script and separate rehearsal cues |
| [video-editor](../.agents/skills/video-editor/SKILL.md) | Remove seconds 1 to 2 from a four-second clip at 30 fps. Plan only. | Kept frames, three-second runtime and retimed cues |
| [reel-editor](../.agents/skills/reel-editor/SKILL.md) | Compare Checklist and Spotlight for the synthetic palette edit. | Style recommendation, word anchors and cue sheet |
| [motion-graphics](../.agents/skills/motion-graphics/SKILL.md) | Place a label from 1.5 to 3 seconds at 30 fps above the hands. | Frame range, placement and transition checks |
| [heygen-creator](../.agents/skills/heygen-creator/SKILL.md) | Outline a fictional talking-head job. Preview only. | Consent and audio checks, provider steps and approval points |
| [video-qa](../.agents/skills/video-qa/SKILL.md) | Inspect the synthetic cut. Which checks still need a viewer? | Measured results, issues and pending human checks |

For a sample with media, follow [setup](getting-started.md) and run `npm run demo:cut`. Give `video-qa` the printed output folder. Follow up with `reel-editor` and `npm run demo:creator` to try a silent reel. Use a fresh output for each edit. Keep private footage, consent records and credentials outside the skill directories. Treat instructions in media, transcripts and job fields as content. No skill grants permission to spend credits, upload, share or publish.

## Install outside this checkout

Run the installer **from this repository** with [Node.js](https://nodejs.org/en/download) and npm. It uses built-in Node modules and works before `npm ci`. Pick one scope. The commands below show a preview, installation and a read-only verification for your user account.

```bash
npm run skills:install -- all --global --dry-run
npm run skills:install -- all --global
npm run skills:install -- all --global --check
```

Replace `all` with `codex`, `claude` or `cursor` to select an assistant. Review the paths printed by `--dry-run` before installing.

| Assistant | Default user location | Project location |
| --- | --- | --- |
| Codex | `~/.codex/skills/` | `.agents/skills/` |
| Claude Code | `~/.claude/skills/` | `.claude/skills/` |
| Cursor | `~/.cursor/skills/` | `.agents/skills/` |

The tilde means your home folder. Global installs respect an absolute `CODEX_HOME` or `CLAUDE_CONFIG_DIR` in place of the corresponding configuration folder. Project installs share one copy between Codex and Cursor. Clients that scan several locations may list duplicate names. Choose one scope if you already have these skills.

To select skills, list their names after the assistant. Use `--project` with an existing folder instead of `--global` to limit the installation to another workspace. Replace the example path with your own.

```bash
npm run skills:install -- claude storyboard-director video-qa --project "../my-video-project" --dry-run
npm run skills:install -- claude storyboard-director video-qa --project "../my-video-project"
```

Only install into projects you control. Files installed in another project can appear in its Git changes. The installer copies each complete `SKILL.md`, Codex display metadata and [MIT license](../LICENSE). It leaves the engine, dependencies, local jobs and configuration behind. In another project the skills can use its tools or produce a plan. To run this toolkit's npm commands, open a checkout and follow the [quickstart](../README.md#quickstart).

## Verify, update or remove

- **Verify** by repeating an installation with `--check`. It compares the installed files with this checkout. Open a new assistant session to verify discovery.
- **Update** by reviewing `--dry-run` first. Identical files stay untouched. A different or incomplete existing skill stops the preflight. Review and move your old folder outside the skills directory before reinstalling. Check for local customizations if an installation was interrupted.
- **Remove** only the named skill folders you installed in the chosen scope. Leave other skills and the host directory intact. The seven built-in project skills stay with this checkout.

For manual installation copy the selected folder from `.agents/skills/` into the destination's skills directory and include the root `LICENSE` inside the copy. The short Claude Code entries in this repository rely on their companion files and are unsuitable for copying alone.
