# Review the exported video

Keep a copy of this checklist for each version under `out/` or `brand-props/`. Record the exact file, export settings, input revision, runtime, reviewer and date. A technical check covers only the properties it measures.

## Before a long render

- [ ] Confirm permission to use footage, voices, music and graphics. Mark claims that need evidence and identify any required disclosures.
- [ ] Compare the cut with the [board](creator-storyboard.md). Verify that words and actions refer to the edited timeline. Check the first and last frame of every insert.
- [ ] Render a short proof covering the opening, the hardest transition and the ending. Watch it at delivery size. Check contrast, spelling, line breaks, and clearance around the presenter, controls, hands and captions. Record the approved version.

## Inspect the encoded file

Use a local player and inspect the file that will actually be shared. For an ordinary MP4, substitute its path in both commands.

```bash
ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate,nb_frames,sample_rate,channels,duration -of json out/example.mp4
ffmpeg -nostdin -v error -xerror -i out/example.mp4 -map 0:v -map "0:a?" -f null -
```

Compare dimensions, frame count, duration, channels and rate with the intended delivery. A successful decode finishes without errors. For a cut with matching plan and words, see [automatic master verification](vsl-editing-toolkit.md). A silent reel proof should have no audio. Mark speech checks inapplicable for that proof.

- [ ] Watch the full export at normal speed, then step through joins and graphic transitions. Check the start, middle, last word and final hold. Compare skin tones and product colors with the source.
- [ ] Review dialogue alone against the script. Check names, numbers, pauses, sync, clipped syllables and caption timing.
- [ ] Listen to the full mix with the picture hidden. Check changes in level, music masking, unwanted effects and abrupt tails.
- [ ] Inspect screen edges, reflections, tabs, captions and notifications. Cut sensitive material or cover it completely. Check again after every crop or zoom. A transcript scan misses information visible only in the picture.
- [ ] Confirm that the result shown supports the claim. Confirm rights and destination with the owner. Release requires explicit approval.

## Review record

| File and checksum | Time | Observation | Correction | Reviewer and decision |
| --- | --- | --- | --- | --- |
| | | | | Pending |

A new export needs a fresh record. Keep the old version until the replacement passes review. Never put private frames or a completed review record in a public issue.
