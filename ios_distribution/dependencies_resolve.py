#!/usr/bin/env python3
"""Resolve JS (npm ci, exact package-lock.json) and Swift (SwiftPM) dependencies."""
import os

from error_log import guarded
from ios_build import IOS_APP_DIR, REPO_ROOT, run


def resolve():
    run(["npm", "ci"], cwd=REPO_ROOT)
    run(["xcodebuild", "-resolvePackageDependencies", "-project", os.path.join(IOS_APP_DIR, "App.xcodeproj"),
         "-scheme", "App"])


if __name__ == "__main__":
    guarded("dependencies_resolve", resolve)
