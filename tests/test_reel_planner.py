"""Run from the root with python -I tests/test_reel_planner.py."""
import csv
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KIT = ROOT / "engine/pipeline/reel-styles"


class PlannerTest(unittest.TestCase):
    def setUp(self):
        (ROOT / "tmp").mkdir(exist_ok=True)
        folder = tempfile.TemporaryDirectory(dir=ROOT / "tmp")
        self.addCleanup(folder.cleanup)
        self.job = Path(folder.name) / "job"
        self.start = ["start", "checklist", self.job, "--anchors", KIT / "example/anchors.json"]
        self.plan = ["plan", self.job, KIT / "example/words.json", "--duration", "12", "--fps", "25"]

    def run_tool(self, *args, success=True):
        result = subprocess.run([sys.executable, "-I", KIT / "reel_style.py", *args],
                                cwd=ROOT, capture_output=True, text=True, check=False)
        self.assertEqual(result.returncode == 0, success, result.stderr)

    def test_plan_tracks_words_and_refuses_overwrites(self):
        self.run_tool(*self.start)
        self.run_tool(*self.start, success=False)
        self.run_tool(*self.plan)
        self.run_tool(*self.plan, success=False)
        plan = json.loads((self.job / "timing/cues.json").read_text(encoding="utf-8"))
        self.assertEqual([cue["frame"] for cue in plan["cues"]], [0, 50, 75, 113, 213])

    def test_boundary_and_csv(self):
        self.run_tool("start", "checklist", self.job.parent / "../..", success=False)
        self.run_tool("start", "checklist", ROOT.parent, success=False)
        self.run_tool(*self.start)
        words = json.loads((KIT / "example/words.json").read_text(encoding="utf-8"))
        words[0]["word"] = "=1+2"
        local = self.job / "input.json"
        local.write_text(json.dumps(words), encoding="utf-8")
        self.run_tool("plan", self.job, local, "--duration", "12")
        with (self.job / "timing/cues.csv").open(encoding="utf-8-sig") as handle:
            self.assertEqual(next(csv.DictReader(handle))["word"], "'=1+2")

    def test_decimal_frame_boundary(self):
        self.run_tool(*self.start)
        values = {"headline": 0, "count": None, "steps": None, "next step": None, "return": None}
        (self.job / "anchors.json").write_text(json.dumps(values), encoding="utf-8")
        local = self.job / "words.json"
        local.write_text('[{"word":"test","start":0}]', encoding="utf-8")
        for duration, expected in [("8.3", 249), ("8.301", 250)]:
            dest = self.job / duration
            self.run_tool("plan", self.job, local, "--duration", duration, "--out", dest)
            plan = json.loads((dest / "cues.json").read_text(encoding="utf-8"))
            self.assertEqual(plan["cues"][0]["frames_until_next"], expected)

    def test_conflicting_anchors_and_bad_words(self):
        self.run_tool(*self.start)
        anchors = self.job / "anchors.json"
        values = json.loads(anchors.read_text(encoding="utf-8"))
        values["count"] = 0
        anchors.write_text(json.dumps(values), encoding="utf-8")
        self.run_tool(*self.plan, success=False)
        self.run_tool("plan", self.job, KIT / "example/words.json", "--duration", "1", success=False)
        self.assertFalse((self.job / "timing").exists())


if __name__ == "__main__":
    unittest.main()
