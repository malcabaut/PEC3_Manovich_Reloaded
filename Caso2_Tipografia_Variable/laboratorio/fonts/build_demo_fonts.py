#!/usr/bin/env python3
"""
Generador didáctico de fuentes para el Caso 2 (PEC3 Cultura Digital — UOC).
Construye dos archivos TrueType 100 % válidos para Windows/macOS/Web con
soporte completo en español (A-Z, a-z reales con ascendentes/descendentes,
Ñ/ñ, ÁÉÍÓÚ/áéíóú, Ü/ü, 0-9 y puntuación ¿?¡!,;:()):
  1. ManovichFija-Regular.ttf : Fuente estática clásica (sin fvar/gvar — Remediación).
  2. ManovichVar.ttf          : OpenType Variable Font real con fvar + gvar + STAT
                                (ejes 'wght' 100..900 y 'wdth' 75..150 — Hibridación).
"""

import os
from fontTools.fontBuilder import FontBuilder
from fontTools.otlLib.builder import buildStatTable
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import newTable
from fontTools.ttLib.tables._f_v_a_r import Axis, NamedInstance
from fontTools.ttLib.tables._g_v_a_r import TupleVariation

OUT_DIR = os.path.dirname(os.path.abspath(__file__))

H = 660.0       # Altura de mayúsculas y ascendentes
XH = 460.0      # Altura de x (minúsculas)
DESC = -160.0   # Profundidad de descendentes (g, j, p, q, y)
LSB = 55.0      # Margen lateral izquierdo


def rect(x0, y0, x1, y1):
    """Contorno exterior horario (clockwise) para TrueType."""
    return [(x0, y0), (x0, y1), (x1, y1), (x1, y0)]


def rect_ccw(x0, y0, x1, y1):
    """Contorno interior antihorario (contra-forma/hueco) para TrueType."""
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def acute_accent(xC, top_y, t):
    """Tilde aguda inclinada sobre top_y."""
    w = max(t * 1.1, 64.0)
    h = max(t * 1.0, 82.0)
    y0 = top_y + 52.0
    y1 = y0 + h
    return [
        (xC - w * 0.45, y0),
        (xC + w * 0.15, y1),
        (xC + w * 0.65, y1),
        (xC + w * 0.05, y0),
    ]


def tilde_accent(xC, W, top_y, t):
    """Virgulilla horizontal para Ñ / ñ."""
    y0 = top_y + 60.0
    th = max(t * 0.72, 24.0)
    hw = min(W * 0.36, 160.0)
    return rect(xC - hw, y0, xC + hw, y0 + th)


def dieresis_accent(xC, top_y, t):
    """Diéresis (dos puntos) para Ü / ü."""
    y0 = top_y + 60.0
    s = max(t * 0.85, 32.0)
    gap = s * 0.72
    return [
        rect(xC - gap - s, y0, xC - gap, y0 + s),
        rect(xC + gap, y0, xC + gap + s, y0 + s),
    ]


def lower_glyph_contours(char, W, t):
    """Glifos minúsculos reales (a-z) con altura XH=460, ascendentes H=660 y descendentes DESC=-160."""
    # Para glifos de un solo asta vertical (i, l), el grosor no se limita por W*0.38
    if char in ("i", "l"):
        t = min(t, W * 0.90, XH * 0.30)
    else:
        t = min(t, W * 0.38, XH * 0.30)
    ht = t / 2.0
    xL = LSB
    xR = LSB + W
    xC = LSB + W / 2.0
    xm = XH / 2.0
    dot_s = t

    if char == "a":
        return [
            rect(xL, XH - t, xR, XH),
            rect(xR - t, 0, xR, XH),
            rect(xL, 0, xR, xm + ht),
            rect_ccw(xL + t, t, xR - t, xm - ht),
        ]
    if char == "b":
        return [
            rect(xL, 0, xL + t, H),
            rect(xL, 0, xR, XH),
            rect_ccw(xL + t, t, xR - t, XH - t),
        ]
    if char == "c":
        return [
            rect(xL, 0, xL + t, XH),
            rect(xL, XH - t, xR, XH),
            rect(xL, 0, xR, t),
        ]
    if char == "d":
        return [
            rect(xR - t, 0, xR, H),
            rect(xL, 0, xR, XH),
            rect_ccw(xL + t, t, xR - t, XH - t),
        ]
    if char == "e":
        return [
            rect(xL, 0, xL + t, XH),
            rect(xL, XH - t, xR, XH),
            rect(xR - t, xm - ht, xR, XH),
            rect(xL, xm - ht, xR, xm + ht),
            rect(xL, 0, xR, t),
        ]
    if char == "f":
        return [
            rect(xC - ht, 0, xC + ht, H),
            rect(xC - ht, H - t, xR, H),
            rect(xL + W * 0.08, XH - t, xR - W * 0.06, XH),
        ]
    if char == "g":
        return [
            rect(xL, 0, xR, XH),
            rect_ccw(xL + t, t, xR - t, XH - t),
            rect(xR - t, DESC, xR, XH),
            rect(xL, DESC, xR, DESC + t),
        ]
    if char == "h":
        return [
            rect(xL, 0, xL + t, H),
            rect(xL, XH - t, xR, XH),
            rect(xR - t, 0, xR, XH),
        ]
    if char == "i":
        return [
            rect(xC - ht, 0, xC + ht, XH),
            rect(xC - dot_s / 2, XH + 75.0, xC + dot_s / 2, XH + 75.0 + dot_s),
        ]
    if char == "j":
        return [
            rect(xC - ht, DESC, xC + ht, XH),
            rect(xL, DESC, xC + ht, DESC + t),
            rect(xC - dot_s / 2, XH + 75.0, xC + dot_s / 2, XH + 75.0 + dot_s),
        ]
    if char == "k":
        up = [(xL + t, xm), (xR - t, XH), (xR, XH), (xL + t, xm - ht)]
        dn = [(xL + t, xm + ht), (xL + t, xm - ht), (xR, 0), (xR - t, 0)]
        return [rect(xL, 0, xL + t, H), up, dn]
    if char == "l":
        return [rect(xC - ht, 0, xC + ht, H)]
    if char == "m":
        return [
            rect(xL, 0, xL + t, XH),
            rect(xC - ht, 0, xC + ht, XH),
            rect(xR - t, 0, xR, XH),
            rect(xL, XH - t, xR, XH),
        ]
    if char == "n":
        return [
            rect(xL, 0, xL + t, XH),
            rect(xL, XH - t, xR, XH),
            rect(xR - t, 0, xR, XH),
        ]
    if char == "o":
        return [rect(xL, 0, xR, XH), rect_ccw(xL + t, t, xR - t, XH - t)]
    if char == "p":
        return [
            rect(xL, DESC, xL + t, XH),
            rect(xL, 0, xR, XH),
            rect_ccw(xL + t, t, xR - t, XH - t),
        ]
    if char == "q":
        return [
            rect(xR - t, DESC, xR, XH),
            rect(xL, 0, xR, XH),
            rect_ccw(xL + t, t, xR - t, XH - t),
        ]
    if char == "r":
        return [
            rect(xL, 0, xL + t, XH),
            rect(xL, XH - t, xR, XH),
        ]
    if char == "s":
        return [
            rect(xL, XH - t, xR, XH),
            rect(xL, xm - ht, xL + t, XH),
            rect(xL, xm - ht, xR, xm + ht),
            rect(xR - t, 0, xR, xm + ht),
            rect(xL, 0, xR, t),
        ]
    if char == "t":
        return [
            rect(xC - ht, 0, xC + ht, H - 50),
            rect(xL + W * 0.06, XH - t, xR - W * 0.06, XH),
            rect(xC - ht, 0, xR - W * 0.08, t),
        ]
    if char == "u":
        return [
            rect(xL, 0, xL + t, XH),
            rect(xR - t, 0, xR, XH),
            rect(xL, 0, xR, t),
        ]
    if char == "v":
        l1 = [(xL, XH), (xL + t, XH), (xC + ht, 0), (xC - ht, 0)]
        l2 = [(xR - t, XH), (xR, XH), (xC + ht, 0), (xC - ht, 0)]
        return [l1, l2]
    if char == "w":
        q1 = xL + W * 0.28
        q3 = xL + W * 0.72
        s1 = [(xL, XH), (xL + t, XH), (q1 + ht, 0), (q1 - ht, 0)]
        s2 = [(q1 - ht, 0), (xC - ht, XH * 0.65), (xC + ht, XH * 0.65), (q1 + ht, 0)]
        s3 = [(xC - ht, XH * 0.65), (xC + ht, XH * 0.65), (q3 + ht, 0), (q3 - ht, 0)]
        s4 = [(q3 - ht, 0), (xR - t, XH), (xR, XH), (q3 + ht, 0)]
        return [s1, s2, s3, s4]
    if char == "x":
        d1 = [(xL, XH), (xL + t, XH), (xR, 0), (xR - t, 0)]
        d2 = [(xL, 0), (xR - t, XH), (xR, XH), (xL + t, 0)]
        return [d1, d2]
    if char == "y":
        l1 = [(xL, XH), (xL + t, XH), (xC + ht, 0), (xC - ht, 0)]
        l2 = [(xR - t, XH), (xR, XH), (xL + W * 0.25 + ht, DESC), (xL + W * 0.25 - ht, DESC)]
        return [l1, l2]
    if char == "z":
        diag = [(xL, 0), (xR - t, XH), (xR, XH), (xL + t, 0)]
        return [rect(xL, XH - t, xR, XH), rect(xL, 0, xR, t), diag]

    return [rect(xL, 0, xR, XH), rect_ccw(xL + t, t, xR - t, XH - t)]


def base_glyph_contours(char, W, t):
    """Glifos mayúsculos (A-Z), dígitos (0-9) y puntuación."""
    if "a" <= char <= "z":
        return lower_glyph_contours(char, W, t)

    m = H / 2.0
    if char in ("I", "!", "¡"):
        t = min(t, W * 0.90, H * 0.27)
    else:
        t = min(t, W * 0.40, H * 0.27)
    ht = t / 2.0
    xL = LSB
    xR = LSB + W
    xC = LSB + W / 2.0

    if char == " ":
        return []
    if char == ".":
        s = max(t * 1.15, 36.0)
        return [rect(xC - s / 2, 0, xC + s / 2, s)]
    if char == ",":
        s = max(t * 1.1, 34.0)
        return [[(xC - s * 0.4, s), (xC + s * 0.5, s), (xC + s * 0.1, -90), (xC - s * 0.5, -90)]]
    if char == ":":
        s = max(t * 1.1, 34.0)
        return [rect(xC - s / 2, 0, xC + s / 2, s), rect(xC - s / 2, m, xC + s / 2, m + s)]
    if char == ";":
        s = max(t * 1.1, 34.0)
        return [
            rect(xC - s / 2, m, xC + s / 2, m + s),
            [(xC - s * 0.4, s), (xC + s * 0.5, s), (xC + s * 0.1, -90), (xC - s * 0.5, -90)],
        ]
    if char == "-":
        return [rect(xL + W * 0.12, m - ht, xR - W * 0.12, m + ht)]
    if char == "_":
        return [rect(xL, -90, xR, -90 + t)]
    if char == "!":
        s = max(t * 1.1, 34.0)
        return [rect(xC - ht, s * 1.9, xC + ht, H), rect(xC - s / 2, 0, xC + s / 2, s)]
    if char == "¡":
        s = max(t * 1.1, 34.0)
        return [rect(xC - s / 2, H - s, xC + s / 2, H), rect(xC - ht, -80, xC + ht, H - s * 1.9)]
    if char == "?":
        s = max(t * 1.1, 34.0)
        return [
            rect(xL, H - t, xR, H),
            rect(xR - t, m, xR, H),
            rect(xC - ht, m, xR, m + t),
            rect(xC - ht, s * 1.9, xC + ht, m + t),
            rect(xC - s / 2, 0, xC + s / 2, s),
        ]
    if char == "¿":
        s = max(t * 1.1, 34.0)
        return [
            rect(xC - s / 2, H - s, xC + s / 2, H),
            rect(xC - ht, m - t, xC + ht, H - s * 1.9),
            rect(xL, m - t, xC + ht, m),
            rect(xL, -80, xL + t, m),
            rect(xL, -80, xR, -80 + t),
        ]
    if char == "(":
        return [rect(xC - ht, 0, xC + ht, H), rect(xC - ht, H - t, xR, H), rect(xC - ht, 0, xR, t)]
    if char == ")":
        return [rect(xC - ht, 0, xC + ht, H), rect(xL, H - t, xC + ht, H), rect(xL, 0, xC + ht, t)]
    if char == "/":
        return [[(xL, 0), (xR - t, H), (xR, H), (xL + t, 0)]]
    if char == "'":
        return [rect(xC - ht, H - 190, xC + ht, H)]
    if char == '"':
        g = max(t * 0.7, 30.0)
        return [rect(xC - g - ht, H - 190, xC - g + ht, H), rect(xC + g - ht, H - 190, xC + g + ht, H)]
    if char == "«":
        d1 = [(xL, m), (xC, H * 0.72), (xC + t * 0.8, H * 0.72), (xL + t * 0.8, m)]
        d2 = [(xL, m), (xL + t * 0.8, m), (xC + t * 0.8, H * 0.28), (xC, H * 0.28)]
        return [d1, d2]
    if char == "»":
        d1 = [(xC - t * 0.8, H * 0.72), (xC, H * 0.72), (xR, m), (xR - t * 0.8, m)]
        d2 = [(xC - t * 0.8, H * 0.28), (xR - t * 0.8, m), (xR, m), (xC, H * 0.28)]
        return [d1, d2]

    # Dígitos 0-9
    if char == "0":
        return [rect(xL, 0, xR, H), rect_ccw(xL + t, t, xR - t, H - t)]
    if char == "1":
        return [rect(xC - ht, 0, xC + ht, H), rect(xL + W * 0.12, H - t, xC + ht, H), rect(xL, 0, xR, t)]
    if char == "2":
        return [
            rect(xL, H - t, xR, H),
            rect(xR - t, m - ht, xR, H),
            rect(xL, m - ht, xR, m + ht),
            rect(xL, 0, xL + t, m + ht),
            rect(xL, 0, xR, t),
        ]
    if char == "3":
        return [rect(xL, H - t, xR, H), rect(xL, m - ht, xR, m + ht), rect(xL, 0, xR, t), rect(xR - t, 0, xR, H)]
    if char == "4":
        return [rect(xL, m - ht, xL + t, H), rect(xL, m - ht, xR, m + ht), rect(xR - t, 0, xR, H)]
    if char == "5":
        return [
            rect(xL, H - t, xR, H),
            rect(xL, m - ht, xL + t, H),
            rect(xL, m - ht, xR, m + ht),
            rect(xR - t, 0, xR, m + ht),
            rect(xL, 0, xR, t),
        ]
    if char == "6":
        return [
            rect(xL, 0, xL + t, H),
            rect(xL, H - t, xR, H),
            rect(xL, m - ht, xR, m + ht),
            rect(xR - t, 0, xR, m + ht),
            rect(xL, 0, xR, t),
        ]
    if char == "7":
        return [rect(xL, H - t, xR, H), [(xR - t, H), (xR, H), (xC + ht, 0), (xC - ht, 0)]]
    if char == "8":
        return [
            rect(xL, 0, xL + t, H),
            rect(xR - t, 0, xR, H),
            rect(xL, H - t, xR, H),
            rect(xL, m - ht, xR, m + ht),
            rect(xL, 0, xR, t),
        ]
    if char == "9":
        return [
            rect(xL, m - ht, xL + t, H),
            rect(xR - t, 0, xR, H),
            rect(xL, H - t, xR, H),
            rect(xL, m - ht, xR, m + ht),
            rect(xL, 0, xR, t),
        ]

    # Mayúsculas A-Z
    if char == "I":
        return [rect(xC - ht, 0, xC + ht, H)]
    if char == "L":
        return [rect(xL, 0, xL + t, H), rect(xL, 0, xR, t)]
    if char == "T":
        return [rect(xL, H - t, xR, H), rect(xC - ht, 0, xC + ht, H)]
    if char == "H":
        return [rect(xL, 0, xL + t, H), rect(xR - t, 0, xR, H), rect(xL, m - ht, xR, m + ht)]
    if char == "E":
        return [
            rect(xL, 0, xL + t, H),
            rect(xL, H - t, xR, H),
            rect(xL, m - ht, xR - W * 0.14, m + ht),
            rect(xL, 0, xR, t),
        ]
    if char == "F":
        return [rect(xL, 0, xL + t, H), rect(xL, H - t, xR, H), rect(xL, m - ht, xR - W * 0.18, m + ht)]
    if char == "O":
        return [rect(xL, 0, xR, H), rect_ccw(xL + t, t, xR - t, H - t)]
    if char == "C":
        return [rect(xL, 0, xL + t, H), rect(xL, H - t, xR, H), rect(xL, 0, xR, t)]
    if char == "U":
        return [rect(xL, 0, xL + t, H), rect(xR - t, 0, xR, H), rect(xL, 0, xR, t)]
    if char == "G":
        return [
            rect(xL, 0, xL + t, H),
            rect(xL, H - t, xR, H),
            rect(xL, 0, xR, t),
            rect(xR - t, 0, xR, m + ht),
            rect(xC, m - ht, xR, m + ht),
        ]
    if char == "D":
        return [rect(xL, 0, xR - t * 0.3, H), rect_ccw(xL + t, t, xR - t * 1.3, H - t)]
    if char == "P":
        return [rect(xL, 0, xL + t, H), rect(xL, H - t, xR, H), rect(xR - t, m - ht, xR, H), rect(xL, m - ht, xR, m + ht)]
    if char == "B":
        return [
            rect(xL, 0, xL + t, H),
            rect(xL, H - t, xR - t * 0.2, H),
            rect(xL, m - ht, xR, m + ht),
            rect(xL, 0, xR, t),
            rect(xR - t, m, xR - t * 0.2, H),
            rect(xR - t, 0, xR, m),
        ]
    if char == "R":
        diag = [(xC - ht, m), (xC + ht, m), (xR, 0), (xR - t, 0)]
        return [rect(xL, 0, xL + t, H), rect(xL, H - t, xR, H), rect(xR - t, m - ht, xR, H), rect(xL, m - ht, xR, m + ht), diag]
    if char == "A":
        left_leg = [(xL, 0), (xC - ht, H), (xC + ht, H), (xL + t, 0)]
        right_leg = [(xC - ht, H), (xC + ht, H), (xR, 0), (xR - t, 0)]
        bar = rect(xL + W * 0.16, H * 0.28, xR - W * 0.16, H * 0.28 + t)
        return [left_leg, right_leg, bar]
    if char == "V":
        left_leg = [(xL, H), (xL + t, H), (xC + ht, 0), (xC - ht, 0)]
        right_leg = [(xR - t, H), (xR, H), (xC + ht, 0), (xC - ht, 0)]
        return [left_leg, right_leg]
    if char == "M":
        d1 = [(xL, H), (xL + t, H), (xC + ht, H * 0.25), (xC - ht, H * 0.25)]
        d2 = [(xR - t, H), (xR, H), (xC + ht, H * 0.25), (xC - ht, H * 0.25)]
        return [rect(xL, 0, xL + t, H), rect(xR - t, 0, xR, H), d1, d2]
    if char == "N":
        diag = [(xL, H), (xL + t, H), (xR, 0), (xR - t, 0)]
        return [rect(xL, 0, xL + t, H), rect(xR - t, 0, xR, H), diag]
    if char == "W":
        q1 = xL + W * 0.28
        q3 = xL + W * 0.72
        s1 = [(xL, H), (xL + t, H), (q1 + ht, 0), (q1 - ht, 0)]
        s2 = [(q1 - ht, 0), (xC - ht, H * 0.65), (xC + ht, H * 0.65), (q1 + ht, 0)]
        s3 = [(xC - ht, H * 0.65), (xC + ht, H * 0.65), (q3 + ht, 0), (q3 - ht, 0)]
        s4 = [(q3 - ht, 0), (xR - t, H), (xR, H), (q3 + ht, 0)]
        return [s1, s2, s3, s4]
    if char == "Z":
        diag = [(xL, 0), (xR - t, H), (xR, H), (xL + t, 0)]
        return [rect(xL, H - t, xR, H), rect(xL, 0, xR, t), diag]
    if char == "S":
        return [
            rect(xL, H - t, xR, H),
            rect(xL, m - ht, xL + t, H),
            rect(xL, m - ht, xR, m + ht),
            rect(xR - t, 0, xR, m + ht),
            rect(xL, 0, xR, t),
        ]
    if char == "K":
        up = [(xL + t, m), (xR - t, H), (xR, H), (xL + t, m - ht)]
        dn = [(xL + t, m + ht), (xL + t, m - ht), (xR, 0), (xR - t, 0)]
        return [rect(xL, 0, xL + t, H), up, dn]
    if char == "X":
        d1 = [(xL, H), (xL + t, H), (xR, 0), (xR - t, 0)]
        d2 = [(xL, 0), (xR - t, H), (xR, H), (xL + t, 0)]
        return [d1, d2]
    if char == "Y":
        l1 = [(xL, H), (xL + t, H), (xC + ht, m), (xC - ht, m)]
        l2 = [(xR - t, H), (xR, H), (xC + ht, m), (xC - ht, m)]
        return [l1, l2, rect(xC - ht, 0, xC + ht, m + ht)]
    if char == "J":
        return [rect(xR - t, 0, xR, H), rect(xL, 0, xR, t), rect(xL, 0, xL + t, H * 0.30)]
    if char == "Q":
        tail = [(xC, H * 0.25), (xC + t, H * 0.25), (xR + t * 0.4, -60), (xR - t * 0.6, -60)]
        return [rect(xL, 0, xR, H), rect_ccw(xL + t, t, xR - t, H - t), tail]

    return [rect(xL, 0, xR, H), rect_ccw(xL + t, t, xR - t, H - t)]


def glyph_contours(char, W, t):
    """Soporta letras acentuadas reales en español (mayúsculas y minúsculas) con topología constante."""
    xC = LSB + W / 2.0
    t_up = min(t, W * 0.40, H * 0.27)
    t_lo = min(t, W * 0.38, XH * 0.30)

    if char in ("Á", "É", "Í", "Ó", "Ú"):
        base_map = {"Á": "A", "É": "E", "Í": "I", "Ó": "O", "Ú": "U"}
        return base_glyph_contours(base_map[char], W, t) + [acute_accent(xC, H, t_up)]
    if char == "Ñ":
        return base_glyph_contours("N", W, t) + [tilde_accent(xC, W, H, t_up)]
    if char == "Ü":
        return base_glyph_contours("U", W, t) + dieresis_accent(xC, H, t_up)

    if char in ("á", "é", "ó", "ú"):
        base_map = {"á": "a", "é": "e", "ó": "o", "ú": "u"}
        return lower_glyph_contours(base_map[char], W, t) + [acute_accent(xC, XH, t_lo)]
    if char == "í":
        # Sin punto, con tilde aguda encima (mismo grosor que 'i')
        t_i = min(t, W * 0.90, XH * 0.30)
        ht = t_i / 2.0
        return [rect(xC - ht, 0, xC + ht, XH), acute_accent(xC, XH, t_i)]
    if char == "ñ":
        return lower_glyph_contours("n", W, t) + [tilde_accent(xC, W, XH, t_lo)]
    if char == "ü":
        return lower_glyph_contours("u", W, t) + dieresis_accent(xC, XH, t_lo)

    return base_glyph_contours(char, W, t)


CHARS = list(
    "ABCDEFGHIJKLMNOPQRSTUVWXYZÑÁÉÍÓÚÜ"
    "abcdefghijklmnopqrstuvwxyzñáéíóúü"
    "0123456789"
    " .,:;-_!¡?¿()/'\"«»"
)
GLYPH_ORDER = [".notdef"] + [f"g_{ord(c)}" for c in CHARS]


def char_width(c, W_default):
    if c == " ":
        return 240.0
    if c in ("I", "Í", "i", "í", "l", ".", ",", ":", ";", "!", "¡", "'"):
        return 175.0
    if c in ("f", "j", "r", "t", "(", ")", '"'):
        return 275.0
    if c in ("m", "w"):
        return W_default * 1.15
    if "a" <= c <= "z" or c in ("ñ", "á", "é", "ó", "ú", "ü"):
        return W_default * 0.88
    return W_default


def build_tt_glyph(contours):
    pen = TTGlyphPen(None)
    for contour in contours:
        if not contour:
            continue
        pen.moveTo((round(contour[0][0]), round(contour[0][1])))
        for pt in contour[1:]:
            pen.lineTo((round(pt[0]), round(pt[1])))
        pen.closePath()
    return pen.glyph()


def flatten_points(contours):
    pts = []
    for contour in contours:
        for x, y in contour:
            pts.append((round(x), round(y)))
    return pts


def build_base_font(family_name, ps_name, W_default=450.0, t_default=74.0):
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(GLYPH_ORDER)

    cmap = {ord(c): f"g_{ord(c)}" for c in CHARS}
    fb.setupCharacterMap(cmap)

    glyf = {}
    metrics = {}

    nd = [rect(55, 0, 435, 660), rect_ccw(125, 70, 365, 590)]
    glyf[".notdef"] = build_tt_glyph(nd)
    metrics[".notdef"] = (490, 55)

    for c in CHARS:
        gname = f"g_{ord(c)}"
        w_c = char_width(c, W_default)
        contours = glyph_contours(c, w_c, t_default)
        glyf[gname] = build_tt_glyph(contours)
        adv = round(w_c + 2 * LSB)
        metrics[gname] = (adv, round(LSB) if contours else 0)

    fb.setupGlyf(glyf)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=920, descent=-200, lineGap=0)
    fb.setupNameTable(
        {
            "copyright": "PEC3 Cultura Digital (UOC) - Miguel Alcaide Bautista",
            "familyName": family_name,
            "styleName": "Regular",
            "uniqueFontIdentifier": f"1.000;UOC;{ps_name}",
            "fullName": f"{family_name} Regular",
            "version": "Version 1.000",
            "psName": ps_name,
        }
    )
    fb.setupOS2(
        version=4,
        sTypoAscender=860,
        sTypoDescender=-180,
        sTypoLineGap=0,
        usWinAscent=920,
        usWinDescent=200,
        sxHeight=460,
        sCapHeight=660,
        usWeightClass=400,
        usWidthClass=5,
        fsType=0,
        fsSelection=0x0040,
        achVendID="UOC ",
    )
    fb.setupPost(keepGlyphNames=True)
    fb.setupMaxp()
    fb.updateHead(fontRevision=1.0, lowestRecPPEM=8)

    font = fb.font
    font["OS/2"].ulCodePageRange1 = 1  # Latin 1 (Windows-1252, requerido por Windows Font Viewer)
    font["OS/2"].recalcAvgCharWidth(font)
    font["OS/2"].recalcUnicodeRanges(font)
    return font


def add_variable_tables(font, W_default=450.0, t_default=74.0):
    fvar = newTable("fvar")
    name_table = font["name"]

    def add_name(text):
        return name_table.addName(text)

    ax_wght = Axis()
    ax_wght.axisTag = "wght"
    ax_wght.minValue = 100.0
    ax_wght.defaultValue = 400.0
    ax_wght.maxValue = 900.0
    ax_wght.axisNameID = add_name("Weight")

    ax_wdth = Axis()
    ax_wdth.axisTag = "wdth"
    ax_wdth.minValue = 75.0
    ax_wdth.defaultValue = 100.0
    ax_wdth.maxValue = 150.0
    ax_wdth.axisNameID = add_name("Width")

    fvar.axes = [ax_wght, ax_wdth]

    for label, wght_v, wdth_v in [
        ("Thin", 100.0, 100.0),
        ("Regular", 400.0, 100.0),
        ("Bold", 700.0, 100.0),
        ("Black Expanded", 900.0, 150.0),
    ]:
        inst = NamedInstance()
        inst.subfamilyNameID = add_name(label)
        inst.coordinates = {"wght": wght_v, "wdth": wdth_v}
        fvar.instances.append(inst)

    font["fvar"] = fvar

    buildStatTable(
        font,
        [
            dict(
                tag="wght",
                name="Weight",
                ordering=0,
                values=[
                    dict(value=100, name="Thin"),
                    dict(value=400, name="Regular", flags=0x2),
                    dict(value=700, name="Bold"),
                    dict(value=900, name="Black"),
                ],
            ),
            dict(
                tag="wdth",
                name="Width",
                ordering=1,
                values=[
                    dict(value=75, name="Condensed"),
                    dict(value=100, name="Normal", flags=0x2),
                    dict(value=150, name="Expanded"),
                ],
            ),
        ],
    )

    gvar = newTable("gvar")
    gvar.version = 1
    gvar.reserved = 0
    gvar.variations = {}

    masters = [
        ({"wght": (-1.0, -1.0, 0.0)}, lambda w: w, 22.0),
        ({"wght": (0.0, 1.0, 1.0)}, lambda w: w, 156.0),
        ({"wdth": (-1.0, -1.0, 0.0)}, lambda w: w * 0.72, t_default),
        ({"wdth": (0.0, 1.0, 1.0)}, lambda w: w * 1.52, t_default),
    ]

    for gname in GLYPH_ORDER:
        if gname == ".notdef":
            gvar.variations[gname] = []
            continue
        c = chr(int(gname.split("_")[1]))
        w_base = char_width(c, W_default)
        base_contours = glyph_contours(c, w_base, t_default)
        base_pts = flatten_points(base_contours)
        base_adv = round(w_base + 2 * LSB)

        tvs = []
        for axes_coord, w_fn, t_val in masters:
            m_w = w_fn(w_base)
            m_contours = glyph_contours(c, m_w, t_val)
            m_pts = flatten_points(m_contours)
            m_adv = round(m_w + 2 * LSB)

            assert len(m_pts) == len(base_pts), f"Topología distinta en {c}: {len(m_pts)} vs {len(base_pts)}"
            deltas = [(mx - bx, my - by) for (bx, by), (mx, my) in zip(base_pts, m_pts)]
            deltas.extend([(0, 0), (m_adv - base_adv, 0), (0, 0), (0, 0)])
            tvs.append(TupleVariation(axes_coord, deltas))

        gvar.variations[gname] = tvs

    font["gvar"] = gvar


def main():
    os.makedirs(OUT_DIR, exist_ok=True)

    static_font = build_base_font("Manovich Fija", "ManovichFija-Regular")
    static_path = os.path.join(OUT_DIR, "ManovichFija-Regular.ttf")
    static_font.save(static_path)

    var_font = build_base_font("Manovich Variable", "ManovichVariable-Regular")
    add_variable_tables(var_font)
    var_path = os.path.join(OUT_DIR, "ManovichVar.ttf")
    var_font.save(var_path)

    print(f"OK Static:   {static_path} ({os.path.getsize(static_path)} bytes, {len(CHARS)} glifos)")
    print(f"OK Variable: {var_path} ({os.path.getsize(var_path)} bytes, {len(CHARS)} glifos)")


if __name__ == "__main__":
    main()
