"""Turns approved product pictures into the files the shop uses.

  python assets/product-images/import_images.py                 report only, writes nothing
  python assets/product-images/import_images.py --apply         convert and update the mapping
  python assets/product-images/import_images.py --pilot         look at the three pilot products only
  python assets/product-images/import_images.py --complete      also fail when pictures are missing

Needs Python 3 and Pillow. Originals are never changed.
"""
import argparse
import difflib
import hashlib
import io
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageCms, ImageOps

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
SQUARE_TOLERANCE = 0.02  # a picture this close to square is cropped, anything else is refused
MAX_PIXELS = 50_000_000
QUALITY = 82
# Says inside every file that the picture was made by a generative model (IPTC digital source type).
XMP = (
    '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'
    '<rdf:Description xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" '
    'Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/>'
    "</rdf:RDF></x:xmpmeta>"
).encode()


def fingerprint(image):
    """64-bit difference hash: nearly identical pictures get nearly identical values."""
    small = image.convert("L").resize((9, 8), Image.Resampling.LANCZOS)
    px = list(small.tobytes())
    return sum(1 << (y * 8 + x) for y in range(8) for x in range(8) if px[y * 9 + x] > px[y * 9 + x + 1])


def to_srgb(image):
    profile = image.info.get("icc_profile")
    image = ImageOps.exif_transpose(image)
    if image.mode in ("RGBA", "LA", "P"):
        image = image.convert("RGBA")
        flat = Image.new("RGB", image.size, (241, 240, 236))
        flat.paste(image, mask=image.getchannel("A"))
        return flat
    if profile and image.mode == "RGB":
        try:
            return ImageCms.profileToProfile(image, ImageCms.ImageCmsProfile(io.BytesIO(profile)), ImageCms.createProfile("sRGB"), outputMode="RGB")
        except ImageCms.PyCMSError:
            pass
    return image.convert("RGB")


def standard_notes(image, view):
    """Compares a studio picture with the approved standard. A hint for the reviewer, never a refusal."""
    if view != "studio":
        return []
    small = image.resize((200, 200), Image.Resampling.BOX)
    notes = []
    # Background colour, from the four corners.
    corners = [small.crop(box).resize((1, 1), Image.Resampling.BOX).getpixel((0, 0)) for box in ((0, 0, 16, 16), (184, 0, 200, 16), (0, 184, 16, 200), (184, 184, 200, 200))]
    red, green, blue = (sum(c[i] for c in corners) / 4 for i in range(3))
    if red - blue > 7 or blue - red > 7 or abs(green - (red + blue) / 2) > 5:
        notes.append(f"background is tinted (red {red:.0f}, green {green:.0f}, blue {blue:.0f})")
    # Everything clearly different from the background counts as product. Soft shadows stay below the limit.
    flat = Image.new("RGB", small.size, (round(red), round(green), round(blue)))
    channels = ImageChops.difference(small, flat).split()
    strongest = ImageChops.lighter(ImageChops.lighter(channels[0], channels[1]), channels[2])
    box = strongest.point(lambda v: 255 if v > 70 else 0).getbbox()
    if box:
        longest = max(box[2] - box[0], box[3] - box[1]) / 2
        if longest > 80:
            notes.append(f"product fills {longest:.0f}% of the picture, the standard is 70 to 75%")
    return notes


def load(path, rules):
    """Returns (square RGB picture, note) or raises ValueError with the reason."""
    try:
        with Image.open(path) as raw:
            if raw.width * raw.height > MAX_PIXELS:
                raise ValueError(f"{raw.width} x {raw.height} is too large")
            raw.load()
            image = to_srgb(raw)
    except ValueError:
        raise
    except Exception as error:  # Pillow raises many types for damaged files
        raise ValueError(f"cannot be read ({type(error).__name__})") from None
    w, h = image.size
    side = min(w, h)
    if abs(w - h) / max(w, h) > SQUARE_TOLERANCE:
        raise ValueError(f"{w} x {h} is not square")
    if side < rules["masterMin"]:
        raise ValueError(f"{w} x {h} is smaller than {rules['masterMin']} x {rules['masterMin']}")
    note = ""
    if w != h:
        left, top = (w - side) // 2, (h - side) // 2
        image = image.crop((left, top, left + side, top + side))
        note = f"cropped from {w} x {h}"
    return image, note


def scan(incoming, manifest, pilot):
    rules = manifest["rules"]
    wanted = {i["file"]: i for i in manifest["images"] if i["pilot"] or not pilot}
    known = {i["file"] for i in manifest["images"]}
    ready, errors, notes, slots, hashes = {}, [], [], {}, {}
    files = sorted(p for p in incoming.rglob("*") if p.is_file() and not p.name.startswith((".", "README"))) if incoming.exists() else []
    for path in files:
        name, ext = path.stem, path.suffix.lower().lstrip(".")
        if ext not in rules["incoming"]:
            errors.append(f"{path.name}: file type .{ext} is not supported")
        elif name not in known:
            near = difflib.get_close_matches(name.lower(), known, 1, 0.6)
            errors.append(f"{path.name}: name not in the manifest" + (f". Did you mean {near[0]}.{ext}?" if near else ""))
        elif name in wanted:
            slots.setdefault(name, []).append(path)
    for name, paths in slots.items():
        if len(paths) > 1:
            errors.append(f"{name}: {len(paths)} files for one picture ({', '.join(str(p.relative_to(incoming)) for p in paths)}). Keep one")
            continue
        try:
            image, note = load(paths[0], rules)
        except ValueError as error:
            errors.append(f"{paths[0].name}: {error}")
            continue
        value = fingerprint(image)
        twin = next((other for other, seen in hashes.items() if (seen ^ value).bit_count() <= 2), None)
        hashes[name] = value
        if twin:
            errors.append(f"{paths[0].name}: looks the same as {twin}")
            ready.pop(twin, None)
            continue
        if note:
            notes.append(f"{paths[0].name}: {note}")
        notes += [f"{paths[0].name}: {n}" for n in standard_notes(image, wanted[name]["view"])]
        ready[name] = (image, hashlib.sha256(paths[0].read_bytes()).hexdigest())
    return ready, errors, notes, wanted


def convert(ready, manifest, out, mapping):
    details = {i["file"]: i for i in manifest["images"]}
    written = 0
    for name, (image, digest) in ready.items():
        info = details[name]
        entries = mapping.setdefault(info["productKey"], [])
        old = next((e for e in entries if e["file"] == name), None)
        folder = out / info["productKey"]
        targets = {w: folder / f"{name}-{w}.webp" for w in manifest["rules"]["widths"]}
        if not (old and old["sha256"] == digest and all(p.exists() for p in targets.values())):
            folder.mkdir(parents=True, exist_ok=True)
            for width, target in targets.items():
                image.resize((width, width), Image.Resampling.LANCZOS).save(target, "WEBP", quality=QUALITY, method=6, xmp=XMP)
                written += 1
        entry = {"file": name, "view": info["view"], "alt": info["alt"], "widths": list(targets), "sha256": digest}
        mapping[info["productKey"]] = sorted([e for e in entries if e["file"] != name] + [entry], key=lambda e: e["file"])
    return written


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--pilot", action="store_true")
    parser.add_argument("--complete", action="store_true")
    parser.add_argument("--incoming", type=Path, default=HERE / "incoming")
    parser.add_argument("--out", type=Path, default=ROOT / "client/public/images/products")
    parser.add_argument("--mapping", type=Path, default=ROOT / "server/data/productImages.json")
    args = parser.parse_args(argv)

    manifest = json.loads((HERE / "manifest.json").read_text("utf-8"))
    mapping = json.loads(args.mapping.read_text("utf-8")) if args.mapping.exists() else {}
    ready, errors, notes, wanted = scan(args.incoming, manifest, args.pilot)

    print(f"{len(ready)} pictures ready, {len(errors)} problems")
    for line in errors:
        print(f"  problem  {line}")
    for line in notes:
        print(f"  note     {line}")

    if args.apply and ready:
        written = convert(ready, manifest, args.out, mapping)
        args.mapping.write_text(json.dumps(dict(sorted(mapping.items())), indent=2, ensure_ascii=False) + "\n", "utf-8", newline="\n")
        print(f"{written} files written, mapping updated")
    elif ready:
        print("Nothing written. Add --apply to create the files")

    have = {e["file"] for entries in mapping.values() for e in entries} | (set() if args.apply else set(ready))
    missing = {}
    for name, info in wanted.items():
        if name not in have:
            missing.setdefault(info["productKey"], []).append(name.rsplit("-", 1)[1])
    print(f"{sum(map(len, missing.values()))} of {len(wanted)} pictures missing")
    for key, numbers in missing.items():
        print(f"  missing  {key}: {', '.join(numbers)}")
    return 1 if errors or (args.complete and missing) else 0


if __name__ == "__main__":
    sys.exit(main())
