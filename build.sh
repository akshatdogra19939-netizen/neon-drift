#!/bin/sh
set -eu
cd "$(dirname "$0")"
B="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
"$B" -b -t 8 --python-exit-code 1 -P car.py
python3 verify.py
"$B" -b -t 8 --python-exit-code 1 -P render.py
