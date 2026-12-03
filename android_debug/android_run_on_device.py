#!/usr/bin/env python3
"""Build the Debug app, install it on a connected Android device (default: the Pixel 9a) and launch it.

Usage (from anywhere):
    android_run_on_device.py                 # the connected Pixel 9a (or the only device)
    android_run_on_device.py -d <serial>     # pick a device by `adb devices` serial
    android_run_on_device.py --logcat        # stay attached and stream the app's log

Needs USB debugging enabled on the phone, the computer authorised on it, and `adb devices` showing it as "device".
Gradle can't start inside the Claude Code command sandbox; run it from your own terminal.
"""
import argparse
import os
import shutil
import subprocess
import sys

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANDROID_DIR = os.path.join(REPO_ROOT, "android")
PACKAGE = "com.sviy_dlya_svoih.android"
ACTIVITY = f"{PACKAGE}/.MainActivity"
DEFAULT_MODEL = "Pixel 9a"
ADB = shutil.which("adb") or os.path.expanduser("~/Library/Android/sdk/platform-tools/adb")


def run(cmd, **kwargs):
    print("+", " ".join(cmd))
    return subprocess.run(cmd, check=True, **kwargs)


def adb(serial, *args):
    return subprocess.run([ADB, "-s", serial, *args], check=True, capture_output=True, text=True).stdout.strip()


def pick_device(wanted):
    lines = subprocess.run([ADB, "devices"], check=True, capture_output=True, text=True).stdout.splitlines()[1:]
    serials = [l.split()[0] for l in lines if l.endswith("\tdevice")]
    if wanted:
        if wanted not in serials:
            sys.exit(f"Device {wanted} is not connected/authorised. Connected: {serials or 'none'}")
        return wanted
    if not serials:
        sys.exit("No device in `adb devices` (or it shows 'unauthorized': unlock the phone and accept the prompt).")
    pixels = [s for s in serials if adb(s, "shell", "getprop", "ro.product.model") == DEFAULT_MODEL]
    if len(pixels) == 1:
        return pixels[0]
    if len(serials) == 1:
        return serials[0]
    sys.exit(f"Several devices connected; pass -d <serial>. Connected: {serials}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("-d", "--device", help="adb serial of the target device")
    parser.add_argument("--logcat", action="store_true", help="stream the app's log after launching")
    args = parser.parse_args()

    if not os.path.isfile(ADB):
        sys.exit("adb not found: install Android platform-tools or add it to PATH.")
    serial = pick_device(args.device)
    print(f"Device: {serial} ({adb(serial, 'shell', 'getprop', 'ro.product.model')})")

    run(["npx", "cap", "sync", "android"], cwd=REPO_ROOT)  # regenerates gitignored capacitor.config.json and plugins
    # ANDROID_SERIAL makes installDebug target only this device
    run(["./gradlew", "installDebug"], cwd=ANDROID_DIR, env=dict(os.environ, ANDROID_SERIAL=serial))
    run([ADB, "-s", serial, "shell", "am", "start", "-n", ACTIVITY])

    if args.logcat:
        pid = adb(serial, "shell", "pidof", PACKAGE)
        run([ADB, "-s", serial, "logcat", f"--pid={pid}"] if pid else [ADB, "-s", serial, "logcat"])


if __name__ == "__main__":
    main()
