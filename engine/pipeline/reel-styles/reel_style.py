"""Prepare a local reel brief and a reviewable cue sheet with Python 3.9+."""
import argparse
import csv
import json
import math
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]


def local(path, *, output=False):
    target = (REPO / path).resolve()
    if target == REPO or not target.is_relative_to(REPO):
        raise ValueError("Choose a path inside the repository.")
    if output and target.relative_to(REPO).parts[0] not in {"tmp", "brand-props", "out"}:
        raise ValueError("Keep jobs inside tmp/, brand-props/ or out/.")
    return target


def load(path):
    return json.loads(local(path).read_text(encoding="utf-8-sig"))


def save(path, data):
    with path.open("x", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, allow_nan=False, indent=2)
        handle.write("\n")


def find_style(catalog, name):
    for key, style in catalog["styles"].items():
        if name.casefold() in (key, style["name"].casefold()):
            return style
    raise ValueError("Unknown style. Run list for the available names.")


def start(catalog, args):
    style = find_style(catalog, args.style)
    folder = local(args.folder, output=True)
    beats = style["beats"]
    anchors = {beat["name"]: "choose a word index or null" for beat in beats}
    if args.anchors:
        anchors = load(args.anchors)
        if not isinstance(anchors, dict) or set(anchors) != {beat["name"] for beat in beats}:
            raise ValueError("The example anchors do not match this style.")
    folder.mkdir(parents=True, exist_ok=False)
    save(folder / "preset.json", {"edition": catalog["edition"], "style": style})
    save(folder / "anchors.json", anchors)
    rows = [f"| {beat['name']} | {beat['kind']} |" for beat in beats]
    brief = [
        "# " + style["name"], "", style["fit"], "",
        "Set each anchor to a zero-based word index or null to skip it.",
        "Each graphic holds until the next cue or the end of the edit.", "",
        "| Move | Content |", "| --- | --- |", *rows, "",
        "Review the word, action, caption and graphic together before export.", "",
    ]
    with (folder / "EDITING-STYLE.md").open("x", encoding="utf-8") as handle:
        handle.write("\n".join(brief))
    print((folder / "EDITING-STYLE.md").relative_to(REPO))


def number(value):
    return type(value) in (float, int) and math.isfinite(value)


def plan(catalog, args):
    folder = local(args.folder)
    fps, duration = args.fps, args.duration
    if not 1 <= fps <= 120 or not number(duration) or duration <= 0:
        raise ValueError("Use 1 to 120 fps and a positive duration in seconds.")
    preset = load(folder / "preset.json")
    style = find_style(catalog, preset["style"]["name"])
    if preset != {"edition": catalog["edition"], "style": style}:
        raise ValueError("This preset changed. Start a new job for this edition.")
    words = load(args.words)
    anchors = load(folder / "anchors.json")
    if not isinstance(anchors, dict) or set(anchors) != {beat["name"] for beat in style["beats"]}:
        raise ValueError("Keep every move name. Use null to skip a move.")
    if not isinstance(words, list) or not words:
        raise ValueError("Supply a nonempty array of timed words.")
    previous = -1
    for i, word in enumerate(words):
        if not isinstance(word, dict) or not isinstance(word.get("word"), str) or not word["word"].strip():
            raise ValueError(f"Missing text at word {i}.")
        onset = word.get("start")
        if not number(onset) or onset < 0 or not previous < onset < duration:
            raise ValueError(f"Check the start time at word {i}. Use increasing seconds.")
        if "end" in word and (not number(word["end"]) or not onset < word["end"] <= duration):
            raise ValueError(f"Check the end time at word {i}.")
        previous = onset

    rows = []
    # Match prepare.mjs when a whole-frame duration has floating-point noise.
    end = max(1, math.ceil(duration * fps - 1e-9))
    for beat in style["beats"]:
        move = beat["name"]
        index = anchors[move]
        if index is None:
            continue
        if type(index) is not int or not 0 <= index < len(words):
            raise ValueError(f"Choose a word index or null for {move}.")
        word = words[index]
        frame = math.floor(word["start"] * fps + 0.5)
        if frame >= end or (rows and frame <= rows[-1]["frame"]):
            raise ValueError(f"Move {move} needs its own later frame inside the edit.")
        rows.append(dict(move=move, word_index=index, word=word["word"], frame=frame))
    if not rows:
        raise ValueError("Choose at least one move.")
    if anchors.get("next step") is not None and anchors.get("steps") is None:
        raise ValueError("Select steps before next step.")
    if anchors.get("card two") is not None and anchors.get("card one") is None:
        raise ValueError("Select card one before card two.")
    warnings = []
    for i, row in enumerate(rows):
        stop = rows[i + 1]["frame"] if i + 1 < len(rows) else end
        row["frames_until_next"] = stop - row["frame"]
        if row["frames_until_next"] < fps / 2:
            warnings.append("Review short hold at " + row["move"])

    output = local(args.out or folder / "timing", output=True)
    output.mkdir(parents=True, exist_ok=False)
    save(output / "cues.json", dict(edition=catalog["edition"], style=style["name"],
                                    duration=duration, fps=fps, cues=rows, review=warnings))
    with (output / "cues.csv").open("x", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=rows[0].keys(), quoting=csv.QUOTE_ALL)
        writer.writeheader()
        for row in rows:
            # Treat transcript text as literal data in spreadsheets.
            writer.writerow({**row, "word": "'" + row["word"]})
    print((output / "cues.json").relative_to(REPO), *warnings, sep="\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list")
    new = sub.add_parser("start")
    new.add_argument("style")
    new.add_argument("folder", type=Path)
    new.add_argument("--anchors", type=Path)
    timing = sub.add_parser("plan")
    timing.add_argument("folder", type=Path)
    timing.add_argument("words", type=Path)
    timing.add_argument("--fps", type=float, default=30)
    timing.add_argument("--duration", type=float, required=True)
    timing.add_argument("--out", type=Path)
    args = parser.parse_args()
    try:
        catalog = load(HERE / "styles.json")
        if args.cmd == "list":
            for key, style in catalog["styles"].items():
                print(key.ljust(14), style["fit"])
        elif args.cmd == "start":
            start(catalog, args)
        else:
            plan(catalog, args)
    except (ValueError, OSError, KeyError, TypeError, OverflowError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
