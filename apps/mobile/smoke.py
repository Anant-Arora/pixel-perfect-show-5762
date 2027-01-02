"""Black-box checks against the exact release artifact with networking off."""
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path


def adb(*args):
    return subprocess.check_output(["adb", *args], timeout=35)


def find(label):
    for _ in range(5):
        adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
        raw = adb("exec-out", "cat", "/sdcard/ui.xml")
        Path("ui.xml").write_bytes(raw)
        for node in ET.fromstring(raw).iter():
            if label in [node.get("content-desc"), node.get("text")]:
                return node
        time.sleep(1)
    raise AssertionError("Missing accessible control " + label)


def tap(label):
    node = find(label)
    left, top, right, bottom = map(int, re.findall(r"\d+", node.get("bounds")))
    assert right > left and bottom > top
    adb("shell", "input", "tap", str((left + right)//2), str((top + bottom)//2))
    time.sleep(.8)


def screenshot(name):
    Path(name + ".png").write_bytes(adb("exec-out", "screencap", "-p"))


try:
    screenshot("Welcome")
    tap("Explore demo")
    find("Explore activity")
    assert b"cash flow" in Path("ui.xml").read_bytes().lower()
    screenshot("Overview")
    tap("Hide")
    find("Show")
    assert "₹" not in Path("ui.xml").read_text()
    tap("Show")
    tap("Activity")
    find("Search")
    screenshot("Activity")
    tap("Intelligence")
    tap("See net worth")
    find("Earlier")
    screenshot("Twin")
    adb("shell", "input", "keyevent", "4")
    find("See net worth")
    tap("Profile")
    tap("Switch theme")
    screenshot("Theme")
    tap("Exit demo")
    find("Explore demo")
except Exception:
    print(adb("logcat", "-b", "crash", "-d", "-t", "60").decode(errors="replace"))
    screenshot("Failure")
    raise
