import json
import plistlib
import pathlib
import subprocess

root = pathlib.Path("ios/App/App")
plist = root / "Info.plist"
with plist.open("rb") as f:
    data = plistlib.load(f)
data["CFBundleDisplayName"] = "Football GM 27"
orientations = ["UIInterfaceOrientationLandscapeLeft", "UIInterfaceOrientationLandscapeRight"]
data["UISupportedInterfaceOrientations"] = orientations
data["UISupportedInterfaceOrientations~ipad"] = orientations
data["UIRequiresFullScreen"] = True
data["UIStatusBarHidden"] = True
data["UIViewControllerBasedStatusBarAppearance"] = False
with plist.open("wb") as f:
    plistlib.dump(data, f)
# Use the game's existing icon for every generated AppIcon entry.
catalog = root / "Assets.xcassets/AppIcon.appiconset"
manifest = catalog / "Contents.json"
if manifest.exists():
    contents = json.loads(manifest.read_text())
    for i, item in enumerate(contents["images"]):
        size = float(item.get("size", "1024x1024").split("x")[0])
        scale = float(item.get("scale", "1x").rstrip("x"))
        px = round(size * scale)
        filename = f"FootballGM-{i}-{px}.png"
        subprocess.run(["sips", "-z", str(px), str(px), "public/icons/icon-512.png", "--out", str(catalog / filename)], check=True)
        item["filename"] = filename
    manifest.write_text(json.dumps(contents, indent=2))
