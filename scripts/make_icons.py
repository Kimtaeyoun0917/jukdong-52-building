#!/usr/bin/env python3
"""죽동 52 건물관리 PWA 아이콘 생성.

아이콘: 짙은 고벽돌 4층 상가주택(비대칭 박공지붕 + 계단실 돌출부 + 따뜻한 창불빛 + '52' 도로명주소판).
- icons/icon-192.png, icons/icon-512.png            : purpose any
- icons/icon-maskable-192.png, -512.png             : purpose maskable (안전 영역 안쪽에 배치)

실행: python3 scripts/make_icons.py   (저장소 루트 기준)
"""
import os
from PIL import Image, ImageDraw, ImageFilter

BG_TOP = (30, 43, 58)      # #1e2b3a
BG_BOTTOM = (10, 14, 20)   # #0a0e14
BRICK_D = (44, 44, 49)     # #2c2c31
BRICK_M = (60, 57, 58)     # #3c393a
BRICK_L = (86, 76, 70)     # #564c46
TRIM = (214, 205, 188)     # #d6cdbc
GLASS_OFF = (26, 36, 50)
WARM = (255, 196, 104)     # #ffc468
WARM_D = (255, 150, 52)
ROOF = (24, 27, 32)
ROAD = (70, 74, 80)

SS = 4  # supersampling


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def gradient(size, top, bottom):
    w, h = size
    strip = Image.new("RGB", (1, h))
    px = strip.load()
    for y in range(h):
        px[0, y] = lerp(top, bottom, y / max(1, h - 1))
    return strip.resize((w, h), Image.BILINEAR).convert("RGBA")


def draw_icon(size, scale=1.0):
    s = size * SS
    img = gradient((s, s), BG_TOP, BG_BOTTOM)
    d = ImageDraw.Draw(img, "RGBA")

    k = scale  # 1.0 for any, 0.78 for maskable
    cx = s / 2

    def X(v):
        return cx + (v - 0.5) * s * k

    def Y(v):
        return s / 2 + (v - 0.5) * s * k

    def R(x0, y0, x1, y1, **kw):
        d.rectangle([X(x0), Y(y0), X(x1), Y(y1)], **kw)

    def P(pts, **kw):
        d.polygon([(X(x), Y(y)) for x, y in pts], **kw)

    # 바닥 그림자
    P([(0.13, 0.885), (0.88, 0.885), (0.80, 0.925), (0.20, 0.925)], fill=(0, 0, 0, 110))
    # 도로
    R(0.10, 0.86, 0.90, 0.90, fill=ROAD + (255,))
    R(0.10, 0.855, 0.90, 0.868, fill=TRIM + (255,))

    # ---- 본체 (4층) ----
    # 왼쪽 낮은 윙 + 오른쪽 높은 몸체 (비대칭 지붕 실루엣)
    body = [(0.20, 0.86), (0.20, 0.52), (0.36, 0.45), (0.36, 0.40),
            (0.42, 0.40), (0.42, 0.335), (0.70, 0.30), (0.82, 0.35),
            (0.82, 0.86)]
    P(body, fill=BRICK_D + (255,))
    # 밝은 벽돌 결
    for i, yy in enumerate([0.38, 0.43, 0.48, 0.53, 0.58, 0.63, 0.68, 0.73, 0.78, 0.83]):
        for j in range(7):
            xx = 0.215 + j * 0.088 + (0.044 if i % 2 else 0)
            if xx + 0.06 > (0.81 if yy < 0.52 else 0.81):
                continue
            if yy < 0.52 and xx < 0.35 and yy < 0.46:
                pass
            col = BRICK_L if (i + j) % 3 == 0 else BRICK_M
            d.rectangle([X(xx), Y(yy - 0.012), X(xx + 0.05), Y(yy + 0.008)], fill=col + (170,))
    # 계단실 돌출 박스 (가운데 왼쪽, 살짝 밝은 세로 테두리)
    R(0.38, 0.415, 0.535, 0.86, fill=BRICK_D + (255,))
    R(0.38, 0.415, 0.41, 0.86, fill=(34, 34, 38, 255))
    R(0.515, 0.415, 0.545, 0.86, fill=TRIM + (235,))
    R(0.38, 0.405, 0.55, 0.43, fill=TRIM + (200,))

    # 지붕 (비대칭 박공 느낌의 어두운 지붕 + 처마선)
    roof = [(0.175, 0.525), (0.35, 0.445), (0.355, 0.385), (0.42, 0.385),
            (0.445, 0.305), (0.635, 0.265), (0.845, 0.335), (0.845, 0.362),
            (0.70, 0.322), (0.47, 0.352), (0.44, 0.42), (0.36, 0.47), (0.215, 0.54)]
    P(roof, fill=ROOF + (255,))
    d.line([(X(0.175), Y(0.525)), (X(0.35), Y(0.445))], fill=TRIM + (160,), width=max(1, int(0.008 * s * k)))

    # ---- 1층: 필로티(어두운 입구) + 상가(따뜻한 유리) ----
    R(0.215, 0.66, 0.385, 0.86, fill=(14, 16, 20, 255))            # 필로티 주차장
    P([(0.235, 0.855), (0.285, 0.80), (0.345, 0.80), (0.37, 0.855)], fill=(8, 9, 12, 255))  # 주차된 차
    # 상가 (THE LX) 유리
    R(0.415, 0.665, 0.80, 0.86, fill=WARM_D + (120,))
    glow = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    ImageDraw.Draw(glow).rectangle(
        [X(0.42), Y(0.655), X(0.80), Y(0.86)], fill=WARM + (120,)
    )
    img = Image.alpha_composite(img, glow.filter(ImageFilter.GaussianBlur(0.03 * s * k)))
    d = ImageDraw.Draw(img, "RGBA")
    for gx in [0.42, 0.515, 0.61, 0.705]:                          # 폴딩도어 세로 프레임
        R(gx - 0.008, 0.665, gx + 0.008, 0.86, fill=(18, 20, 24, 255))
    R(0.405, 0.865, 0.805, 0.88, fill=(18, 20, 24, 255))
    R(0.405, 0.655, 0.805, 0.675, fill=(18, 20, 24, 255))
    # 갓길 간판 띠
    R(0.395, 0.605, 0.825, 0.66, fill=(16, 18, 22, 255))
    R(0.43, 0.622, 0.52, 0.645, fill=(245, 245, 245, 255))         # THE
    R(0.53, 0.618, 0.60, 0.648, fill=(190, 170, 240, 255))         # LX

    # ---- 창문 (따뜻한 불빛 + 검은 난간) ----
    def window(x0, y0, x1, y1, lit=True, bars=0):
        R(x0 - 0.012, y0 - 0.012, x1 + 0.012, y1 + 0.012, fill=(16, 18, 22, 255))
        if lit:
            R(x0, y0, x1, y1, fill=WARM + (255,))
            R(x0 + (x1 - x0) * 0.5 - 0.004, y0, x0 + (x1 - x0) * 0.5 + 0.004, y1, fill=(24, 26, 30, 255))
            R(x0, y0 + (y1 - y0) * 0.5 - 0.003, x1, y0 + (y1 - y0) * 0.5 + 0.003, fill=(24, 26, 30, 255))
        else:
            R(x0, y0, x1, y1, fill=GLASS_OFF + (255,))
        if bars:
            R(x0 - 0.02, y1 - 0.012, x1 + 0.02, y1 + 0.006, fill=(12, 13, 16, 255))
            for b in range(bars):
                bx = x0 + (b + 0.5) * (x1 - x0) / bars
                R(bx - 0.003, y1 - 0.05, bx + 0.003, y1, fill=(12, 13, 16, 255))

    # 계단실 작은 창
    window(0.405, 0.50, 0.475, 0.525, lit=True)
    window(0.405, 0.60, 0.475, 0.63, lit=True)
    window(0.47, 0.445, 0.505, 0.475, lit=False)
    window(0.46, 0.545, 0.50, 0.585, lit=True)
    # 우측 큰 창 (3F, 2F)
    window(0.615, 0.36, 0.775, 0.455, lit=True, bars=5)
    window(0.615, 0.49, 0.775, 0.585, lit=True, bars=5)
    # 4층 가로 창
    window(0.635, 0.305, 0.765, 0.335, lit=True, bars=4)

    # ---- 52 도로명주소판 ----
    d.rounded_rectangle([X(0.30), Y(0.75), X(0.375), Y(0.795)], radius=0.012 * s * k, fill=(245, 246, 248, 255))
    d.rounded_rectangle([X(0.30), Y(0.75), X(0.375), Y(0.765)], radius=0.008 * s * k, fill=(32, 92, 190, 255))
    try:
        from PIL import ImageFont
        fsize = max(8, int(0.032 * s * k))
        font = None
        for fp in [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        ]:
            if os.path.exists(fp):
                font = ImageFont.truetype(fp, fsize)
                break
        if font is not None:
            d.text((X(0.3375), Y(0.774)), "52", font=font, fill=(20, 24, 30, 255), anchor="mm")
    except Exception:
        pass

    return img.resize((size, size), Image.LANCZOS).convert("RGB")


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, "icons")
    os.makedirs(out, exist_ok=True)
    specs = [
        ("icon-192.png", 192, 1.0),
        ("icon-512.png", 512, 1.0),
        ("icon-maskable-192.png", 192, 0.76),
        ("icon-maskable-512.png", 512, 0.76),
    ]
    for name, size, scale in specs:
        im = draw_icon(size, scale)
        im.save(os.path.join(out, name), "PNG", optimize=True)
        print("wrote", name, im.size)


if __name__ == "__main__":
    main()
