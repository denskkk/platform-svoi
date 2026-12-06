#!/usr/bin/env python3
"""Clean dependency caches first, then resolve JS and Swift dependencies."""
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))

if __name__ == "__main__":
    for script in ("dependencies_clean.py", "dependencies_resolve.py"):
        # check=False: the child already printed/logged its error; just stop the chain
        if subprocess.run([sys.executable, os.path.join(DIR, script)]).returncode:
            sys.exit(f"{script} failed; stopping.")
