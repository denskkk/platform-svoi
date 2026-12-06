#!/usr/bin/env python3
"""Build a signed release App Bundle and upload it to Google Play.

Usage:
    ./android_build_and_upload_to_google_play.py [--track internal] [--status draft]
"""
import argparse

from android_build import build_aab
from error_log import guarded
from upload_to_google_play import upload

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--track", default="internal", help="internal, alpha (closed), beta (open) or production")
    parser.add_argument("--status", default="draft", choices=["draft", "completed", "inProgress", "halted"])
    args = parser.parse_args()
    guarded("upload_to_google_play", upload, build_aab(), args.track, args.status)
