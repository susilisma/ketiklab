"""The KL mark as the app's icons: favicon.svg, icon-192.png, icon-512.png, maskable-512.png and apple-touch-icon.png.

Run from the repository root: python tools/app-icons.py. The letters are polygons, so every size is the same drawing and
no font is needed. "any" icons are a rounded square on nothing; the maskable one and Apple's are opaque to their edges,
because the system cuts them to its own shape, and keep the letters inside the maskable safe zone (a circle of 40%)."""
from PIL import Image, ImageDraw

PURPLE = "#7165eb"
K = [(22, 30), (31, 30), (31, 46), (43, 30), (53.5, 30), (39.5, 48), (54.5, 70), (44, 70), (33.5, 54.6), (31, 57.8), (31, 70), (22, 70)]
L = [(59, 30), (68, 30), (68, 62), (79, 62), (79, 70), (59, 70)]
CX, CY = 50.5, 50


def letters(scale):
    """K and L in a 100 x 100 box, scaled about its center."""
    return [[(50 + (x - CX) * scale, 50 + (y - CY) * scale) for x, y in shape] for shape in (K, L)]


def png(path, size, scale, opaque):
    big = size * 4
    im = Image.new("RGBA", (big, big), PURPLE if opaque else (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if not opaque:
        d.rounded_rectangle((0, 0, big - 1, big - 1), big * 22 // 100, fill=PURPLE)
    for shape in letters(scale):
        d.polygon([(x * big / 100, y * big / 100) for x, y in shape], fill="white")
    im = im.resize((size, size), Image.LANCZOS)
    (im.convert("RGB") if opaque else im).save(path, optimize=True)


def svg(path, scale):
    paths = "".join('<path d="M' + "L".join(f"{x * 32 / 100:.2f} {y * 32 / 100:.2f}" for x, y in shape) + 'Z" fill="#fff"/>' for shape in letters(scale))
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(f'<svg width="32" height="32" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg"><rect width="32" height="32" rx="7" fill="{PURPLE}"/>{paths}</svg>\n')


if __name__ == "__main__":
    svg("public/favicon.svg", 1.3)
    png("public/icon-192.png", 192, 1.12, False)
    png("public/icon-512.png", 512, 1.12, False)
    png("public/maskable-512.png", 512, 1.0, True)
    png("public/apple-touch-icon.png", 180, 1.12, True)
    print("favicon.svg, icon-192, icon-512, maskable-512, apple-touch-icon written")
