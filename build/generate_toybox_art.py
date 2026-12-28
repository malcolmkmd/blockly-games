#!/usr/bin/env python3
"""Generate the Bright Toybox game banners for the Games page.

Writes appengine/games/art/<app>.svg: one 420x170 storybook banner per game
card (games.html). Every banner is a category scene (sky, ground, clouds)
plus a toy prop for the game, drawn with flat fills and soft "lip" shading.
Three flagship banners follow the Direction 1 mockup closely: the floating
maze island (Maze Worlds), the farm field with the rover (Farm Bot) and the
music pad deck (Beat Lab).

All art is original, local and offline (no fonts, no external URLs).
Run: python3 build/generate_toybox_art.py
"""

import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'appengine', 'games', 'art')
W, H = 420, 170

# Bright Toybox palette (appengine/common/thinka-themes.css).
CORAL, CORAL_HI, CORAL_LIP = '#FF6F5C', '#FF8F78', '#D24A3B'
TEAL, TEAL_HI, TEAL_LIP = '#1DB7A6', '#3FD3C0', '#138A7E'
SUN, SUN_HI, SUN_LIP = '#FFC83D', '#FFDA6E', '#E2A21A'
BERRY, BERRY_HI, BERRY_LIP = '#C5467E', '#DC659A', '#97305E'
PLUM, PLUM_LIP = '#4B2C60', '#2E1940'
CREAM, CARD = '#FFF5E2', '#FFFDF8'
SCREEN, FACE = '#1D4A53', '#8AF3E3'
STEM = '#5B3A70'


def svg(body, defs=''):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" '
            'preserveAspectRatio="xMidYMid slice" aria-hidden="true">\n'
            '<defs>%s</defs>\n%s\n</svg>\n') % (W, H, W, H, defs, body)


def grad(gid, top, bottom):
    return ('<linearGradient id="%s" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>') % (gid, top, bottom)


def cloud(x, y, s=1.0, op=0.9):
    return ('<path transform="translate(%g,%g) scale(%g)" fill="#FFFFFF" opacity="%g" '
            'd="M0 14 a11 11 0 0 1 20-6 a9 9 0 0 1 15 6 a7 7 0 0 1 1 14 h-35 a7 7 0 0 1 -1-14z"/>') % (x, y, s, op)


def sparkle(x, y, s=1.0, fill='#FFFFFF'):
    return ('<path transform="translate(%g,%g) scale(%g)" fill="%s" '
            'd="M0 -8 L2.2 -2.2 8 0 2.2 2.2 0 8 -2.2 2.2 -8 0 -2.2 -2.2z"/>') % (x, y, s, fill)


def sun(x, y, r=17):
    return ('<circle cx="%g" cy="%g" r="%g" fill="#FFF3B8" opacity=".9"/>'
            '<circle cx="%g" cy="%g" r="%g" fill="#FFD95A"/>') % (x, y, r + 7, x, y, r)


def star(cx, cy, r, fill=SUN, stroke=SUN_LIP):
    import math
    pts = []
    for i in range(10):
        rad = r if i % 2 == 0 else r * 0.46
        a = math.pi / 5 * i - math.pi / 2
        pts.append('%.1f %.1f' % (cx + rad * math.cos(a), cy + rad * math.sin(a)))
    return '<path d="M%sZ" fill="%s" stroke="%s" stroke-width="1.6" stroke-linejoin="round"/>' % ('L'.join(pts), fill, stroke)


def bot(x, y, s=1.0, arm_up=True):
    """The toy Thinka Bot, flat colours, 120x140 box, origin top-left."""
    arm_l = 'M36 90 Q22 84 17 67' if arm_up else 'M36 92 Q22 98 19 110'
    hx, hy = (16, 62) if arm_up else (19, 113)
    return (
        '<g transform="translate(%g,%g) scale(%g)">' % (x, y, s) +
        '<ellipse cx="60" cy="133" rx="32" ry="6" fill="#6B3A12" opacity=".18"/>'
        '<rect x="33" y="113" width="23" height="20" rx="9" fill="%s"/>' % BERRY +
        '<rect x="64" y="113" width="23" height="20" rx="9" fill="%s"/>' % BERRY +
        '<path d="%s" stroke="%s" stroke-width="10" stroke-linecap="round" fill="none"/>' % (arm_l, CORAL_LIP) +
        '<circle cx="%d" cy="%d" r="8.5" fill="%s"/>' % (hx, hy, SUN) +
        '<path d="M84 92 Q98 98 101 110" stroke="%s" stroke-width="10" stroke-linecap="round" fill="none"/>' % CORAL_LIP +
        '<circle cx="101" cy="113" r="8.5" fill="%s"/>' % SUN +
        '<rect x="30" y="74" width="60" height="50" rx="21" fill="%s"/>' % CORAL_LIP +
        '<rect x="30" y="72" width="60" height="48" rx="21" fill="%s"/>' % CORAL +
        '<rect x="36" y="77" width="22" height="7" rx="3.5" fill="#FFFFFF" opacity=".35"/>'
        '<rect x="43" y="88" width="34" height="22" rx="10" fill="%s"/>' % CREAM +
        '<circle cx="53" cy="99" r="4.5" fill="%s"/><circle cx="67" cy="99" r="4.5" fill="%s"/>' % (TEAL, SUN) +
        '<rect x="49" y="68" width="22" height="9" rx="4" fill="#C9473A"/>'
        '<path d="M60 22 V9" stroke="%s" stroke-width="4.5" stroke-linecap="round"/>' % STEM +
        '<circle cx="60" cy="8" r="7.5" fill="%s"/><circle cx="57.5" cy="5.5" r="2.4" fill="#FFFFFF" opacity=".9"/>' % SUN +
        '<rect x="9" y="36" width="14" height="26" rx="7" fill="%s"/><rect x="97" y="36" width="14" height="26" rx="7" fill="%s"/>' % (TEAL, TEAL) +
        '<rect x="17" y="17" width="86" height="58" rx="27" fill="#FFF6E6" stroke="#E8C79C" stroke-width="1.5"/>'
        '<rect x="27" y="26" width="66" height="40" rx="18" fill="%s"/>' % SCREEN +
        '<ellipse cx="49" cy="45" rx="7.5" ry="9.5" fill="%s"/><ellipse cx="72" cy="45" rx="7.5" ry="9.5" fill="%s"/>' % (FACE, FACE) +
        '<ellipse cx="51.5" cy="46" rx="3.6" ry="4.8" fill="#0E3138"/><ellipse cx="74.5" cy="46" rx="3.6" ry="4.8" fill="#0E3138"/>'
        '<circle cx="53" cy="43.5" r="1.7" fill="#FFFFFF"/><circle cx="76" cy="43.5" r="1.7" fill="#FFFFFF"/>'
        '<path d="M53 57 Q61 63 69 57" stroke="%s" stroke-width="3.4" fill="none" stroke-linecap="round"/>' % FACE +
        '<ellipse cx="22" cy="57" rx="4" ry="3" fill="#FF8D7B" opacity=".8"/><ellipse cx="98" cy="57" rx="4" ry="3" fill="#FF8D7B" opacity=".8"/>'
        '<path d="M30 26 Q40 19 56 19" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" fill="none" opacity=".9"/>'
        '</g>')


def block(x, y, w, h, top, lip, rx=9, shine=True):
    """A raised toy block: lip underneath, face on top, a little shine."""
    out = '<rect x="%g" y="%g" width="%g" height="%g" rx="%g" fill="%s"/>' % (x, y + 4, w, h, rx, lip)
    out += '<rect x="%g" y="%g" width="%g" height="%g" rx="%g" fill="%s"/>' % (x, y, w, h, rx, top)
    if shine:
        out += '<rect x="%g" y="%g" width="%g" height="4" rx="2" fill="#FFFFFF" opacity=".4"/>' % (x + 5, y + 4, max(6, w * 0.35))
    return out


# ---------------------------------------------------------------- scenes

def scene_clicks(gid):
    """Clicks & Keys: a peachy playroom with a toy shelf along the bottom."""
    defs = grad(gid + 'sky', '#FFB79E', '#FFEBD8')
    body = '<rect width="%d" height="%d" fill="url(#%ssky)"/>' % (W, H, gid)
    body += sun(352, 38, 15) + cloud(40, 24, 1.1) + cloud(248, 16, 0.8, 0.75)
    body += '<g opacity=".55">' + ''.join(
        '<circle cx="%d" cy="%d" r="%g" fill="%s"/>' % (cx, cy, r, c) for cx, cy, r, c in [
            (90, 70, 3, '#FFFFFF'), (300, 82, 2.6, SUN), (380, 110, 3, '#FFFFFF'), (30, 110, 2.6, TEAL_HI)]) + '</g>'
    body += '<rect x="0" y="140" width="%d" height="30" fill="#E59A63"/>' % W
    body += '<rect x="0" y="136" width="%d" height="10" fill="#F6B97C"/>' % W
    body += '<path d="M0 141 H%d" stroke="#FFD3A6" stroke-width="2" opacity=".8"/>' % W
    return defs, body


def scene_logic(gid, island=True):
    """Logic & Puzzles: mint sky, a small floating island to stand on."""
    defs = grad(gid + 'sky', '#7ED8CC', '#DDF8EF')
    defs += grad(gid + 'top', '#9BE07A', '#6FC75A') + grad(gid + 'side', '#4FA346', '#3B8538')
    body = '<rect width="%d" height="%d" fill="url(#%ssky)"/>' % (W, H, gid)
    body += sun(360, 34, 14) + cloud(36, 30, 1.0) + cloud(268, 14, 0.75, 0.8) + sparkle(110, 34, 0.9)
    if island:
        body += '<path d="M120 144 Q210 176 300 144 L286 158 Q210 182 134 158z" fill="#D9925A"/>'
        body += '<rect x="112" y="122" width="196" height="30" rx="15" fill="url(#%sside)"/>' % gid
        body += '<rect x="112" y="112" width="196" height="30" rx="15" fill="url(#%stop)"/>' % gid
        body += '<path d="M128 117 H230" stroke="#C3F0A0" stroke-width="4" stroke-linecap="round" opacity=".8"/>'
        body += '<circle cx="124" cy="132" r="2.6" fill="#FF8D7B"/><circle cx="298" cy="130" r="2.6" fill="%s"/>' % SUN
    return defs, body


def scene_bots(gid, field=False):
    """Bots & Loops: a sunny day, rolling hills."""
    defs = grad(gid + 'sky', '#FFCD5C', '#FFF0C4') + grad(gid + 'hill', '#A6DE7E', '#7CC463')
    body = '<rect width="%d" height="%d" fill="url(#%ssky)"/>' % (W, H, gid)
    body += ('<g transform="translate(356,36)"><g stroke="#FFF4C2" stroke-width="4" stroke-linecap="round" opacity=".9">'
             '<path d="M0 -28 V-22"/><path d="M0 22 V28"/><path d="M-28 0 H-22"/><path d="M22 0 H28"/>'
             '<path d="M-20 -20 l4 4"/><path d="M16 16 l4 4"/><path d="M20 -20 l-4 4"/><path d="M-16 16 l-4 4"/></g>'
             '<circle r="16" fill="#FFF6D6"/><circle r="12" fill="#FFE38A"/></g>')
    body += cloud(40, 22, 1.0) + cloud(220, 12, 0.7, 0.8)
    body += '<path d="M-10 118 Q90 86 200 108 Q300 88 430 110 V170 H-10z" fill="#C3E89E"/>'
    body += '<path d="M-10 132 Q140 110 430 128 V170 H-10z" fill="url(#%shill)"/>' % gid
    return defs, body


def scene_create(gid):
    """Create & Code: a berry stage with a warm spotlight and notes."""
    defs = grad(gid + 'bg', '#D85A93', '#7B2D7A')
    defs += ('<radialGradient id="%sspot" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#FFE7A6" stop-opacity=".55"/>'
             '<stop offset="1" stop-color="#FFE7A6" stop-opacity="0"/></radialGradient>') % gid
    body = '<rect width="%d" height="%d" fill="url(#%sbg)"/>' % (W, H, gid)
    body += '<path d="M170 0 H250 L330 170 H90z" fill="url(#%sspot)"/>' % gid
    body += ('<g fill="none" stroke="#FFD0E2" stroke-width="3" stroke-linecap="round" opacity=".55">'
             '<path d="M44 70 q8 -10 0 -20"/><path d="M34 76 q14 -16 0 -32"/>'
             '<path d="M376 70 q-8 -10 0 -20"/><path d="M386 76 q-14 -16 0 -32"/></g>')
    body += note(70, 40, SUN) + note(340, 30, TEAL_HI, single=True) + sparkle(300, 92, 0.8)
    body += '<rect x="0" y="146" width="%d" height="24" fill="#3B1A4C"/>' % W
    body += '<rect x="0" y="142" width="%d" height="8" fill="#5A2C6E"/>' % W
    return defs, body


def note(x, y, colour, single=False):
    if single:
        return ('<g transform="translate(%g,%g)"><path d="M6 22 V2 q10 4 8 14" fill="none" stroke="%s" stroke-width="4" stroke-linecap="round"/>'
                '<ellipse cx="1" cy="23" rx="6" ry="4.6" fill="%s" transform="rotate(-20 1 23)"/></g>') % (x, y, colour, colour)
    return ('<g transform="translate(%g,%g)"><path d="M4 25 V5 l18 -5 V20" fill="none" stroke="%s" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
            '<ellipse cx="0" cy="26" rx="6" ry="4.6" fill="%s" transform="rotate(-20 0 26)"/>'
            '<ellipse cx="18" cy="21" rx="6" ry="4.6" fill="%s" transform="rotate(-20 18 21)"/></g>') % (x, y, colour, colour, colour)


SCENES = {'clicks': scene_clicks, 'logic': scene_logic, 'bots': scene_bots, 'create': scene_create}

# ---------------------------------------------------------------- props
# Each prop is drawn around the banner centre (x 210), standing on y ~140.


def prop_arcade():
    out = '<ellipse cx="210" cy="141" rx="46" ry="6" fill="#7A3A12" opacity=".2"/>'
    out += '<rect x="172" y="26" width="76" height="114" rx="16" fill="%s"/>' % CORAL_LIP
    out += '<rect x="172" y="22" width="76" height="112" rx="16" fill="%s"/>' % CORAL
    out += '<rect x="180" y="27" width="34" height="6" rx="3" fill="#FFFFFF" opacity=".4"/>'
    out += '<rect x="182" y="38" width="56" height="44" rx="10" fill="%s"/>' % SCREEN
    out += '<circle cx="200" cy="60" r="11" fill="none" stroke="%s" stroke-width="3"/><circle cx="200" cy="60" r="4" fill="%s"/>' % (TEAL_HI, TEAL_HI)
    out += star(224, 52, 8)
    out += '<circle cx="226" cy="72" r="2.5" fill="#FF8D7B"/><circle cx="214" cy="74" r="2" fill="%s"/>' % SUN
    out += '<rect x="178" y="90" width="64" height="24" rx="9" fill="%s"/>' % CREAM
    out += '<path d="M196 102 V92" stroke="%s" stroke-width="4" stroke-linecap="round"/><circle cx="196" cy="90" r="5.5" fill="%s"/>' % (STEM, SUN)
    out += '<circle cx="216" cy="103" r="5" fill="%s"/><circle cx="230" cy="99" r="5" fill="%s"/>' % (TEAL, BERRY)
    out += sparkle(140, 70, 1.1) + sparkle(282, 96, 0.8, SUN)
    return out


def prop_keys():
    out = '<ellipse cx="210" cy="142" rx="82" ry="6" fill="#7A3A12" opacity=".2"/>'
    out += '<rect x="128" y="96" width="164" height="46" rx="14" fill="#E7C893"/>'
    out += '<rect x="128" y="92" width="164" height="44" rx="14" fill="%s"/>' % CREAM
    cols = [TEAL, SUN, BERRY, TEAL, CORAL, SUN]
    letters = 'ABCDEF'
    for i in range(6):
        out += block(136 + i * 25, 99, 21, 15, cols[i], {TEAL: TEAL_LIP, SUN: SUN_LIP, BERRY: BERRY_LIP, CORAL: CORAL_LIP}[cols[i]], rx=5, shine=False)
        out += ('<text x="%g" y="%g" font-family="Arial Rounded MT Bold, Nunito, Arial, sans-serif" font-size="11" '
                'font-weight="700" fill="#FFFFFF" text-anchor="middle">%s</text>') % (146.5 + i * 25, 111, letters[i])
    out += block(150, 119, 120, 10, '#F3E2BF', '#E2C792', rx=5, shine=False)
    # Falling meteor with a sunny tail, and a letter riding it.
    out += '<path d="M276 18 Q252 40 236 58" stroke="%s" stroke-width="12" stroke-linecap="round" opacity=".55"/>' % SUN_HI
    out += '<path d="M268 22 Q252 40 240 54" stroke="#FFF3B8" stroke-width="5" stroke-linecap="round"/>'
    out += '<circle cx="232" cy="62" r="15" fill="%s"/><circle cx="228" cy="58" r="5" fill="%s" opacity=".7"/>' % (CORAL, CORAL_HI)
    out += ('<text x="233" y="67" font-family="Arial Rounded MT Bold, Nunito, Arial, sans-serif" font-size="14" '
            'font-weight="700" fill="#FFFFFF" text-anchor="middle">K</text>')
    out += sparkle(170, 50, 0.9) + sparkle(312, 70, 0.7, SUN)
    return out


def prop_puzzle():
    def piece(x, y, top, lip, knob_right=True):
        k = '<circle cx="%g" cy="%g" r="10" fill="%s"/>'
        out = '<g>'
        out += '<rect x="%g" y="%g" width="54" height="54" rx="10" fill="%s"/>' % (x, y + 5, lip)
        out += (k % (x + 54 + 6, y + 32, lip)) if knob_right else (k % (x + 27, y - 4 + 5, lip))
        out += '<rect x="%g" y="%g" width="54" height="54" rx="10" fill="%s"/>' % (x, y, top)
        out += (k % (x + 54 + 6, y + 27, top)) if knob_right else (k % (x + 27, y - 4, top))
        out += '<rect x="%g" y="%g" width="20" height="5" rx="2.5" fill="#FFFFFF" opacity=".4"/>' % (x + 7, y + 6)
        return out + '</g>'
    out = '<ellipse cx="210" cy="142" rx="70" ry="6" fill="#7A3A12" opacity=".2"/>'
    out += piece(146, 80, TEAL, TEAL_LIP)
    out += '<g transform="rotate(-10 250 80)">' + piece(222, 52, SUN, SUN_LIP, knob_right=False) + '</g>'
    out += '<path d="M232 122 q10 6 20 0" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>'
    out += sparkle(300, 58, 1.0) + sparkle(130, 60, 0.8, SUN)
    return out


def prop_reboot():
    out = '<ellipse cx="210" cy="142" rx="60" ry="6" fill="#7A3A12" opacity=".2"/>'
    out += '<rect x="196" y="112" width="28" height="18" rx="4" fill="#E2C792"/>'
    out += '<rect x="170" y="128" width="80" height="12" rx="6" fill="#E2C792"/><rect x="170" y="126" width="80" height="10" rx="5" fill="#F3E2BF"/>'
    out += '<rect x="158" y="30" width="104" height="86" rx="18" fill="#E2C792"/>'
    out += '<rect x="158" y="26" width="104" height="86" rx="18" fill="%s"/>' % CREAM
    out += '<rect x="170" y="38" width="80" height="58" rx="12" fill="%s"/>' % PLUM
    out += '<path d="M210 52 V64" stroke="%s" stroke-width="5" stroke-linecap="round"/>' % TEAL_HI
    out += '<path d="M198 58 a15 15 0 1 0 24 0" fill="none" stroke="%s" stroke-width="5" stroke-linecap="round"/>' % TEAL_HI
    out += '<rect x="176" y="86" width="24" height="4" rx="2" fill="%s" opacity=".7"/>' % SUN
    out += '<circle cx="246" cy="104" r="3.5" fill="%s"/>' % TEAL
    out += sparkle(280, 40, 1.1, SUN) + sparkle(140, 60, 0.9) + sparkle(292, 74, 0.6)
    return out


def prop_race():
    out = '<ellipse cx="210" cy="140" rx="70" ry="6" fill="#7A3A12" opacity=".22"/>'
    out += '<g stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity=".8"><path d="M110 92 H140"/><path d="M100 108 H136"/><path d="M116 124 H140"/></g>'
    out += '<path d="M150 124 Q150 96 178 94 L204 76 Q212 70 226 70 H246 Q262 70 270 92 L284 96 Q292 98 292 110 V124z" fill="%s"/>' % CORAL_LIP
    out += '<path d="M150 120 Q150 92 178 90 L204 72 Q212 66 226 66 H246 Q262 66 270 88 L284 92 Q292 94 292 106 V120z" fill="%s"/>' % CORAL
    out += '<path d="M210 76 Q216 72 226 72 H240 V88 H200z" fill="%s"/><path d="M246 72 Q258 72 264 88 H246z" fill="%s"/>' % (TEAL_HI, TEAL_HI)
    out += '<rect x="160" y="96" width="40" height="5" rx="2.5" fill="#FFFFFF" opacity=".45"/>'
    out += '<circle cx="228" cy="104" r="9" fill="%s"/>' % CREAM
    out += '<text x="228" y="108.5" font-family="Arial Rounded MT Bold, Nunito, Arial, sans-serif" font-size="12" font-weight="700" fill="%s" text-anchor="middle">1</text>' % CORAL_LIP
    for cx in (176, 266):
        out += '<circle cx="%d" cy="124" r="15" fill="%s"/><circle cx="%d" cy="124" r="6" fill="%s"/>' % (cx, PLUM, cx, SUN)
    # Checkered flag.
    out += '<path d="M318 140 V44" stroke="%s" stroke-width="4" stroke-linecap="round"/>' % STEM
    for r in range(3):
        for c in range(4):
            out += '<rect x="%d" y="%d" width="9" height="9" fill="%s"/>' % (320 + c * 9, 46 + r * 9, PLUM if (r + c) % 2 else '#FFFFFF')
    return out


def prop_maze_island(gid):
    """Maze Worlds: the mockup's floating island with a path, hedges, flag and bot."""
    defs = grad(gid + 'sky', '#7ED8CC', '#DDF8EF') + grad(gid + 'top', '#9BE07A', '#6FC75A') + grad(gid + 'side', '#4FA346', '#3B8538')
    body = '<rect width="%d" height="%d" fill="url(#%ssky)"/>' % (W, H, gid)
    body += sun(360, 34, 14) + cloud(30, 26, 1.0) + cloud(250, 10, 0.8, 0.8) + sparkle(304, 64, 0.9)
    body += '<path d="M92 150 Q210 186 328 150 L312 162 Q210 192 108 162z" fill="#D9925A"/>'
    body += '<rect x="78" y="92" width="264" height="66" rx="26" fill="url(#%sside)"/>' % gid
    body += '<rect x="78" y="82" width="264" height="66" rx="26" fill="url(#%stop)"/>' % gid
    body += '<path d="M96 88 H250" stroke="#C3F0A0" stroke-width="4" stroke-linecap="round" opacity=".8"/>'
    path = 'M110 130 H170 V104 H236 V128 H306'
    body += '<path d="%s" fill="none" stroke="#E3A72E" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" transform="translate(0,4)"/>' % path
    body += '<path d="%s" fill="none" stroke="#FFE28A" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>' % path
    body += '<path d="%s" fill="none" stroke="#FFF4C8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 9"/>' % path
    for x, y, w in ((140, 94, 18), (198, 120, 18), (262, 92, 26)):
        body += '<rect x="%d" y="%d" width="%d" height="26" rx="8" fill="#2E9C7E"/><rect x="%d" y="%d" width="%d" height="22" rx="8" fill="#3CC29C"/>' % (x, y + 2, w, x, y, w)
        body += '<rect x="%d" y="%d" width="7" height="4" rx="2" fill="#FFFFFF" opacity=".4"/>' % (x + 4, y + 3)
    body += star(203, 104, 8)
    body += '<ellipse cx="308" cy="131" rx="10" ry="3.5" fill="#000000" opacity=".15"/>'
    body += '<path d="M306 130 V88" stroke="%s" stroke-width="3.5" stroke-linecap="round"/>' % STEM
    body += '<path d="M307.5 89 Q318 84 328 90 Q318 96 307.5 101z" fill="%s"/>' % CORAL
    body += '<circle cx="306" cy="86" r="3.6" fill="%s"/>' % SUN
    body += '<circle cx="92" cy="104" r="3" fill="#FF8D7B"/><circle cx="98" cy="110" r="2.5" fill="%s"/>' % SUN
    body += bot(84, 86, 0.36)
    return defs, body


def prop_laservault():
    out = '<ellipse cx="236" cy="142" rx="60" ry="6" fill="#4A3A12" opacity=".2"/>'
    out += '<circle cx="240" cy="86" r="52" fill="%s"/>' % PLUM_LIP
    out += '<circle cx="240" cy="82" r="52" fill="%s"/>' % PLUM
    out += '<circle cx="240" cy="82" r="40" fill="#6A4384"/>'
    out += '<circle cx="240" cy="82" r="10" fill="%s"/>' % SUN
    for a in range(6):
        import math
        x = 240 + 26 * math.cos(math.pi / 3 * a)
        y = 82 + 26 * math.sin(math.pi / 3 * a)
        out += '<path d="M240 82 L%.1f %.1f" stroke="%s" stroke-width="6" stroke-linecap="round"/>' % (x, y, SUN)
        out += '<circle cx="%.1f" cy="%.1f" r="5" fill="%s"/>' % (x, y, SUN_HI)
    out += '<path d="M206 46 q20 -12 40 -10" stroke="#FFFFFF" stroke-width="4" fill="none" stroke-linecap="round" opacity=".35"/>'
    # Laser bouncing off a mirror into the lock.
    out += '<path d="M60 118 L130 118 L186 70" stroke="%s" stroke-width="5" stroke-linecap="round" fill="none" opacity=".9"/>' % BERRY_HI
    out += '<path d="M60 118 L130 118 L186 70" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" fill="none"/>'
    out += '<g transform="rotate(25 130 118)"><rect x="118" y="112" width="26" height="10" rx="4" fill="%s"/><rect x="118" y="110" width="26" height="9" rx="4" fill="%s"/></g>' % (TEAL_LIP, TEAL_HI)
    out += '<rect x="44" y="110" width="20" height="16" rx="5" fill="%s"/><circle cx="62" cy="118" r="3" fill="%s"/>' % (CORAL, SUN)
    out += sparkle(190, 66, 1.0, SUN) + sparkle(318, 40, 0.8)
    return out


def prop_codebreaker():
    out = '<ellipse cx="210" cy="142" rx="56" ry="6" fill="#0A3A32" opacity=".22"/>'
    out += '<path d="M180 70 V54 a30 30 0 0 1 60 0 V70" fill="none" stroke="%s" stroke-width="14" stroke-linecap="round"/>' % STEM
    out += '<path d="M184 66 V54 a26 26 0 0 1 20 -25" fill="none" stroke="#8B6CA6" stroke-width="4" stroke-linecap="round" opacity=".6"/>'
    out += block(156, 66, 108, 70, CORAL, CORAL_LIP, rx=18)
    for i, d in enumerate('371'):
        out += '<rect x="%d" y="86" width="26" height="32" rx="7" fill="%s"/>' % (167 + i * 31, CREAM)
        out += ('<text x="%d" y="110" font-family="Arial Rounded MT Bold, Nunito, Arial, sans-serif" font-size="20" '
                'font-weight="700" fill="%s" text-anchor="middle">%s</text>') % (180 + i * 31, PLUM, d)
    out += '<g fill="%s" opacity=".8"><text x="120" y="62" font-family="Arial Rounded MT Bold, Nunito, Arial, sans-serif" font-size="18" font-weight="700">?</text>' % PLUM
    out += '<text x="292" y="54" font-family="Arial Rounded MT Bold, Nunito, Arial, sans-serif" font-size="16" font-weight="700">A</text></g>'
    out += sparkle(300, 92, 1.0, SUN) + sparkle(128, 96, 0.8)
    return out


def prop_traffic():
    out = '<ellipse cx="190" cy="142" rx="40" ry="6" fill="#0A3A32" opacity=".22"/>'
    out += '<rect x="184" y="96" width="12" height="46" rx="5" fill="%s"/>' % STEM
    out += block(160, 20, 60, 88, PLUM, PLUM_LIP, rx=18)
    for i, (c, on) in enumerate(((CORAL, False), (SUN, False), (TEAL_HI, True))):
        cy = 40 + i * 25
        if on:
            out += '<circle cx="190" cy="%d" r="15" fill="%s" opacity=".35"/>' % (cy, c)
        out += '<circle cx="190" cy="%d" r="10" fill="%s" opacity="%s"/>' % (cy, c, '1' if on else '.45')
    # A little car waiting at the line.
    out += '<rect x="246" y="116" width="66" height="20" rx="9" fill="%s"/><rect x="246" y="112" width="66" height="20" rx="9" fill="%s"/>' % (TEAL_LIP, TEAL)
    out += '<path d="M258 112 Q262 98 276 98 H288 Q298 98 302 112z" fill="%s"/>' % TEAL
    out += '<path d="M264 110 Q266 102 276 102 H286 Q294 102 296 110z" fill="#DDF8F4"/>'
    out += '<circle cx="262" cy="136" r="7" fill="%s"/><circle cx="296" cy="136" r="7" fill="%s"/>' % (PLUM, PLUM)
    out += '<path d="M230 142 H340" stroke="#FFFFFF" stroke-width="4" stroke-dasharray="10 8" opacity=".8"/>'
    return out


def prop_pixelpet():
    out = '<ellipse cx="210" cy="142" rx="50" ry="6" fill="#0A3A32" opacity=".22"/>'
    px = 10
    grid = ['..XXXXXX..', '.XOOOOOOX.', 'XOEOOOOEOX', 'XOOOOOOOOX', 'XOOMMMMOOX', '.XOOOOOOX.', '..XX..XX..']
    cols = {'X': BERRY_LIP, 'O': BERRY_HI, 'E': SCREEN, 'M': CREAM}
    ox, oy = 160, 64
    for r, row in enumerate(grid):
        for c, ch in enumerate(row):
            if ch in cols:
                out += '<rect x="%d" y="%d" width="%d" height="%d" fill="%s"/>' % (ox + c * px, oy + r * px, px, px, cols[ch])
    out += '<rect x="172" y="78" width="20" height="5" fill="#FFFFFF" opacity=".45"/>'
    # Pixel heart above.
    heart = ['.XX.XX.', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...']
    for r, row in enumerate(heart):
        for c, ch in enumerate(row):
            if ch == 'X':
                out += '<rect x="%d" y="%d" width="6" height="6" fill="%s"/>' % (232 + c * 6, 26 + r * 6, CORAL)
    out += sparkle(150, 44, 1.0, SUN) + sparkle(300, 92, 0.8)
    return out


def prop_drone():
    out = '<ellipse cx="210" cy="146" rx="34" ry="5" fill="#7A5A12" opacity=".2"/>'
    out += '<path d="M210 74 V100" stroke="%s" stroke-width="2.5"/>' % STEM
    out += block(192, 100, 36, 30, '#E8A86A', '#C98347', rx=6)
    out += '<path d="M192 112 H228 M210 100 V130" stroke="#C98347" stroke-width="2.5"/>'
    out += '<path d="M168 56 H252" stroke="%s" stroke-width="6" stroke-linecap="round"/>' % STEM
    for x in (164, 256):
        out += '<rect x="%d" y="44" width="4" height="12" fill="%s"/>' % (x - 2, STEM)
        out += '<ellipse cx="%d" cy="42" rx="24" ry="5" fill="#FFFFFF" opacity=".75"/><ellipse cx="%d" cy="42" rx="24" ry="2" fill="%s" opacity=".6"/>' % (x, x, PLUM)
    out += '<rect x="186" y="50" width="48" height="28" rx="12" fill="%s"/>' % TEAL_LIP
    out += '<rect x="186" y="46" width="48" height="28" rx="12" fill="%s"/>' % TEAL
    out += '<rect x="196" y="53" width="28" height="13" rx="6" fill="%s"/>' % SCREEN
    out += '<circle cx="204" cy="59.5" r="3" fill="%s"/><circle cx="216" cy="59.5" r="3" fill="%s"/>' % (FACE, FACE)
    out += '<rect x="190" y="49" width="14" height="3" rx="1.5" fill="#FFFFFF" opacity=".45"/>'
    out += sparkle(296, 92, 1.0) + sparkle(126, 96, 0.8, '#FFFFFF')
    return out


def prop_farm(gid):
    """Farm Bot: the mockup's farm field, barn, silo and the teal rover."""
    defs, body = scene_bots(gid)
    defs += grad(gid + 'field', '#D98F55', '#B86D3A') + grad(gid + 'barn', '#E0608F', '#B13D6E')
    b = '<g transform="translate(34,74)">'
    b += '<rect x="2" y="22" width="44" height="34" rx="3" fill="url(#%sbarn)"/>' % gid
    b += '<path d="M-2 25 L24 6 L50 25" fill="#8E2D58"/><path d="M-2 25 L24 6 L50 25" fill="none" stroke="#FFF5E2" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
    b += '<rect x="15" y="34" width="18" height="22" rx="2" fill="#FFF5E2"/><path d="M16 35 L32 55 M32 35 L16 55" stroke="%s" stroke-width="3"/>' % BERRY
    b += '<circle cx="24" cy="18" r="4" fill="#FFF5E2"/></g>'
    b += '<rect x="90" y="88" width="16" height="42" rx="3" fill="#F6E6C8"/><path d="M90 90 Q98 76 106 90z" fill="%s"/>' % TEAL
    b += '<path d="M120 170 L190 116 H290 L380 170z" fill="url(#%sfield)"/>' % gid
    b += '<g stroke="#9E5A2C" stroke-width="2" opacity=".55">'
    for x0, x1 in ((150, 204), (196, 224), (244, 248), (292, 272), (338, 290)):
        b += '<path d="M%d 170 L%d 116"/>' % (x0, x1)
    b += '</g>'

    def sprout(x, y, s):
        return ('<g transform="translate(%g,%g) scale(%g)"><path d="M0 0 q-8-6 -10-14 q8 2 10 10z" fill="#4FC05A"/>'
                '<path d="M0 0 q8-6 10-14 q-8 2 -10 10z" fill="#3AA64C"/></g>') % (x, y, s)
    for x, y, s in ((170, 162, 1), (222, 162, 1), (318, 162, 1), (204, 136, 0.7), (262, 136, 0.7), (292, 136, 0.7)):
        b += sprout(x, y, s)
    b += '<g transform="translate(346,136) rotate(20)"><path d="M0 0 L6 0 L3 18z" fill="#FF8A3D"/><path d="M1 -1 l-3 -7 M3 -1 v-8 M5 -1 l3-7" stroke="#3AA64C" stroke-width="2" stroke-linecap="round"/></g>'
    b += ('<g transform="translate(234,124)">'
          '<ellipse cx="18" cy="36" rx="24" ry="5" fill="#5A2A0A" opacity=".25"/>'
          '<rect x="-4" y="10" width="44" height="22" rx="10" fill="#139C8E"/>'
          '<rect x="-4" y="8" width="44" height="20" rx="10" fill="%s"/>'
          '<rect x="2" y="11" width="16" height="4" rx="2" fill="#FFFFFF" opacity=".45"/>'
          '<rect x="6" y="-8" width="24" height="18" rx="8" fill="#FFF6E6"/>'
          '<rect x="9" y="-5" width="18" height="11" rx="5" fill="%s"/>'
          '<circle cx="14" cy=".5" r="2.2" fill="%s"/><circle cx="22" cy=".5" r="2.2" fill="%s"/>'
          '<path d="M18 -8 V-14" stroke="%s" stroke-width="2.4" stroke-linecap="round"/><circle cx="18" cy="-15" r="3" fill="%s"/>'
          '<circle cx="4" cy="32" r="7" fill="%s"/><circle cx="4" cy="32" r="3" fill="%s"/>'
          '<circle cx="32" cy="32" r="7" fill="%s"/><circle cx="32" cy="32" r="3" fill="%s"/>'
          '<path d="M40 18 l9 -6" stroke="%s" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="11" r="3.5" fill="%s"/>'
          '</g>') % (TEAL, SCREEN, FACE, FACE, STEM, SUN, PLUM, SUN, PLUM, SUN, CORAL, CORAL)
    return defs, body + b


def prop_botfactory():
    out = '<ellipse cx="210" cy="146" rx="120" ry="5" fill="#7A5A12" opacity=".18"/>'
    out += '<rect x="80" y="118" width="260" height="22" rx="11" fill="%s"/>' % PLUM_LIP
    out += '<rect x="80" y="114" width="260" height="22" rx="11" fill="%s"/>' % PLUM
    for x in range(94, 336, 26):
        out += '<circle cx="%d" cy="125" r="6" fill="#6A4384"/><circle cx="%d" cy="125" r="2.4" fill="%s"/>' % (x, x, SUN)
    for i, x in enumerate((104, 184, 264)):
        col = (CORAL, TEAL, BERRY_HI)[i]
        out += '<rect x="%d" y="78" width="52" height="38" rx="15" fill="#FFF6E6" stroke="#E8C79C" stroke-width="1.5"/>' % x
        out += '<rect x="%d" y="85" width="40" height="23" rx="10" fill="%s"/>' % (x + 6, SCREEN)
        out += '<circle cx="%d" cy="96.5" r="3.6" fill="%s"/><circle cx="%d" cy="96.5" r="3.6" fill="%s"/>' % (x + 18, FACE, x + 34, FACE)
        out += '<path d="M%d 78 V68" stroke="%s" stroke-width="3" stroke-linecap="round"/><circle cx="%d" cy="66" r="4.5" fill="%s"/>' % (x + 26, STEM, x + 26, col)
    # Gear.
    out += '<g transform="translate(344,48)"><circle r="20" fill="%s"/>' % SUN_LIP
    import math
    for i in range(8):
        a = math.pi / 4 * i
        out += '<rect x="-5" y="-26" width="10" height="12" rx="3" fill="%s" transform="rotate(%g)"/>' % (SUN, math.degrees(a))
    out += '<circle r="18" fill="%s"/><circle r="7" fill="%s"/></g>' % (SUN, SUN_LIP)
    return out


def prop_soccer():
    out = '<ellipse cx="210" cy="142" rx="120" ry="5" fill="#2A5A12" opacity=".2"/>'
    out += '<path d="M262 140 V60 H352 V140" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>'
    out += '<g stroke="#FFFFFF" stroke-width="1.6" opacity=".7">'
    for x in range(272, 352, 12):
        out += '<path d="M%d 64 V140"/>' % x
    for y in range(72, 140, 12):
        out += '<path d="M266 %d H348"/>' % y
    out += '</g>'
    out += '<circle cx="226" cy="122" r="17" fill="#FFFFFF"/><path d="M226 112 l8 6 -3 9 h-10 l-3 -9z" fill="%s"/>' % PLUM
    out += '<path d="M211 116 l6 3 M241 116 l-6 3 M218 136 l3 -6 M234 136 l-3 -6" stroke="%s" stroke-width="2.5" stroke-linecap="round"/>' % PLUM
    out += '<g stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".7"><path d="M196 110 h-12"/><path d="M198 124 h-14"/></g>'
    out += bot(112, 60, 0.58, arm_up=True)
    return out


def prop_arena(two=False):
    out = '<ellipse cx="210" cy="132" rx="150" ry="26" fill="#E8A86A"/>'
    out += '<ellipse cx="210" cy="128" rx="150" ry="26" fill="#F7C98F"/>'
    out += '<ellipse cx="210" cy="128" rx="116" ry="18" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="8 8" opacity=".8"/>'
    if two:
        out += bot(92, 54, 0.56, arm_up=True)
        out += ('<g transform="translate(328,54) scale(-0.56,0.56)">' +
                bot(0, 0, 1, arm_up=True).replace(CORAL_LIP, TEAL_LIP).replace(CORAL, TEAL) + '</g>')
        out += sparkle(210, 84, 1.6, SUN) + sparkle(194, 70, 0.8) + sparkle(226, 98, 0.8)
    else:
        out += bot(102, 54, 0.56, arm_up=False)
        out += '<path d="M178 96 Q230 72 270 86" stroke="%s" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round" fill="none"/>' % PLUM
        out += '<circle cx="290" cy="98" r="26" fill="#FFFFFF"/><circle cx="290" cy="98" r="19" fill="%s"/>' % CORAL
        out += '<circle cx="290" cy="98" r="12" fill="#FFFFFF"/><circle cx="290" cy="98" r="5.5" fill="%s"/>' % CORAL
        out += '<path d="M290 124 V140" stroke="%s" stroke-width="4"/>' % STEM
        out += sparkle(318, 66, 0.9, SUN)
    return out


def prop_artbot():
    out = '<ellipse cx="200" cy="144" rx="70" ry="5" fill="#2A0A2A" opacity=".2"/>'
    out += '<path d="M168 144 L190 40 M232 144 L210 40" stroke="#C98347" stroke-width="7" stroke-linecap="round"/>'
    out += block(146, 46, 108, 80, CARD, '#E2C792', rx=8, shine=False)
    out += '<path d="M200 60 l7 15 16 2 -12 11 4 16 -15 -8 -15 8 4 -16 -12 -11 16 -2z" fill="none" stroke="%s" stroke-width="5" stroke-linejoin="round"/>' % TEAL
    out += '<path d="M164 112 q14 -16 28 0 t28 0" fill="none" stroke="%s" stroke-width="4" stroke-linecap="round"/>' % CORAL
    out += '<circle cx="232" cy="64" r="6" fill="%s"/>' % SUN
    # Brush.
    out += '<g transform="rotate(35 284 92)"><rect x="278" y="56" width="12" height="62" rx="6" fill="%s"/>' % SUN
    out += '<rect x="278" y="52" width="12" height="10" fill="#D6D0DA"/><path d="M278 52 Q284 32 290 52z" fill="%s"/></g>' % BERRY
    out += sparkle(118, 60, 1.0, SUN_HI) + sparkle(320, 50, 0.8)
    return out


def prop_movie():
    out = '<ellipse cx="200" cy="144" rx="70" ry="5" fill="#2A0A2A" opacity=".25"/>'
    out += block(150, 72, 112, 66, PLUM_LIP, '#1E0F2A', rx=12, shine=False)
    out += '<rect x="150" y="72" width="112" height="62" rx="12" fill="%s"/>' % PLUM
    out += '<g transform="rotate(-14 150 66)"><rect x="150" y="50" width="112" height="20" rx="5" fill="#FFFFFF"/>'
    for i in range(5):
        out += '<path d="M%d 50 l10 0 -12 20 -10 0z" fill="%s"/>' % (158 + i * 22, PLUM)
    out += '</g>'
    out += '<rect x="166" y="92" width="80" height="7" rx="3.5" fill="#FFFFFF" opacity=".25"/><rect x="166" y="108" width="54" height="7" rx="3.5" fill="#FFFFFF" opacity=".25"/>'
    out += '<path d="M246 112 l-12 -8 v16z" fill="%s"/>' % SUN
    # Film reel.
    out += '<g transform="translate(300,74)"><circle r="26" fill="%s"/><circle r="8" fill="#B07A10"/>' % SUN
    for x, y in ((0, -15), (14, -5), (9, 12), (-9, 12), (-14, -5)):
        out += '<circle cx="%d" cy="%d" r="6" fill="#B07A10"/>' % (x, y)
    out += '</g>'
    return out


def prop_beatlab(gid):
    """Beat Lab: the mockup's glowing pad deck on the berry stage."""
    defs, body = scene_create(gid)
    defs += grad(gid + 'deck', '#5A2C6E', '#3B1A4C')
    b = '<rect x="112" y="58" width="196" height="96" rx="22" fill="#2A1037"/>'
    b += '<rect x="112" y="52" width="196" height="96" rx="22" fill="url(#%sdeck)"/>' % gid
    b += '<rect x="124" y="56" width="70" height="5" rx="2.5" fill="#FFFFFF" opacity=".15"/>'
    b += '<circle cx="134" cy="72" r="7" fill="%s"/><path d="M134 72 l3 -5" stroke="#7B4A00" stroke-width="2" stroke-linecap="round"/>' % SUN
    b += '<circle cx="154" cy="72" r="7" fill="#5FE3CF"/><path d="M154 72 l-4 -4" stroke="#0C6058" stroke-width="2" stroke-linecap="round"/>'
    b += '<rect x="172" y="68" width="122" height="8" rx="4" fill="#24102F"/><rect x="172" y="68" width="70" height="8" rx="4" fill="%s"/>' % CORAL_HI
    pads = [(CORAL, '#B13F38'), (SUN_HI, '#C49012'), ('#7E5394', '#5D3870'), (TEAL_HI, '#0F8478'), ('#7E5394', '#5D3870')]
    row2 = [('#7E5394', '#5D3870'), (TEAL_HI, '#0F8478'), (CORAL, '#B13F38'), ('#7E5394', '#5D3870'), (SUN_HI, '#C49012')]
    for r, row in enumerate((pads, row2)):
        for c, (top, lip) in enumerate(row):
            x, y = 126 + c * 34, 86 + r * 28
            b += block(x, y, 28, 22, top, lip, rx=7, shine=(c + r) % 2 == 0)
    b += '<rect x="122" y="82" width="36" height="30" rx="10" fill="none" stroke="#FFB3A6" stroke-width="2" opacity=".7"/>'
    b += '<rect x="156" y="110" width="36" height="30" rx="10" fill="none" stroke="#9FF5E8" stroke-width="2" opacity=".7"/>'
    return defs, body + b


def prop_rhythm():
    out = '<ellipse cx="210" cy="144" rx="150" ry="4" fill="#1E0F2A" opacity=".35"/>'
    cols = [TEAL_HI, SUN_HI, BERRY_HI, TEAL_HI, SUN_HI, CORAL_HI, TEAL_HI]
    hs = [30, 52, 40, 64, 36, 56, 28]
    for i, (c, h) in enumerate(zip(cols, hs)):
        out += '<rect x="%d" y="%d" width="18" height="%d" rx="6" fill="%s" opacity=".85"/>' % (96 + i * 34, 142 - h, h, c)
    out += '<path d="M60 96 Q130 40 200 70" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" fill="none" opacity=".8"/>'
    out += bot(176, 18, 0.5, arm_up=True)
    out += note(300, 40, SUN) + note(110, 40, TEAL_HI, single=True)
    return out


# ---------------------------------------------------------------- games

GAMES = {
    'arcade': ('clicks', prop_arcade),
    'keys': ('clicks', prop_keys),
    'puzzle': ('clicks', prop_puzzle),
    'reboot': ('clicks', prop_reboot),
    'race': ('clicks', prop_race),
    'maze': ('logic', None),
    'laservault': ('logic', prop_laservault),
    'codebreaker': ('logic', prop_codebreaker),
    'trafficboss': ('logic', prop_traffic),
    'pixelpet': ('logic', prop_pixelpet),
    'bird': ('bots', prop_drone),
    'farmbot': ('bots', None),
    'botfactory': ('bots', prop_botfactory),
    'robosoccer': ('bots', prop_soccer),
    'pond-tutor': ('bots', lambda: prop_arena(False)),
    'pond-duck': ('bots', lambda: prop_arena(True)),
    'turtle': ('create', prop_artbot),
    'movie': ('create', prop_movie),
    'beatlab': ('create', None),
    'rhythmrunner': ('create', prop_rhythm),
}

SPECIAL = {'maze': prop_maze_island, 'farmbot': prop_farm, 'beatlab': prop_beatlab}

# Logic props stand on the small island; others stand on their own ground.
ON_ISLAND = {'codebreaker', 'trafficboss', 'pixelpet'}


def build(app):
    cat, prop = GAMES[app]
    gid = 'g' + app.replace('-', '')
    if app in SPECIAL:
        defs, body = SPECIAL[app](gid)
    else:
        defs, body = SCENES[cat](gid) if cat != 'logic' else scene_logic(gid, island=app in ON_ISLAND)
        art = prop()
        if app in ON_ISLAND:
            art = '<g transform="translate(0,-8)">' + art + '</g>'
        body += art
    return svg(body, defs)


def main():
    os.makedirs(OUT, exist_ok=True)
    for app in GAMES:
        with open(os.path.join(OUT, app + '.svg'), 'w') as fh:
            fh.write(build(app))
    print('wrote %d banners to %s' % (len(GAMES), os.path.relpath(OUT, ROOT)))


if __name__ == '__main__':
    main()
