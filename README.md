# auto-video-agent

Turn recordings into captioned reels and lessons with Remotion and FFmpeg. Work from the command line or use Codex, Claude Code or Cursor to plan an edit and render it locally.

[![CI](https://github.com/jzferrell26/auto-video-agent/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/jzferrell26/auto-video-agent/actions/workflows/ci.yml)
[![Version](https://img.shields.io/github/package-json/v/jzferrell26/auto-video-agent)](package.json)
[![License](https://img.shields.io/github/license/jzferrell26/auto-video-agent)](LICENSE)

## Quickstart

Install Git and [Node.js](https://nodejs.org/en/download) (22.12+ on the 22 line, or 24 LTS). The first render downloads a browser and fonts. You can try it without footage, FFmpeg, API keys or a paid account.

```bash
git clone https://github.com/jzferrell26/auto-video-agent.git
cd auto-video-agent
npm ci
npm run check
npm run demo
```

Open the silent MP4 at the path printed in your terminal, `out/demo-<unique-id>/demo.mp4`. To preview the compositions interactively, run `npm run studio`.

[Creator kit](#creator-kit) · [Install](#install) · [Usage](#usage) · [Configuration](#configuration) · [AI assistants](#use-with-ai-assistants) · [License](#license)

## Creator kit

| What you want to do | Where to start |
| --- | --- |
| Plan a shoot | Pick one of [18 scene patterns](docs/creator-scenes.md) and fill in the [storyboard](docs/creator-storyboard.md). |
| Direct a performance | Rehearse eyelines, pauses and matching actions with the [worked example](docs/creator-performance.md). |
| Edit a reel | Choose [one of six styles](docs/reel-styles.md) and time titles, inserts and captions to specific words. |
| Cut a talk or lesson | Use [frame-based cuts](docs/vsl-editing-toolkit.md) to remove sections and update word timings. |
| Make a talking-head short | Bring your own consented voice and avatar to the [optional HeyGen workflow](docs/clone-video.md). |
| Check a final export | Use [technical checks and a viewing checklist](docs/video-editing-qa.md) to review timing, sound and privacy. |

You choose the cuts and approve each result. The examples generate practice media on your machine from invented scripts, gradients, test patterns and tones.

## Install

The quickstart uses `npm ci` to install the locked npm dependencies. Add tools for the tasks you want to try.

| Task | Additional requirements |
| --- | --- |
| Cut footage or run the media demos | [FFmpeg](https://ffmpeg.org/download.html) and ffprobe on your PATH. For the reel demos, use a build with libx264 and the gradients filter. |
| Plan reel graphics | [Python](https://www.python.org/downloads/) 3.9+ with the standard library |
| Transcribe recordings locally | Python 3.11+ and `faster-whisper` in a virtual environment |

Run `node engine/pipeline/vsl/check-toolchain.mjs` to check that Node can launch FFmpeg and ffprobe. See [setup and troubleshooting](docs/getting-started.md) for installation help.

## Usage

### Compare two edits of the same script

With FFmpeg and Python installed, render Checklist and Spotlight.

```bash
npm run demo:creator
npm run demo:creator -- spotlight
```

Each command prints the path to a silent 12-second MP4 and a cue sheet under `out/`. Watch how Checklist builds numbered steps while Spotlight cuts to details. Try `type-cut`, `pinboard`, `journal` or `field-notes` next. Follow the [reel walkthrough](docs/reel-styles.md) to substitute your footage and words.

### Test a cut

```bash
npm run demo:cut
```

The command trims a four-second test pattern to three seconds and writes a technical review alongside the MP4. Check the cut and listen to the tone. For your own edits, see [cut and verification commands](docs/vsl-editing-toolkit.md).

### Render a short in three formats

```bash
npm run render:platforms -- engine/examples/demo-short.json practice
```

Look for `out/practice-9x16.mp4`, `out/practice-1x1.mp4` and `out/practice-16x9.mp4`. Use a new name in place of `practice` for each subsequent render to preserve earlier files.

### Build two practice lessons

```bash
npm run demo:media
npm run build:lessons -- public/demo/source.mp4 public/demo/captions.json engine/examples/demo-course.json practice
```

Open `out/lessons/` to see the lessons. The captions use invented text. To preview the optional GoHighLevel import plan locally, run `npm run deliver:ghl -- engine/examples/demo-course.json practice`. See the [delivery guide](docs/ghl-delivery.md) before enabling any uploads.

### Use your own HeyGen avatar

```bash
npm run clone -- --help
```

Start with the [consent and setup guide](docs/clone-video.md). Supply a written consent record, an approved script and an existing professional voice clone and avatar look in your HeyGen account. Review the mastered audio before generating lip-sync. Speech, upload and lip-sync commands preview by default. Adding `--run` can send data to HeyGen or spend credits.

## Configuration

Keep recordings in `_sources/`, job JSON in `brand-props/`, render assets in `public/` and results in `out/`. Store HeyGen configuration and consent records in `clone-private/`. Git ignores these directories. Keep sensitive files out of assistant sessions and shared logs.

Local rendering needs no credentials. Set only the options you use in the environment or an ignored `.env` file. All four values in [.env.example](.env.example) default to unset.

| Variable | Purpose |
| --- | --- |
| `HEYGEN_API_KEY` | Key for your HeyGen account |
| `GHL_LOCATION_ID`, `GHL_PIT` | Location ID and private integration token for optional GoHighLevel delivery |
| `VIDEO_ARCHIVE_DIR` | Absolute path for the optional archive command |

See the [engine reference](engine/README.md) for commands, compositions and input formats, and the [recording workflow](docs/student-workflow.md) for privacy and review checkpoints.

## Use with AI assistants

**[Seven ready-to-use skills](docs/skills.md)** cover storyboards, performance, editing, reels, motion graphics, HeyGen and export QA. Try `$storyboard-director` in Codex or `/storyboard-director` in Claude Code or Cursor with a short brief. For other projects, use `npm run skills:install -- all --global` once. See the [skill guide](docs/skills.md) for previews and selective installation.

Open the folder containing `package.json` in your assistant. No extra plugin is required. Keep permission controls enabled.

| Assistant | Project instructions |
| --- | --- |
| Codex | [AGENTS.md](AGENTS.md) |
| Claude Code | [CLAUDE.md](CLAUDE.md) imports the shared guide. |
| Cursor | [Project rule](.cursor/rules/project-guide.mdc) points to the shared guide. |

Try this prompt in a fresh session.

```text
Read AGENTS.md and README.md. Check prerequisites and install the locked
npm dependencies if needed. Run npm run check and npm run demo.
Tell me where to find the MP4. Use only synthetic examples and keep all
renders local. Do not upload or publish anything.
```

Once FFmpeg and Python are available, try an edit.

```text
Read docs/reel-styles.md. Run npm run demo:creator -- pinboard and
npm run demo:cut. Show me the output paths, explain when one graphic
appears, and list the checks that need human review. Keep everything local.
```

If the assistant misses the guide, attach `AGENTS.md` directly. For troubleshooting, see [Codex instructions](https://developers.openai.com/codex/guides/agents-md), [Claude Code memory](https://code.claude.com/docs/en/memory) and [Cursor rules](https://cursor.com/docs/rules).

## Contributing

To start your own project, choose **Use this template** on GitHub and update the repository links and CODEOWNERS in your copy. For contributions here, follow [CONTRIBUTING.md](CONTRIBUTING.md). See [SUPPORT.md](SUPPORT.md) for help and [SECURITY.md](SECURITY.md) for private reports.

## License

The project's original code, documentation and synthetic example files are licensed under the [MIT License](LICENSE). You can use, modify and redistribute them, including commercially. Include the copyright and permission notice when sharing copies or substantial portions of the software.

Remotion has a [separate license](https://www.remotion.dev/docs/license). Check [third-party licenses and media rights](NOTICE.md) before client work or redistribution. You supply the rights to your media and any voices or likenesses you use.
