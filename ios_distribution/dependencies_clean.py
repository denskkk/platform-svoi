#!/usr/bin/env python3
"""Delete JS (node_modules, npm cache) and Swift (SwiftPM cache, App DerivedData) dependency caches."""
import glob
import os
import shutil

from error_log import guarded
from ios_build import REPO_ROOT, run

HOME = os.path.expanduser("~")


def clean():
    paths = [os.path.join(REPO_ROOT, "node_modules"),
             os.path.join(HOME, "Library/Caches/org.swift.swiftpm"),
             os.path.join(HOME, "Library/org.swift.swiftpm"),
             *glob.glob(os.path.join(HOME, "Library/Developer/Xcode/DerivedData/App-*"))]
    for p in paths:
        print("- removing", p)
        shutil.rmtree(p, ignore_errors=True)
    run(["npm", "cache", "clean", "--force"], cwd=REPO_ROOT)


if __name__ == "__main__":
    guarded("dependencies_clean", clean)
