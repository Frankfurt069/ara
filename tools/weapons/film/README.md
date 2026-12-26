# Picture series of the weapon in hand, without a browser

`OUT=<folder> tools/test/heavy.sh node tools/weapons/film/film.mjs <name> <weapon[:part+part]> <case,...> [columns] -- <next job>` runs the real weapon code and draws it in plain JavaScript as `<folder>/<name>.jpg` (the folder must exist).
Cases: `tactical@0.4 empty@0.7 shell@0.5 shellstart shellend shellendempty pump bolt melee inspect raise lower plate idle first@0.5 shot@0.05`; a third part turns the camera: `@l` from the left, `@t` from above, `@cl @cr @ct @cf @cb @cu` close to the hands from the left, right, top, front, back, below (`idle@0@cl`). `SIZE=720x540` sets the size of one picture.
Colours: green magazine, violet bolt or charging handle, red what the hand carries, light left arm, dark right arm. `BF=1` shows the inside of the sleeves red.
