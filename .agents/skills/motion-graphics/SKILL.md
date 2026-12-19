---
name: motion-graphics
description: Design, implement or fix an individual title, callout, animated list, comparison or graphic transition. Work out frame timing and safe placement.
---

# Motion graphics

Start with the specific graphic and the moment it helps explain. Get the delivery dimensions, frame rate, time range, exact copy, type of evidence and areas needed for hands, faces, controls and subtitles. If these are unknown, provide a layout proposal with explicit assumptions. Respect the requested scope, especially when only one overlay should change.

## Specify the move

Choose a title to introduce one idea, a stack for a short list, two matched cards for a comparison or an insert for visible evidence. Design against the busiest frame. Decide the read order before adding movement. Anchor the informative moment to a spoken word or action. Keep a stable reading hold and remove the graphic before the next important action.

Give each graphic a name, layer, bounding box, timing, text or asset, entrance, hold, exit and protected region. Mark the coordinate origin and units. For example, on a 1080 by 1920 canvas at 30 fps, the interval from 1.5 to 3 seconds is `[45,90)`. A label can settle over frames 45 through 50, hold through 83 and leave over 84 through 89. Check frames 44, 45, 51, 89 and 90. Shorten movement before sacrificing readability.

## Implement when requested

Use the project's rendering conventions. In Remotion derive progress from the current frame and composition fps. Inside a Sequence the frame is already relative to its start. Clamp interpolation and handle a one-frame hold without division by zero. Keep results deterministic when seeking.

In auto-video-agent, check `docs/reel-styles.md` and `engine/pipeline/reel-styles/styles.json`. Use an existing move if it fits. Titles take one line, pairs two, stacks one to four and sequences three to five. Keep each line within 32 characters. Use local approved media for inserts. A clear move has no copy. Respect the preset order and omit skipped moves from project content. For a synthetic motion proof run `npm run demo:creator -- type-cut` from the toolkit root.

Return the timing and placement specification, files changed if any, and sampled frames or pending checks. Test the shortest hold and longest text at delivery size. Report clipping, flicker or occlusion with frame numbers. Keep proofs local.
