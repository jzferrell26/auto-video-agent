# From words to motion graphics

**ReelStyle** combines a finished portrait edit with captions, motion graphics and optional muted inserts. Every cue starts on a word you choose and holds until the next cue or the end. The base video's audio continues underneath. Plan the performance with the [storyboard](creator-storyboard.md).

## Try the six styles

After `npm ci`, install Python 3.9+ and FFmpeg with ffprobe and libx264. The planner uses the standard library. From the repository root, run one of these commands.

| Command | What to look for |
| --- | --- |
| `npm run demo:creator` | Checklist builds a title, count and two numbered steps. |
| `npm run demo:creator -- type-cut` | Type Cut reveals words in sequence and ends on a summary. |
| `npm run demo:creator -- pinboard` | Pinboard frames a moving insert and compares two cards. |
| `npm run demo:creator -- journal` | Journal pairs an italic reply with quiet rounded labels. |
| `npm run demo:creator -- field-notes` | Field Notes alternates serif headings with clear footage. |
| `npm run demo:creator -- spotlight` | Spotlight cuts to two details and highlights the active word. |

Each run creates a fresh `out/creator-<id>/` containing a silent 12-second `proof.mp4`, an isolated `media/` folder, project JSON, prepared props, and a `job/` with a brief, anchors and timing sheets. The gradient footage and invented words demonstrate timing. No personal media, voice, account or paid API is needed. Browser and font downloads can require internet access.

Open `job/timing/cues.csv` alongside the MP4. On Checklist, **two** starts at 2 seconds (frame 60), **Start** at 3 seconds (frame 90) and **Then** at 4.5 seconds (frame 135). At frame 255 the labels clear. Captions remain visible. All six examples use the same script so you can compare the treatments.

## Make an edit

Use `python3` instead of `python` if needed. The demo detects either. Start a fresh job and look at its generated `EDITING-STYLE.md` and `anchors.json`.

```bash
python engine/pipeline/reel-styles/reel_style.py list
python engine/pipeline/reel-styles/reel_style.py start checklist tmp/first --anchors engine/pipeline/reel-styles/example/anchors.json
python engine/pipeline/reel-styles/reel_style.py plan tmp/first engine/pipeline/reel-styles/example/words.json --duration 12 --fps 30
npm run reel:prepare -- tmp/first/timing/cues.json engine/pipeline/reel-styles/example/words.json engine/pipeline/reel-styles/example/project.json tmp/first/props.json
```

Copy only `palette.mp4` from a Checklist demo's `media/` to `public/palette.mp4`. Create `public/` if needed and keep any existing media intact. Render at 1080 by 1920.

```bash
npm run render:job -- --composition ReelStyle --props tmp/first/props.json --tag palette-v1
```

Review `out/palette-v1.mp4` with the [QA sheet](video-editing-qa.md). For another pass use `--out tmp/first/timing-02` with the planner, then change the timing input, props filename and render tag. Commands refuse existing destinations.

## Adapt the inputs

1. Pick a style key from `list`. Omit `--anchors` on a new job to get a blank template. Assign a zero-based word index to each move, or use JSON `null` to skip it. Keep at least one move. The second step or card needs the first.
2. Replace the [practice words](../engine/pipeline/reel-styles/example/words.json) with a local array like `[{"word":"Mix","start":0,"end":0.5}]`. Use increasing **seconds on the edited timeline**. To convert the repository's caption format, divide `startMs` and `endMs` by 1000. If you omit an end, the adapter uses the next word, 0.65 seconds or the end of the edit, whichever comes first. Set the actual duration and frame rate. The planner rounds to the nearest frame and rejects collisions.
3. Copy the [sample project](../engine/pipeline/reel-styles/example/project.json) under `tmp/first/`. Set `videoSrc` relative to `public/`, such as `first/cut.mp4`, and optionally `accent` as a six-digit hex color. Keep `content` keys identical to the retained move names. [Alternative copy and inserts](../engine/pipeline/reel-styles/example/variants.json) show the other five styles. Use one style's value as your `content` object.
4. Prepare and render with the new paths. Check that every source covers its hold, including any inserts. Full-screen graphics obscure the picture, so place them between actions. Verify readable type, contrast, crop and timing in the actual export.

| Kind in the brief | Content for that move |
| --- | --- |
| title | `{"lines":["Start with blue"]}` |
| pair | `{"lines":["2","colors"]}` |
| stack | One to four strings in `lines` |
| sequence | Three to five short words in `lines` |
| insert | `{"asset":"first/detail.mp4"}` or a local PNG, JPEG, WebP or WebM |
| clear | Omit the content entry to show the base picture and captions |

Use up to 32 characters per line. Shorter lines usually read better. Keep job files in ignored folders. Keep copies of the selected preset and corrected transcript together and rebuild the cue sheet after every edit.
