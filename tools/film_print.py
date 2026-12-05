"""Make the newspaper's small print readable: a transparent patch laid over the (still) paper in the opening film.

Usage: uv run --no-project --with opencv-python-headless --with pillow python tools/film_print.py
Reads site/media/opening-desk.mp4 (any size, 9:16); writes opening-desk-print.webp (the patch) and the first/last stills with it applied.
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

M = Path(__file__).resolve().parent.parent / "site" / "media"
X, Y, W, H = 280, 340, 260, 100  # the part of the 720x1280 frame the patch covers
K = 4  # patch is drawn at 4x
cap = cv2.VideoCapture(str(M / "opening-desk.mp4"))
n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
frames = {}
for i in (0, n - 1):
    for j in range(i, max(-1, i - 5), -1):  # the reported frame count can be one too many
        cap.set(cv2.CAP_PROP_POS_FRAMES, j)
        ok, img = cap.read()
        if ok:
            frames[i] = img
            break
k = frames[0].shape[1] / 720  # the patch is worked out on a 720-wide frame; the film itself may be larger
f = cv2.resize(frames[0], (720, 1280), interpolation=cv2.INTER_AREA) if k != 1 else frames[0]

# Areas to clean: the line under the headline (leaving the tail of the y alone), and the badge text.
mask = np.zeros(f.shape[:2], np.uint8)
cv2.fillPoly(mask, [np.array([[297, 402], [430, 406], [434, 411], [450, 411], [454, 408], [523, 412], [523, 436], [512, 435], [296, 426]])], 255)
cv2.fillPoly(mask, [np.array([[354, 350], [471, 352], [468, 370], [354, 367]])], 255)
paper = cv2.GaussianBlur(cv2.dilate(f, np.ones((13, 13))), (0, 0), 6)  # the brightest paper nearby
patch = cv2.resize(paper[Y:Y + H, X:X + W], None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)
alpha = cv2.GaussianBlur(cv2.resize(mask[Y:Y + H, X:X + W], None, fx=K, fy=K), (0, 0), 3)
im = Image.fromarray(np.dstack([patch[:, :, ::-1], alpha]), "RGBA")


def text(s: str, size: int, cx: float, cy: float, angle: float, bold: int = 1) -> None:
    font = ImageFont.truetype("/System/Library/Fonts/HelveticaNeue.ttc", size, index=bold)
    layer = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).text(((cx - X) * K, (cy - Y) * K), s, font=font, fill=(58, 64, 68, 235), anchor="mm")
    im.alpha_composite(layer.rotate(-angle, resample=Image.BICUBIC, center=((cx - X) * K, (cy - Y) * K)))


text("32 TRAPS FOR AI AGENTS THAT PAY.", 44, 410, 412.5, 2.2)
text("DID YOURS ASK FIRST?", 44, 410, 423, 2.2)
text("THE CONSENT TIMES", 46, 413, 360, 1.0)
im.save(M / "opening-desk-print.webp", quality=90)
for i, name in ((0, "first"), (n - 1, "last")):
    base = Image.fromarray(frames[i][:, :, ::-1]).convert("RGBA")
    base.alpha_composite(im.resize((round(W * k), round(H * k)), Image.LANCZOS), (round(X * k), round(Y * k)))
    base.convert("RGB").save(M / f"opening-desk-{name}.webp", quality=84)
print("patch at", [round(v, 4) for v in (X / 720, Y / 1280, W / 720, H / 1280)])
