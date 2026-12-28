# Brings BYKI's brand art, type and app screens from the app's repo into the website.
#
#   python tools/import_assets.py "path/to/the app repository"
#
# With no path it looks for a folder named "BYKI 2.0" beside this one.
#
# Everything it writes can be written again: run it after the app's art or screens change.
# Needs Pillow and fontTools (with brotli) for the font.
import os
import sys

from PIL import Image, ImageDraw, ImageFont

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(SITE), 'BYKI 2.0')
SRC = os.path.join(SITE, 'src', 'assets')
PUB = os.path.join(SITE, 'public')

SHOTS = os.path.join(APP, 'test', 'audit', 'shots')

# The app's own screens, as its picture tests draw them (786 x 1704, a 393 x 852 phone at 2x).
# Left out on purpose: any screen that names a workshop.
SCREENS = {
    'home': 'new_b4_home_checked',
    'checking': 'new_k2_checking',
    'results': 'new_k4_results_clear',
    'results-open': 'new_k5_results_parts_open',
    'results-fault': 'new_k13_results_fault',
    'code': 'new_k14_code_sheet',
    'live': 'new_l2_live',
    'reading': 'new_l4_reading_coolant',
    'drive': 'new_d2_drive_cruising',
    'service': 'new_s1_service',
    'history': 'new_h9_history_one_check',
    'readiness': 'new_tm2_ready',
    'freeze': 'new_fr2_page',
    'settings': 'new_t1_settings',
    # The same screens with the app in Bahasa Malaysia, for the Malay pages.
    # The app's test/audit/site_ms_test.dart draws the new_site_ms_* ones.
    'ms-home': 'new_site_ms_home',
    'ms-checking': 'new_site_ms_checking',
    'ms-results': 'new_site_ms_results',
    'ms-results-open': 'new_site_ms_results_open',
    'ms-results-fault': 'new_site_ms_results_fault',
    'ms-code': 'new_site_ms_code',
    'ms-live': 'new_site_ms_live',
    'ms-reading': 'new_site_ms_reading',
    'ms-drive': 'new_site_ms_drive',
    'ms-service': 'new_site_ms_service',
    'ms-history': 'new_fc_m_ms100_11_history',
    'ms-readiness': 'new_site_ms_readiness',
    'ms-freeze': 'new_site_ms_freeze',
    'ms-settings': 'new_fc_m_ms100_13_settings',
}


def save_webp(im, path, quality=90, lossless=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, 'WEBP', quality=quality, method=6, lossless=lossless)
    print(f'  {os.path.relpath(path, SITE)}  {im.size[0]}x{im.size[1]}  {os.path.getsize(path) // 1024} KB')


def screens():
    print('screens')
    for name, shot in SCREENS.items():
        im = Image.open(os.path.join(SHOTS, shot + '.png')).convert('RGB')
        save_webp(im, os.path.join(SRC, 'screens', name + '.webp'), quality=88)


def brand():
    print('brand')
    logo = Image.open(os.path.join(APP, 'assets', 'images', 'LOGO BYKI 1.png')).convert('RGBA')
    logo = logo.crop(logo.getbbox())
    w = 720
    small = logo.resize((w, round(logo.height * w / logo.width)), Image.LANCZOS)
    save_webp(small, os.path.join(SRC, 'brand', 'logo.webp'), lossless=True)
    # The same mark for a dark field: the black letters turned white, the green K kept.
    px = small.load()
    white = Image.new('RGBA', small.size)
    wp = white.load()
    for y in range(small.height):
        for x in range(small.width):
            r, g, b, a = px[x, y]
            green = g - (r + b) / 2
            if green > 40:
                wp[x, y] = (r, g, b, a)
            else:
                wp[x, y] = (243, 246, 250, a)
    save_webp(white, os.path.join(SRC, 'brand', 'logo-night.webp'), lossless=True)


def art():
    print('art')
    images = os.path.join(APP, 'assets', 'images')
    for name, rel in {
        'adapter': 'ui/art_adapter.webp',
        'stage': 'home/stage.webp',
        'road': 'drive/backdrop.webp',
        'car-front': 'ui/art_car_front.webp',
    }.items():
        im = Image.open(os.path.join(images, rel))
        im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
        save_webp(im, os.path.join(SRC, 'art', name + '.webp'), quality=92)


def font():
    print('font')
    from fontTools import subset
    src = os.path.join(APP, 'assets', 'fonts', 'Inter-Variable.ttf')
    out = os.path.join(PUB, 'fonts', 'Inter-Variable.woff2')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    unicodes = ('U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2013-2014,U+2018-201A,U+201C-201E,'
                'U+2022,U+2026,U+2032-2033,U+2039-203A,U+20AC,U+2122,U+2190-2193,U+2212,U+2260,U+2264-2265')
    subset.main([src, f'--unicodes={unicodes}', '--layout-features=*', '--flavor=woff2', f'--output-file={out}'])
    print(f'  {os.path.relpath(out, SITE)}  {os.path.getsize(out) // 1024} KB')


def inter(size, weight):
    f = ImageFont.truetype(os.path.join(APP, 'assets', 'fonts', 'Inter-Variable.ttf'), size)
    axes = f.get_variation_axes()
    f.set_variation_by_axes([32 if a['name'] in (b'Optical Size', 'Optical Size') else weight for a in axes])
    return f


def share_picture():
    """The picture a link to the site shows when it is shared: the field, the mark, the line."""
    print('share picture')
    w, h = 1200, 630
    im = Image.new('RGB', (w, h))
    top, mid, low = (234, 239, 251), (227, 234, 250), (217, 227, 246)
    px = im.load()
    for y in range(h):
        t = y / (h - 1)
        a, b, k = (top, mid, t / 0.45) if t < 0.45 else (mid, low, (t - 0.45) / 0.55)
        c = tuple(round(a[i] + (b[i] - a[i]) * k) for i in range(3))
        for x in range(w):
            px[x, y] = c
    # The chevron stack, rising at the right.
    cw = 220
    rise, thick, pitch = 0.552 * cw, 0.368 * cw, 0.511 * cw
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    x0, y0 = 900, 118
    for i in range(4):
        y = y0 + i * pitch
        alpha = round(255 * max(0.0, 0.62 - i * 0.17))
        d.polygon([(x0 + cw / 2, y), (x0 + cw, y + rise), (x0 + cw, y + rise + thick), (x0 + cw / 2, y + thick),
                   (x0, y + rise + thick), (x0, y + rise)], fill=(40, 181, 95, alpha))
    im = Image.alpha_composite(im.convert('RGBA'), layer)
    logo = Image.open(os.path.join(SRC, 'brand', 'logo.webp')).convert('RGBA')
    lw = 250
    logo = logo.resize((lw, round(logo.height * lw / logo.width)), Image.LANCZOS)
    im.alpha_composite(logo, (88, 96))
    d = ImageDraw.Draw(im)
    d.text((86, 300), 'Mechanic,', font=inter(76, 300), fill=(107, 116, 134))
    d.text((86, 388), 'in your pocket', font=inter(76, 700), fill=(16, 19, 24))
    im.convert('RGB').save(os.path.join(PUB, 'share.jpg'), quality=90)
    print('  public/share.jpg')


def icons():
    """The site's small icons: BYKI's chevron on ink."""
    print('icons')
    for size, name in ((180, 'apple-touch-icon.png'), (192, 'icon-192.png'), (512, 'icon-512.png')):
        s = size * 4
        im = Image.new('RGBA', (s, s), (16, 19, 24, 255))
        d = ImageDraw.Draw(im)
        cw = 0.5 * s
        rise, thick = 0.552 * cw, 0.368 * cw
        x0, y0 = (s - cw) / 2, (s - rise - thick) / 2
        d.polygon([(x0 + cw / 2, y0), (x0 + cw, y0 + rise), (x0 + cw, y0 + rise + thick), (x0 + cw / 2, y0 + thick),
                   (x0, y0 + rise + thick), (x0, y0 + rise)], fill=(40, 181, 95, 255))
        im.resize((size, size), Image.LANCZOS).convert('RGB').save(os.path.join(PUB, name))
        print(f'  public/{name}')


if __name__ == '__main__':
    screens()
    brand()
    art()
    font()
    share_picture()
    icons()
