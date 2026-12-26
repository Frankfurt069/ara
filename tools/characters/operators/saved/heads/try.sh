#!/bin/bash
# try.sh out "shots" size : build + picture
cd "$(dirname "$0")"; ./run.sh $PWD/build.py var=${VAR:-weathered} | grep -E "Error|line|tufts|lowest"; ./run.sh $PWD/view.py out=$1 "shots=$2" size=${3:-640x640} lens=135 samples=${4:-28} ${@:5} | grep -E "Error|line [0-9]"
