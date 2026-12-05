"""Raise the three opening films to 1080p-class resolution with Real-ESRGAN (run locally), then encode them as H.264.

Redline (panther GIF, 10 fps) and Sovereign (bassist GIF, 10 fps): every frame upscaled 4x with realesrgan-x4plus, then
raised to 30 fps with optical-flow in-between frames. DPI (desk film, 24 fps, with sound): every frame upscaled 2x with
realesr-animevideov3-x2 (the photo model would take hours for 240 frames), sound re-attached with mux (Swift).
Usage: uv run --no-project --with opencv-python-headless python _studio/upscale_openings.py <work-dir>
"""
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]  # the folder holding _llm/esrgan and _studio/mux
ESR = ROOT / "_llm" / "esrgan" / "realesrgan-ncnn-vulkan"
DL = Path.home() / "Downloads"
W = Path(sys.argv[1])


def frames(path):
    cap, out = cv2.VideoCapture(str(path)), []
    while True:
        ok, f = cap.read()
        if not ok:
            return out
        out.append(f)


def upscale(name, imgs, model, scale):
    src, dst = W / name / "in", W / name / "out"
    src.mkdir(parents=True, exist_ok=True)
    dst.mkdir(parents=True, exist_ok=True)
    for i, f in enumerate(imgs):
        if not (dst / f"{i:04d}.png").exists():
            cv2.imwrite(str(src / f"{i:04d}.png"), f)
    todo = [p for p in sorted(src.glob("*.png")) if not (dst / p.name).exists()]
    if todo:
        tmp = W / name / "todo"
        tmp.mkdir(exist_ok=True)
        for p in tmp.glob("*.png"):
            p.unlink()
        for p in todo:
            (tmp / p.name).write_bytes(p.read_bytes())
        subprocess.run([str(ESR), "-i", str(tmp), "-o", str(dst), "-n", model, "-s", str(scale), "-f", "png"], check=True,
                       cwd=ESR.parent, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return [cv2.imread(str(dst / f"{i:04d}.png")) for i in range(len(imgs))]


def encode(path, imgs, fps):
    path.unlink(missing_ok=True)
    h, w = imgs[0].shape[:2]
    vw = cv2.VideoWriter(str(path), cv2.CAP_AVFOUNDATION, cv2.VideoWriter_fourcc(*"avc1"), fps, (w, h))
    vw.set(cv2.VIDEOWRITER_PROP_QUALITY, 0.9)
    for f in imgs:
        vw.write(f)
    vw.release()


def smooth30(imgs):
    small = [cv2.resize(x, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA) for x in imgs]  # flow on half size: same motion, 4x faster
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    out = []
    for i in range(len(imgs) - 1):
        out.append(imgs[i])
        ga, gb = cv2.cvtColor(small[i], cv2.COLOR_BGR2GRAY), cv2.cvtColor(small[i + 1], cv2.COLOR_BGR2GRAY)
        fab = cv2.resize(dis.calc(ga, gb, None), imgs[i].shape[1::-1]) * 2
        fba = cv2.resize(dis.calc(gb, ga, None), imgs[i].shape[1::-1]) * 2
        h, w = imgs[i].shape[:2]
        gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
        for t in (1 / 3, 2 / 3):
            wa = cv2.remap(imgs[i], gx + t * fba[..., 0], gy + t * fba[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            wb = cv2.remap(imgs[i + 1], gx + (1 - t) * fab[..., 0], gy + (1 - t) * fab[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            out.append(cv2.addWeighted(wa, 1 - t, wb, t, 0))
    out.append(imgs[-1])
    return out


def stills(name, first, last, sizes):
    for tag, f in (("first", first), ("last", last)):
        for suffix, width in sizes:
            g = f if width is None else cv2.resize(f, (width, round(f.shape[0] * width / f.shape[1])), interpolation=cv2.INTER_AREA)
            cv2.imwrite(str(W / f"{name}-opening-{tag}{suffix}.webp"), g, [cv2.IMWRITE_WEBP_QUALITY, 86])


def main():
    which = sys.argv[2:] or ["red", "sov", "dpi"]
    if "red" in which:
        g = [x[3:-3, 6:-6] for x in frames(DL / "Gemini_Generated_Gif_ny15dmny15dmny15.gif")]
        up = [cv2.resize(x, (1920, 1080), interpolation=cv2.INTER_AREA) for x in upscale("red", g, "realesrgan-x4plus", 4)]
        encode(W / "red-raw.mp4", smooth30(up), 30)
        subprocess.run([str(ROOT / "_studio" / "mux"), str(W / "red-raw.mp4"), str(W / "red-raw.mp4"), str(W / "red-opening.mp4")], check=True)
        stills("red", up[0], up[-1], [("", 1600), ("-640", 640)])
        print("red done", flush=True)
    if "sov" in which:
        g = frames(DL / "Gemini_Generated_Gif_hzvs4hhzvs4hhzvs.gif")
        up = [cv2.resize(x, (1080, 1920), interpolation=cv2.INTER_AREA) for x in upscale("sov", g, "realesrgan-x4plus", 4)]
        encode(W / "sov-raw.mp4", smooth30(up), 30)
        subprocess.run([str(ROOT / "_studio" / "mux"), str(W / "sov-raw.mp4"), str(W / "sov-raw.mp4"), str(W / "sov-opening.mp4")], check=True)
        stills("sov", up[0], up[-1], [("", 900)])
        print("sov done", flush=True)
    if "dpi" in which:
        src = DL / "gemini_generated_video_d7b217e6.mp4"
        g = frames(src)
        up = [cv2.resize(x, (1080, 1920), interpolation=cv2.INTER_AREA) for x in upscale("dpi", g, "realesr-animevideov3", 2)]
        encode(W / "dpi-raw.mp4", up, 24)
        subprocess.run([str(ROOT / "_studio" / "mux"), str(W / "dpi-raw.mp4"), str(src), str(W / "dpi-opening.mp4")], check=True)
        print("dpi done", flush=True)


if __name__ == "__main__":
    main()
