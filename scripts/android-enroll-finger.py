#!/usr/bin/env python3
"""Gives a fresh Android emulator a PIN (1234) and one fingerprint (id 1).

The system's own enrolment screens differ per Android version, so this
presses whatever button leads on, and touches the sensor when there is none.
Ends when Android reports an enrolled finger.
"""
import re
import subprocess
import sys
import time


def adb(*args: str) -> str:
    return subprocess.run(["adb", *args], capture_output=True, text=True, check=False).stdout


def enrolled() -> bool:
    dump = adb("shell", "dumpsys", "fingerprint")
    return re.search(r'"count":\s*[1-9]', dump) is not None


adb("shell", "locksettings", "set-pin", "1234")
adb("shell", "am", "start", "-a", "android.settings.FINGERPRINT_ENROLL")
time.sleep(4)

NEXT = re.compile(r"^(next|more|i agree|agree|continue|start|got it|ok|yes)$", re.IGNORECASE)
for step in range(40):
    if enrolled():
        print(f"finger enrolled after {step} steps")
        adb("shell", "input", "keyevent", "3")
        # Key presses took Android out of touch mode, and then it focuses the
        # first text field of whatever opens next. A tap brings it back.
        time.sleep(1)
        adb("shell", "input", "tap", "540", "900")
        sys.exit(0)
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
    ui = adb("shell", "cat", "/sdcard/ui.xml")
    texts = re.findall(r'text="([^"]+)"', ui)
    print(step, texts[:8])
    if any(re.search(r"(enter|confirm) your (device )?pin", t, re.IGNORECASE) for t in texts):
        adb("shell", "input", "text", "1234")
        adb("shell", "input", "keyevent", "66")
        time.sleep(3)
        continue
    button = next(
        (b for t, b in re.findall(r'text="([^"]*)"[^>]*bounds="(\[[^"]+\])"', ui) if NEXT.match(t)),
        None,
    )
    if button:
        x1, y1, x2, y2 = map(int, re.findall(r"\d+", button))
        adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))
    else:
        adb("emu", "finger", "touch", "1")
        time.sleep(0.5)
        adb("emu", "finger", "remove")
    time.sleep(1.5)
print("no finger enrolled", file=sys.stderr)
sys.exit(1)
