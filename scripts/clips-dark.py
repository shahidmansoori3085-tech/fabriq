"""Dark copies of the login clips (public/clips/*.webp -> *-d.webp) for the dark
login screen (founder 2026-12-23: the details step in the first step's colours).
Neutral pixels (page, cards, text, lines) are turned over onto the login's ink:
the page becomes the ink itself, cards a step lighter, text near white. Coloured
pixels (the orange, the blues) keep their own colour.
Run: python3 scripts/clips-dark.py
"""
import glob, os
import numpy as np
from PIL import Image

INK = np.array([0x12, 0x16, 0x1D], float)   # the login's background (components/login-gate.tsx)
CARD = INK                                  # a white card: the same ink, so the app sits in the page (founder 2026-12-23)
TEXT = np.array([0xEE, 0xF2, 0xF7], float)  # black text, on the ink
L_BG = 0.955                                 # the app's page colour and lighter: page / card

here = os.path.join(os.path.dirname(__file__), "..", "public", "clips")
for src in sorted(glob.glob(os.path.join(here, "*.webp"))):
    if src.endswith("-d.webp"):
        continue
    a = np.asarray(Image.open(src).convert("RGB"), float) / 255
    lum = (0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2])[..., None]
    mx, mn = a.max(-1, keepdims=True), a.min(-1, keepdims=True)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    # neutral: page -> ink, card -> card, darker -> towards text
    t_hi = np.clip((lum - L_BG) / (1 - L_BG), 0, 1)
    hi = INK + t_hi * (CARD - INK)
    f = np.clip((L_BG - lum) / L_BG, 0, 1) ** 0.85
    lo = INK + f * (TEXT - INK)
    neutral = np.where(lum >= L_BG, hi, lo)
    # coloured pixels keep their colour (a bright one keeps it fully)
    w = np.clip((sat - 0.18) / 0.32, 0, 1) * np.clip((mx - 0.25) / 0.35, 0, 1)
    out = w * (a * 255) + (1 - w) * neutral
    # what is all but the ink is the ink exactly, so no edge shows against the page
    near = np.abs(out - INK).max(-1, keepdims=True) <= 4
    out = np.where(near, INK, out)
    Image.fromarray(np.clip(np.round(out), 0, 255).astype(np.uint8)).save(src[:-5] + "-d.webp", lossless=True, method=6)
    print("dark:", os.path.basename(src))
