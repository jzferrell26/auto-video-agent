import catalog from "./pipeline/reel-styles/styles.json" with { type: "json" };

export const reelStyles = Object.values(catalog.styles);
export const reelEdition = catalog.edition;

const lineCounts = {
  title: [1, 1], pair: [2, 2], stack: [1, 4], sequence: [3, 5],
  insert: [0, 0], clear: [0, 0],
};

function localAsset(value, extensions) {
  return typeof value === "string" && extensions.test(value) &&
    value.split("/").every(part => part && !/[. ]$/.test(part) && !/[\\:?#%\x00-\x1f]/.test(part));
}

// The composition registry checks types first. This second pass runs in both Node and Studio.
export function checkReelStyle({ style, cues, captions, fps, durationInFrames, videoSrc, accent }) {
  const errors = [];
  const preset = reelStyles.find(item => item.name === style);
  if (!localAsset(videoSrc, /\.(mp4|webm|mov)$/i)) errors.push("videoSrc needs a relative video path under public/");
  if (accent !== undefined && !/^#[0-9a-f]{6}$/i.test(accent)) errors.push("Use #RRGGBB for accent");
  if (!Number.isSafeInteger(durationInFrames)) errors.push("Invalid durationInFrames");
  const used = new Set();
  let last = -1;
  for (const [i, { move, frame, lines, asset }] of cues.entries()) {
    const index = preset.beats.findIndex(beat => beat.name === move);
    const label = "cues[" + i + "]";
    if (index <= last) {
      errors.push(label + " unknown, duplicate or out-of-order move");
      continue;
    }
    last = index;
    if (frame >= durationInFrames || (i && frame <= cues[i - 1].frame)) {
      errors.push(label + " needs a later frame inside this edit");
    }
    const { kind } = preset.beats[index];
    const [min, max] = lineCounts[kind];
    const copy = lines ?? [];
    if (copy.length < min || copy.length > max || copy.some(line => !line.trim() || line.length > 32 || /[\r\n]/.test(line))) {
      errors.push(label + " needs " + min + " to " + max + " lines of up to 32 characters");
    }
    if (kind === "insert") {
      if (!localAsset(asset, /\.(mp4|webm|png|jpe?g|webp)$/i)) errors.push(label + " needs a local insert");
    } else if (asset != null) {
      errors.push(label + " cannot use an insert");
    }
    if (move === "next step" && !used.has("steps")) errors.push(label + " needs steps");
    if (move === "card two" && !used.has("card one")) errors.push(label + " needs card one");
    used.add(move);
  }
  for (const [i, word] of captions.entries()) {
    if (!word.word.trim() || word.startMs >= word.endMs || word.endMs > durationInFrames * 1000 / fps + 0.001 ||
        (i && word.startMs <= captions[i - 1].startMs)) {
      errors.push("captions[" + i + "] needs text and increasing times inside the edit");
    }
  }
  return errors;
}
