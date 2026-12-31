"""python assets/product-images/test_import_images.py  (works in a temporary folder)"""
import contextlib
import io
import json
import random
import tempfile
import unittest
from pathlib import Path

from PIL import Image

import import_images as tool


def picture(seed, size=(1254, 1254), mode="RGB"):
    rnd = random.Random(seed)
    small = Image.new("RGB", (12, 12))
    small.putdata([tuple(rnd.randrange(256) for _ in range(3)) for _ in range(144)])
    return small.resize(size, Image.Resampling.BICUBIC).convert(mode)


class ImportTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.incoming, self.out, self.map = self.root / "in", self.root / "out", self.root / "map.json"
        self.incoming.mkdir()

    def run_tool(self, *flags):
        buffer = io.StringIO()
        with contextlib.redirect_stdout(buffer):
            code = tool.main([*flags, "--incoming", str(self.incoming), "--out", str(self.out), "--mapping", str(self.map)])
        return code, buffer.getvalue()

    def test_report_only_writes_nothing(self):
        picture(1).save(self.incoming / "commuter-backpack-1.png")
        code, text = self.run_tool("--pilot")
        self.assertEqual(code, 0)
        self.assertIn("1 pictures ready", text)
        self.assertIn("8 of 9 pictures missing", text)
        self.assertFalse(self.out.exists() or self.map.exists())

    def test_apply_creates_sizes_and_mapping_and_is_repeatable(self):
        for n, (ext, mode) in enumerate([("png", "RGBA"), ("jpg", "RGB"), ("webp", "RGB")], 1):
            picture(n, mode=mode).save(self.incoming / f"commuter-backpack-{n}.{ext}")
        code, text = self.run_tool("--apply")
        self.assertEqual(code, 0)
        self.assertIn("9 files written", text)
        entries = json.loads(self.map.read_text("utf-8"))["commuter-backpack"]
        self.assertEqual([e["view"] for e in entries], ["studio", "detail", "lifestyle"])
        for width in (480, 800, 1024):
            with Image.open(self.out / "commuter-backpack" / f"commuter-backpack-1-{width}.webp") as image:
                self.assertEqual((image.format, image.size), ("WEBP", (width, width)))
                self.assertIn(b"trainedAlgorithmicMedia", image.info["xmp"])
        before = self.map.read_bytes()
        self.assertIn("0 files written", self.run_tool("--apply")[1])
        self.assertEqual(before, self.map.read_bytes())

    def test_replacing_one_picture_keeps_the_others(self):
        for n in (1, 2):
            picture(n).save(self.incoming / f"commuter-backpack-{n}.png")
        self.run_tool("--apply")
        (self.incoming / "commuter-backpack-2.png").unlink()
        picture(9).save(self.incoming / "commuter-backpack-1.png")
        self.assertIn("3 files written", self.run_tool("--apply")[1])
        self.assertEqual(len(json.loads(self.map.read_text("utf-8"))["commuter-backpack"]), 2)

    def test_reports_every_kind_of_mistake(self):
        picture(1).save(self.incoming / "comuter-backpack-1.png")
        picture(2, (1536, 1024)).save(self.incoming / "commuter-backpack-2.png")
        picture(3, (800, 800)).save(self.incoming / "commuter-backpack-3.png")
        picture(4).save(self.incoming / "trail-grip-sneakers-1.png")
        picture(5).save(self.incoming / "trail-grip-sneakers-1.jpg")
        picture(6).save(self.incoming / "campus-backpack-1.png")
        picture(6).save(self.incoming / "campus-backpack-2.png")
        (self.incoming / "trail-grip-sneakers-2.png").write_text("not a picture")
        (self.incoming / "trail-grip-sneakers-3.gif").write_text("gif")
        code, text = self.run_tool("--apply")
        self.assertEqual(code, 1)
        for part in ("Did you mean commuter-backpack-1.png?", "is not square", "smaller than 1024", "2 files for one picture",
                     "looks the same as campus-backpack-1", "cannot be read", ".gif is not supported", "0 pictures ready"):
            self.assertIn(part, text)
        self.assertFalse(self.map.exists())

    def test_studio_standard_is_reported_but_not_refused(self):
        def shot(background, product):
            image = Image.new("RGB", (1024, 1024), background)
            left = (1024 - product) // 2
            image.paste((60, 70, 50), (left, 400, left + product, 700))
            return image
        self.assertEqual(tool.standard_notes(shot((241, 240, 236), 750), "studio"), [])
        notes = tool.standard_notes(shot((240, 233, 226), 950), "studio")
        self.assertEqual(len(notes), 2)
        self.assertIn("tinted", notes[0])
        self.assertIn("93%", notes[1])
        self.assertEqual(tool.standard_notes(shot((90, 140, 60), 1000), "lifestyle"), [])

    def test_nearly_square_is_cropped_and_complete_flag_fails(self):
        picture(1, (1040, 1024)).save(self.incoming / "commuter-backpack-1.png")
        code, text = self.run_tool("--complete", "--pilot")
        self.assertEqual(code, 1)
        self.assertIn("cropped from 1040 x 1024", text)


if __name__ == "__main__":
    unittest.main()
