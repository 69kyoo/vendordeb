#!/bin/bash
# usage: bl.sh <seconds> <log> <build args>   (dev helper: headless build with a time limit and a live log)
L=$1; F=$2; shift 2
timeout $L "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P "$(dirname "$0")/src/build.py" -- "$@" > "$F" 2>&1; echo "exit $?"
grep -v "Fra:\|Deprec\|use_nodes\|HIP\|^$\|Blender quit\|Saved:\|Time:\|^Blender 5\|Rendering\|Sample " "$F" | tail -25
