"""Weapon kit of ARA. In a weapon script:
    import sys; sys.path.insert(0, '/home/user/ara/tools/weapons')
    from kit import *
Guide: docs/WEAPON-KIT.md. Example: tools/weapons/kit/sample.py"""
import sys; sys.dont_write_bytecode = True
from .geo import *
from .parts import *
from . import marks, geo, parts
from .model import Model, Piece
