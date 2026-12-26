#!/bin/bash
# all_base.sh   man: mesh, bake, paint (enemy a, friend f)
cd "$(dirname "$0")"; ./run.sh base.py && ./run.sh bake.py base 4096 && ./run.sh paint_base.py a f
