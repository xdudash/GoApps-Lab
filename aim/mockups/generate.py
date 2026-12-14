#!/usr/bin/env python3
"""Generates the Flickshot screen mockups as SVG.

Run:  python3 generate.py
Output: screen-*.svg and sheet.svg in this directory.
"""
import math, os

W, H = 390, 844
BG, SURF, SURF2 = "#0D0E10", "#16181C", "#22262D"
LIME, WHITE, MUTED, RED = "#D8FA3A", "#FFFFFF", "#8A8F98", "#FF4D4D"
F = "Inter, -apple-system, 'Helvetica Neue', sans-serif"


def t(x, y, s, size=14, fill=WHITE, weight=600, anchor="start", ls=0, op=1, font=F):
    return (f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" '
            f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" '
            f'letter-spacing="{ls}" opacity="{op}">{s}</text>')


def rect(x, y, w, h, r=16, fill=SURF, stroke=None, sw=1, op=1):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"{s} opacity="{op}"/>'


def mark(cx, cy, r, color=LIME, sw=None):
    """GoApps Lab asterisk: three crossing round-capped strokes."""
    sw = sw or r * 0.30
    out = [f'<g stroke="{color}" stroke-width="{sw:.2f}" stroke-linecap="round">']
    for a in (90, 210, 330):
        rad = math.radians(a)
        dx, dy = math.cos(rad) * r, -math.sin(rad) * r
        out.append(f'<line x1="{cx-dx:.1f}" y1="{cy-dy:.1f}" x2="{cx+dx:.1f}" y2="{cy+dy:.1f}"/>')
    out.append('</g>')
    return "".join(out)


def status_bar(y=0):
    return (t(26, y + 34, "9:41", 15, WHITE, 700) +
            f'<g fill="{WHITE}" opacity="0.9">'
            f'<rect x="318" y="{y+22} " width="18" height="11" rx="3" fill="none" stroke="{WHITE}" stroke-width="1.2" opacity="0.6"/>'
            f'<rect x="320" y="{y+24}" width="13" height="7" rx="1.5"/>'
            f'<rect x="296" y="{y+22}" width="3" height="11" rx="1"/>'
            f'<rect x="301" y="{y+25}" width="3" height="8" rx="1" opacity="0.5"/>'
            f'<rect x="306" y="{y+27}" width="3" height="6" rx="1" opacity="0.3"/>'
            f'</g>')


def nav(active=0):
    items = [("Home", 0), ("Modes", 1), ("Stats", 2), ("Rank", 3)]
    out = [rect(0, H - 92, W, 92, 0, "#0F1114"),
           f'<line x1="0" y1="{H-92}" x2="{W}" y2="{H-92}" stroke="#2A2F37" stroke-width="1"/>']
    for name, i in items:
        cx = 49 + i * 97
        col = LIME if i == active else MUTED
        out.append(f'<circle cx="{cx}" cy="{H-58}" r="4.5" fill="{col}"/>')
        out.append(t(cx, H - 36, name, 11, col, 600, "middle"))
    return "".join(out)


def radar(cx, cy, r, values, labels):
    """values: five 0..1 numbers."""
    n = len(values)
    out = []
    for ring in (0.25, 0.5, 0.75, 1.0):
        pts = []
        for i in range(n):
            a = -math.pi / 2 + i * 2 * math.pi / n
            pts.append(f"{cx + math.cos(a)*r*ring:.1f},{cy + math.sin(a)*r*ring:.1f}")
        out.append(f'<polygon points="{" ".join(pts)}" fill="none" stroke="#2A2F37" stroke-width="1"/>')
    pts = []
    for i, v in enumerate(values):
        a = -math.pi / 2 + i * 2 * math.pi / n
        pts.append(f"{cx + math.cos(a)*r*v:.1f},{cy + math.sin(a)*r*v:.1f}")
    out.append(f'<polygon points="{" ".join(pts)}" fill="{LIME}" fill-opacity="0.18" stroke="{LIME}" stroke-width="2" stroke-linejoin="round"/>')
    for i, v in enumerate(values):
        a = -math.pi / 2 + i * 2 * math.pi / n
        out.append(f'<circle cx="{cx + math.cos(a)*r*v:.1f}" cy="{cy + math.sin(a)*r*v:.1f}" r="3" fill="{LIME}"/>')
        lx, ly = cx + math.cos(a) * (r + 20), cy + math.sin(a) * (r + 20) + 4
        out.append(t(lx, ly, labels[i], 10, MUTED, 600, "middle", 0.6))
    return "".join(out)


def target(cx, cy, r, color=LIME, glow=True):
    g = (f'<circle cx="{cx}" cy="{cy}" r="{r*2.1}" fill="{color}" opacity="0.07"/>'
         f'<circle cx="{cx}" cy="{cy}" r="{r*1.45}" fill="{color}" opacity="0.12"/>') if glow else ""
    return (g + f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{color}" opacity="0.95"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r*0.42}" fill="{BG}" opacity="0.55"/>')


def frame(body, label):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<title>{label}</title>
<defs>
<clipPath id="screen"><rect x="0" y="0" width="{W}" height="{H}" rx="46"/></clipPath>
<linearGradient id="limeFade" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="{LIME}" stop-opacity="0.16"/>
  <stop offset="1" stop-color="{LIME}" stop-opacity="0"/>
</linearGradient>
</defs>
<g clip-path="url(#screen)">
<rect width="{W}" height="{H}" fill="{BG}"/>
{body}
</g>
</svg>'''


# ----------------------------------------------------------------- screens
def s_home():
    b = [rect(0, 0, W, 300, 0, "url(#limeFade)"), status_bar()]
    b.append(mark(36, 84, 13))
    b.append(t(58, 90, "FLICKSHOT", 17, WHITE, 800, ls=1.4))
    b.append(t(W - 26, 90, "7 day streak", 12, LIME, 700, "end"))
    b.append(t(26, 150, "RATING", 11, MUTED, 700, ls=1.6))
    b.append(t(26, 198, "612", 54, WHITE, 800, ls=-1.5))
    b.append(rect(112, 168, 104, 30, 15, "none", LIME, 1.2))
    b.append(t(164, 188, "PLATINUM", 12, LIME, 800, "middle", 1.2))
    b.append(t(26, 224, "38 points to Diamond", 12, MUTED, 500))
    b.append(rect(22, 246, W - 44, 236, 22, SURF))
    b.append(t(44, 280, "COMPONENTS", 11, MUTED, 700, ls=1.6))
    b.append(radar(195, 382, 72, [0.78, 0.62, 0.45, 0.70, 0.55],
                   ["SPEED", "SWITCH", "FILTER", "TRACK", "FLICK"]))
    b.append(rect(22, 498, W - 44, 112, 22, SURF, LIME, 1.4))
    b.append(t(44, 532, "DAILY CHALLENGE", 11, LIME, 700, ls=1.6))
    b.append(t(44, 562, "Same run for everyone", 17, WHITE, 700))
    b.append(t(44, 586, "Resets in 6h 12m · one attempt", 12, MUTED, 500))
    b.append(rect(282, 528, 66, 52, 14, LIME))
    b.append(t(315, 560, "PLAY", 12, BG, 800, "middle", 1))
    b.append(rect(22, 626, 170, 104, 22, SURF))
    b.append(t(42, 658, "LAST RUN", 10, MUTED, 700, ls=1.4))
    b.append(t(42, 694, "684", 30, WHITE, 800))
    b.append(t(42, 714, "Gridshot · +42 PB", 11, LIME, 600))
    b.append(rect(200, 626, 168, 104, 22, SURF))
    b.append(t(220, 658, "THIS WEEK", 10, MUTED, 700, ls=1.4))
    b.append(t(220, 694, "23", 30, WHITE, 800))
    b.append(t(220, 714, "runs · 1h 04m", 11, MUTED, 600))
    b.append(nav(0))
    return frame("".join(b), "Home")


def s_modes():
    rows = [("GRIDSHOT", "Speed · 60s", "684", LIME),
            ("FLICK", "Travel · 30 targets", "521", LIME),
            ("TRACK", "Stability · 45s", "446", LIME),
            ("SWITCH", "Switching · 60s", "702", LIME),
            ("FILTER", "Discrimination · 60s", "553", RED)]
    b = [status_bar(), t(26, 92, "MODES", 26, WHITE, 800, ls=-0.5),
         t(26, 118, "Best score per component", 12, MUTED, 500)]
    y = 150
    for name, sub, best, col in rows:
        b.append(rect(22, y, W - 44, 104, 22, SURF))
        b.append(f'<rect x="22" y="{y}" width="4" height="104" rx="2" fill="{col}"/>')
        b.append(target(66, y + 52, 13, col, False))
        b.append(t(100, y + 44, name, 16, WHITE, 800, ls=0.8))
        b.append(t(100, y + 66, sub, 12, MUTED, 500))
        b.append(t(W - 44, y + 48, best, 24, WHITE, 800, "end"))
        b.append(t(W - 44, y + 68, "best", 10, MUTED, 600, "end", 1))
        y += 116
    b.append(nav(1))
    return frame("".join(b), "Modes")


def s_run():
    b = [f'<rect width="{W}" height="{H}" fill="#0A0B0D"/>']
    # HUD
    b.append(t(26, 60, "0:42", 30, WHITE, 800))
    b.append(t(26, 80, "GRIDSHOT", 10, MUTED, 700, ls=1.6))
    b.append(t(W - 26, 60, "27", 30, LIME, 800, "end"))
    b.append(t(W - 26, 80, "HITS", 10, MUTED, 700, "end", 1.6))
    b.append(t(195, 60, "x8", 20, WHITE, 800, "middle"))
    b.append(t(195, 80, "COMBO", 10, MUTED, 700, "middle", 1.6))
    b.append(f'<rect x="26" y="98" width="{W-52}" height="3" rx="1.5" fill="#22262D"/>')
    b.append(f'<rect x="26" y="98" width="{(W-52)*0.7:.0f}" height="3" rx="1.5" fill="{LIME}"/>')
    # play area
    b.append(rect(14, 120, W - 28, 600, 26, "#0E1013", "#1C2026", 1))
    for gx in range(1, 4):
        x = 14 + (W - 28) * gx / 4
        b.append(f'<line x1="{x:.0f}" y1="120" x2="{x:.0f}" y2="720" stroke="#15181C" stroke-width="1"/>')
    for gy in range(1, 5):
        y = 120 + 600 * gy / 5
        b.append(f'<line x1="14" y1="{y:.0f}" x2="{W-14}" y2="{y:.0f}" stroke="#15181C" stroke-width="1"/>')
    b.append(target(108, 250, 26))
    b.append(target(272, 430, 26))
    b.append(target(150, 596, 26))
    # hit burst
    b.append(f'<circle cx="250" cy="208" r="30" fill="none" stroke="{LIME}" stroke-width="2" opacity="0.5"/>')
    b.append(f'<circle cx="250" cy="208" r="44" fill="none" stroke="{LIME}" stroke-width="1.2" opacity="0.22"/>')
    b.append(t(250, 156, "182 ms", 11, LIME, 700, "middle"))
    # crosshair
    b.append(f'<g stroke="{WHITE}" stroke-width="1.4" opacity="0.35">'
             f'<line x1="150" y1="586" x2="150" y2="574"/><line x1="150" y1="606" x2="150" y2="618"/>'
             f'<line x1="140" y1="596" x2="128" y2="596"/><line x1="160" y1="596" x2="172" y2="596"/></g>')
    b.append(t(195, 760, "Tap the lime targets", 12, MUTED, 500, "middle"))
    b.append(rect(150, 784, 90, 34, 17, "none", "#2A2F37", 1.2))
    b.append(t(195, 806, "PAUSE", 11, MUTED, 700, "middle", 1.2))
    return frame("".join(b), "Run")


def s_result():
    bars = [("Reaction", "214 ms", 0.78), ("Travel", "0.86", 0.86),
            ("Accuracy", "94%", 0.94), ("Consistency", "±31 ms", 0.68)]
    b = [rect(0, 0, W, 260, 0, "url(#limeFade)"), status_bar()]
    b.append(t(195, 120, "GRIDSHOT", 11, MUTED, 700, "middle", 1.6))
    b.append(t(195, 196, "684", 72, WHITE, 800, "middle", -2))
    b.append(rect(132, 216, 126, 30, 15, "none", LIME, 1.2))
    b.append(t(195, 236, "NEW BEST  +42", 11, LIME, 800, "middle", 1))
    y = 288
    for name, val, frac in bars:
        b.append(t(26, y, name, 12, MUTED, 600))
        b.append(t(W - 26, y, val, 13, WHITE, 700, "end"))
        b.append(f'<rect x="26" y="{y+10}" width="{W-52}" height="6" rx="3" fill="#22262D"/>')
        b.append(f'<rect x="26" y="{y+10}" width="{(W-52)*frac:.0f}" height="6" rx="3" fill="{LIME}"/>')
        y += 54
    b.append(rect(22, y + 6, W - 44, 150, 22, SURF))
    b.append(t(44, y + 38, "LAST 20 RUNS", 10, MUTED, 700, ls=1.4))
    pts, vals = [], [0.42, 0.38, 0.5, 0.46, 0.55, 0.52, 0.6, 0.58, 0.54, 0.63,
                     0.6, 0.68, 0.65, 0.7, 0.67, 0.74, 0.72, 0.8, 0.78, 0.9]
    for i, v in enumerate(vals):
        pts.append(f"{44 + i*(W-132)/19:.1f},{y+130-v*78:.1f}")
    b.append(f'<polyline points="{" ".join(pts)}" fill="none" stroke="{LIME}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>')
    b.append(f'<circle cx="{44+(W-132):.1f}" cy="{y+130-0.9*78:.1f}" r="4" fill="{LIME}"/>')
    b.append(rect(22, 724, 168, 56, 18, LIME))
    b.append(t(106, 759, "RETRY", 14, BG, 800, "middle", 1))
    b.append(rect(200, 724, 168, 56, 18, "none", "#2A2F37", 1.4))
    b.append(t(284, 759, "SHARE", 14, WHITE, 800, "middle", 1))
    b.append(t(195, 812, "Watch an ad for the full shot map", 11, MUTED, 500, "middle"))
    return frame("".join(b), "Result")


def s_stats():
    b = [status_bar(), t(26, 92, "STATS", 26, WHITE, 800, ls=-0.5),
         t(26, 118, "Gridshot · last 30 days", 12, MUTED, 500)]
    b.append(rect(22, 140, W - 44, 190, 22, SURF))
    b.append(t(44, 172, "REACTION TIME", 10, MUTED, 700, ls=1.4))
    b.append(t(44, 200, "214 ms", 26, WHITE, 800))
    b.append(t(44, 220, "median over 214 runs", 11, MUTED, 600))
    hist = [2, 5, 11, 19, 27, 33, 28, 21, 14, 9, 6, 3, 2]
    bw = (W - 96) / len(hist)
    for i, v in enumerate(hist):
        h = v / 33 * 84
        col = LIME if 3 <= i <= 7 else "#2F3540"
        b.append(f'<rect x="{44+i*bw:.1f}" y="{306-h:.1f}" width="{bw-3:.1f}" height="{h:.1f}" rx="2" fill="{col}"/>')
    b.append(rect(22, 346, W - 44, 196, 22, SURF))
    b.append(t(44, 378, "SCORE TREND", 10, MUTED, 700, ls=1.4))
    pts = []
    vals = [0.30, 0.34, 0.31, 0.42, 0.40, 0.48, 0.52, 0.50, 0.58, 0.63, 0.61, 0.70, 0.74, 0.80]
    for i, v in enumerate(vals):
        pts.append(f"{44+i*(W-132)/13:.1f},{520-v*120:.1f}")
    b.append(f'<polyline points="{" ".join(pts)}" fill="none" stroke="{LIME}" stroke-width="2.4" stroke-linejoin="round"/>')
    b.append(t(44, 506, "+128 in 30 days", 12, LIME, 700))
    for i, (k, v) in enumerate([("Runs", "214"), ("Time", "9h 12m"), ("Targets", "11 402")]):
        x = 22 + i * 116
        b.append(rect(x, 558, 108, 92, 20, SURF))
        b.append(t(x + 20, 590, k.upper(), 10, MUTED, 700, ls=1.2))
        b.append(t(x + 20, 622, v, 19, WHITE, 800))
    b.append(rect(22, 666, W - 44, 68, 20, SURF, LIME, 1.2))
    b.append(t(44, 696, "Unlock full history", 14, WHITE, 700))
    b.append(t(44, 716, "Pro · all stats, no ads", 11, MUTED, 500))
    b.append(t(W - 44, 706, "PRO", 13, LIME, 800, "end", 1.2))
    b.append(nav(2))
    return frame("".join(b), "Stats")


def s_share():
    b = [rect(0, 0, W, H, 0, "#08090B"), status_bar()]
    b.append(t(195, 110, "DAILY CHALLENGE", 11, MUTED, 700, "middle", 1.6))
    b.append(t(195, 140, "14 December", 14, WHITE, 600, "middle"))
    b.append(rect(28, 172, W - 56, 430, 28, SURF, "#2A2F37", 1))
    b.append(mark(66, 216, 11))
    b.append(t(86, 221, "FLICKSHOT", 13, WHITE, 800, ls=1.2))
    b.append(t(195, 300, "741", 64, LIME, 800, "middle", -2))
    b.append(t(195, 330, "TOP 4% TODAY", 12, WHITE, 700, "middle", 1.6))
    b.append(t(195, 356, "2 418 of 61 905 players", 11, MUTED, 500, "middle"))
    # glyph strip: per-target reaction encoded
    vals = [0.9, 0.7, 0.95, 0.4, 0.8, 0.85, 0.6, 0.92, 0.75, 0.5,
            0.88, 0.7, 0.96, 0.62, 0.8, 0.9, 0.45, 0.84, 0.7, 0.93]
    for i, v in enumerate(vals):
        x = 56 + (i % 10) * 29
        y = 392 + (i // 10) * 30
        col = LIME if v > 0.75 else ("#6B7A2E" if v > 0.55 else "#3A3F26")
        b.append(f'<rect x="{x}" y="{y}" width="22" height="22" rx="6" fill="{col}"/>')
    b.append(t(195, 492, "Reaction per target", 10, MUTED, 600, "middle", 1))
    b.append(f'<line x1="56" y1="516" x2="{W-56}" y2="516" stroke="#2A2F37" stroke-width="1"/>')
    for i, (k, v) in enumerate([("REACTION", "198 ms"), ("ACCURACY", "96%"), ("STREAK", "7")]):
        x = 56 + i * 93
        b.append(t(x, 548, k, 9, MUTED, 700, ls=1.2))
        b.append(t(x, 574, v, 17, WHITE, 800))
    b.append(rect(28, 636, W - 56, 58, 18, LIME))
    b.append(t(195, 672, "SHARE RESULT", 14, BG, 800, "middle", 1))
    b.append(rect(28, 706, W - 56, 58, 18, "none", "#2A2F37", 1.4))
    b.append(t(195, 742, "LEADERBOARD", 14, WHITE, 800, "middle", 1))
    b.append(t(195, 794, "Next challenge in 6h 12m", 11, MUTED, 500, "middle"))
    return frame("".join(b), "Daily result")


SCREENS = [("01-home", s_home), ("02-modes", s_modes), ("03-run", s_run),
           ("04-result", s_result), ("05-stats", s_stats), ("06-daily", s_share)]

here = os.path.dirname(os.path.abspath(__file__))
inner = []
for i, (name, fn) in enumerate(SCREENS):
    svg = fn()
    open(os.path.join(here, f"screen-{name}.svg"), "w").write(svg)
    body = svg.split(">", 1)[1].rsplit("</svg>", 1)[0]
    x = 60 + (i % 3) * (W + 60)
    y = 120 + (i // 3) * (H + 130)
    inner.append(f'<g transform="translate({x},{y})">'
                 f'<rect x="-10" y="-10" width="{W+20}" height="{H+20}" rx="56" fill="#000" opacity="0.6"/>'
                 f'<svg width="{W}" height="{H}" viewBox="0 0 {W} {H}">{body}</svg>'
                 f'<text x="{W/2}" y="{H+44}" font-family="{F}" font-size="18" font-weight="700" '
                 f'fill="{MUTED}" text-anchor="middle" letter-spacing="1.4">'
                 f'{name.split("-",1)[1].upper()}</text></g>')

SW = 60 + 3 * (W + 60)
SH = 120 + 2 * (H + 130) + 40
sheet = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{SW}" height="{SH}" viewBox="0 0 {SW} {SH}">'
         f'<rect width="{SW}" height="{SH}" fill="#000000"/>'
         + mark(70, 64, 20) +
         f'<text x="104" y="74" font-family="{F}" font-size="30" font-weight="800" fill="{WHITE}" '
         f'letter-spacing="1.6">FLICKSHOT</text>'
         f'<text x="{SW-60}" y="74" font-family="{F}" font-size="16" font-weight="600" fill="{MUTED}" '
         f'text-anchor="end">GoApps Lab · Aim Trainer · screen mockups</text>'
         + "".join(inner) + '</svg>')
open(os.path.join(here, "sheet.svg"), "w").write(sheet)
print("written:", len(SCREENS) + 1, "files")
