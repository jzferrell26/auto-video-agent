# Cut a recorded presentation and check the master

Use explicit frame ranges to remove outdated passages from a talk, lesson or video sales letter (VSL). The cutter updates supported timeline data alongside the video. You decide which ranges to keep and how to revise the message.

## Practice without a recording

Install the locked dependencies, FFmpeg and ffprobe. From the repository root, run

```bash
node engine/pipeline/vsl/check-toolchain.mjs
npm run demo:cut
```

The demo creates a four-second 60 fps test pattern with a 440 Hz tone. It drops the second from 1 to 2, including an invented dated card and sound cue in the plan. The result is a three-second, 90-frame video at 30 fps. The words and cards are test data. You will hear a tone and see a pattern.

Each run prints the path to a new `out/practice-<id>-cut/` folder. Inspect `cut.mp4`, `cut-map.json`, `plan.json`, `words.json` and `review.json`. Compare them with the [source examples](../engine/examples/vsl/plan.json). The word "teal" moves from 2300 to 1300 milliseconds.

## Cut your own material

Keep the recording, JSON and outputs local. The commands below assume you have prepared your own matching files. All paths resolve from the repository root. Use a fresh direct child of `out/` for every cut.

```bash
npm run cut -- --source _sources/talk.mp4 --plan brand-props/plan.json --words brand-props/words.json --cuts brand-props/cuts.json --output-dir out/talk-v1
npm run verify:master -- --master out/talk-v1/cut.mp4 --plan out/talk-v1/plan.json --words out/talk-v1/words.json --policy engine/examples/vsl/policy.json
```

| Input | Contract |
| --- | --- |
| Source | Local MP4, MOV, WebM or MKV with video and audio. Match the dimensions in the plan. |
| [Plan](../engine/examples/vsl/plan.json) | Positive integer `width`, `height`, `durationInFrames` and `fps` of 24, 25, 30, 50 or 60. Optional shots, cards and overlays use start/end seconds. Sound cues use time in seconds. |
| [Words](../engine/examples/vsl/words.json) | `{"words":[{"text":"Mix","startMs":100,"endMs":460}]}`. The `word` key also works. Wrap a plain caption array in a `words` object first. These times are **milliseconds**. |
| [Cuts](../engine/examples/vsl/cuts.json) | One to 100 ordered, non-overlapping keep ranges. Include the start frame and exclude the end frame. Frame numbers refer to the **plan fps** after conversion. |

A retained interval that crosses a cut can split into fragments. Check clipped words, suffixed IDs, audio tails and any references to old IDs. The cutter drops old proof ranges. Retiming covers only the named fields. Rebuild custom timing data and inspect dates burned into frames or spoken in audio. The cutter does not render cards, add effects or choose copy.

## Check the final export

Use the matching plan and words for the **exact file being checked**. The verifier expects one H.264 8-bit 4:2:0 video stream and one AAC stereo 48 kHz audio stream. It checks dimensions, duration, frame count, frame timestamps, full decode, integrated loudness and true peak. It prints JSON with a SHA-256 checksum. Failures exit nonzero. Add `--metadata-only` for a partial check that skips cadence, decode and loudness. Very long exports can exceed the 64 MiB probe buffer.

The [sample policy](../engine/examples/vsl/policy.json) uses a review range of -24 to -12 LUFS and a peak ceiling of -1 dBFS. Set `minLufs`, `maxLufs` and `maxPeakDbfs` to your agreed limits. The sample limits are also the defaults. Optional `forbiddenPhrases` and `forbiddenCues` inspect supplied card, overlay, transcript and cue strings only. Use the [human review checklist](video-editing-qa.md) for privacy, actual speech, baked-in effects and picture quality.
