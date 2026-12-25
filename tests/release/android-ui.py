"""Finds text on an Android screen through adb and taps it (WebView content included).

Usage: python3 android-ui.py wait TEXT SECONDS | tap TEXT. Exits 1 when TEXT isn't there.
"""
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET


def adb(*args):
    return subprocess.run(["adb", *args], capture_output=True, text=True, timeout=60).stdout


def nodes():
    adb("shell", "uiautomator", "dump", "/sdcard/fnt-ui.xml")
    out = adb("shell", "cat", "/sdcard/fnt-ui.xml")
    try:
        return list(ET.fromstring(out[out.index("<?xml"):]).iter("node"))
    except (ValueError, ET.ParseError):
        return []


def find(text, exact):
    hits = []
    for n in nodes():
        for v in (n.get("text", ""), n.get("content-desc", "")):
            if v.strip() == text or (not exact and text in v):
                hits.append(n)
    # An exact match first, then the innermost element.
    hits.sort(key=lambda n: (n.get("text", "").strip() != text, n.get("clickable") != "true"))
    return hits[0] if hits else None


what, text = sys.argv[1], sys.argv[2]
end = time.time() + (float(sys.argv[3]) if what == "wait" else 10)
while True:
    n = find(text, exact=False)
    if n is not None:
        if what == "tap":
            x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
            adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))
        sys.exit(0)
    if time.time() > end:
        print(f"not on screen: {text}", *(v for v in (x.get("text") for x in nodes()) if v), sep="\n  ")
        sys.exit(1)
    time.sleep(1)
