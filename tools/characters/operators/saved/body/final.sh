#!/bin/bash
cd "$(dirname "$0")"; ./multi.sh "out=shots/f1 parts=rolled samples=16" "out=shots/f1 parts=rolled poses=stand@1,run@0.45,run@1,crouch@1,strafe@1,reload@0.7,up@1 name=p size=1280x400 samples=16 gap=1.3" "out=shots/f2 parts=heavy samples=16" "out=shots/f2 parts=long,-head_goatee,head_buzz poses=walk@0.7,down@1,fire@1,dead@2.2 name=p size=1280x400 samples=16 gap=2.0 turn=-60"
