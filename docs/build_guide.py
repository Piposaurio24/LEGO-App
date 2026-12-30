"""Build docs/BrickFinder_project_guide.pdf, the project guide.

    pip install -r docs/requirements.txt
    python docs/build_guide.py

Draws the figures into docs/figures/ first. Rerun it when the project moves on:
update STAGES (step status as on the whiteboard, notes), NEXT_ACTIONS and anything
in the sections that changed. The look follows the SWMM Stormwater Model guide.
"""

from __future__ import annotations

import csv
from datetime import date
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, FancyBboxPatch, Rectangle
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import inch
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Flowable,
    Image,
    KeepTogether,
    ListFlowable,
    ListItem,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.platypus.tableofcontents import TableOfContents

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "BrickFinder_project_guide.pdf"
FIG_DIR = ROOT / "docs" / "figures"
FIG_SCREENS = FIG_DIR / "guide_screens.png"
FIG_PARTS = FIG_DIR / "guide_top_parts.png"
REPO = "https://github.com/Piposaurio24/LEGO-App"
BOARD = "https://claude.ai/artifact/6HRY1MmetvdzzqMii4dndi"

INK = colors.HexColor("#191919")
INK_2 = colors.HexColor("#666666")
RULE = colors.HexColor("#e7e7e7")
ACCENT = colors.HexColor("#257de0")
TINT = colors.HexColor("#f3f7fd")
PLANNED = colors.HexColor("#b5b5b5")

# --- figures ---------------------------------------------------------------


def _aspect(path: Path) -> float:
    """Height over width of an image file, to place it in the guide undistorted."""
    rows, cols = plt.imread(str(path)).shape[:2]
    return rows / cols


def _box(ax, x, y, w, h, fc, ec="none", r=1.2, **kw):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={r}", fc=fc, ec=ec, **kw))


def draw_screens_figure() -> None:
    """The three main screens, drawn from the code's layout. A drawing, not screenshots."""
    blue, pale, ink, grey = "#208AEF", "#F0F0F3", "#191919", "#60646C"
    fig, axes = plt.subplots(1, 3, figsize=(7.4, 4.9), dpi=220)
    for ax, title in zip(axes, ("1. My sets", "2. Checklist", "3. Find it"), strict=True):
        ax.set_xlim(-1, 51)
        ax.set_ylim(-1, 101)
        ax.axis("off")
        ax.set_title(title, fontsize=10, fontweight="bold", color=ink, pad=3)
        _box(ax, 0, 0, 50, 100, "#ffffff", "#999999", r=5, lw=1.2)

    def t(ax, x, y, s, size=6.4, c=ink, **kw):
        ax.text(x, y, s, fontsize=size, color=c, va="center", **kw)

    a = axes[0]
    _box(a, 4, 66, 42, 28, pale, r=2.5)
    t(a, 7, 90, "Set number", fontweight="bold")
    _box(a, 7, 80, 36, 7, "#ffffff")
    t(a, 9, 83.4, "e.g. 31058", c=grey)
    _box(a, 7, 70, 36, 7.5, blue)
    t(a, 25, 73.6, "Find parts", c="#ffffff", ha="center", fontweight="bold")
    _box(a, 4, 54, 42, 9, "#ffffff", blue, r=2, lw=0.9)
    t(a, 25, 58.5, "Scan box barcode", 5.8, blue, ha="center", fontweight="bold")
    t(a, 5, 49, "Saved", fontweight="bold")
    for y, name, sub, f in ((34, "Pet Accessories Van", "42678-1", 0.55), (20, "Music Decor Piano", "31392-1", 0.2)):
        _box(a, 4, y, 42, 12, pale, r=2)
        _box(a, 6, y + 2, 9, 8, "#ffffff")
        t(a, 17, y + 9, name, 5.8)
        t(a, 17, y + 5.5, sub, 5.4, grey)
        a.add_patch(Rectangle((17, y + 2), 26, 1.2, color="#E0E1E6"))
        a.add_patch(Rectangle((17, y + 2), 26 * f, 1.2, color=blue))
    _box(a, 4, 7, 42, 9, "#ffffff", blue, r=2, lw=0.9)
    t(a, 25, 11.5, "Sort several sets together", 5.8, blue, ha="center", fontweight="bold")

    b = axes[1]
    t(b, 5, 93, "126 / 229", 10, fontweight="bold")
    t(b, 5, 88.5, "pieces found", 5.6, grey)
    b.add_patch(Rectangle((5, 84.5), 40, 1.4, color="#E0E1E6"))
    b.add_patch(Rectangle((5, 84.5), 22, 1.4, color=blue))
    for x, w, s, on in ((5, 19, "Missing | All", 0), (26, 19.5, "Colour | Type", 0)):
        _box(b, x, 75.5, w, 6.5, pale)
        t(b, x + w / 2, 78.7, s, 5.6, ha="center")
    for x, w, s, on in ((5, 16, "All colours", 1), (22, 11, "Red 4", 0), (34, 12, "Blue 7", 0)):
        _box(b, x, 66.5, w, 6, blue if on else pale, r=2.8)
        t(b, x + w / 2, 69.5, s, 5.4, "#ffffff" if on else ink, ha="center")
    rows = [("Plate 1 x 2", "Red", "#C91A09", "1/4"), ("Brick 1 x 1", "Blue", "#0055BF", "0/2"),
            ("Tile 1 x 4", "Blue", "#0055BF", "3/5"), ("Plate 2 x 4", "Yellow", "#F2CD37", "0/1")]
    for i, (n, c, h, q) in enumerate(rows):
        y = 52 - i * 14.5
        _box(b, 3, y, 44, 12, pale, r=2)
        _box(b, 5, y + 2, 8, 8, "#ffffff")
        b.add_patch(Rectangle((6.5, y + 4.5), 5, 3, color=h))
        t(b, 15, y + 8, n, 5.8)
        b.add_patch(Circle((16, y + 4), 1, color=h))
        t(b, 18, y + 4, c, 5.3, grey)
        t(b, 29.5, y + 6, q, 5.8, fontweight="bold")
        for x, s, fc, tc in ((38, "\u2212", "#E0E1E6", ink), (43.6, "+", blue, "#ffffff")):
            b.add_patch(Circle((x, y + 6), 2.4, color=fc))
            t(b, x, y + 6, s, 7, tc, ha="center")

    c = axes[2]
    _box(c, 4, 80, 42, 15, pale, r=2.5)
    _box(c, 6, 82, 11, 11, "#ffffff")
    c.add_patch(Rectangle((8, 86), 7, 3.5, color="#C91A09"))
    t(c, 19, 91.5, "Looking for", 5.4, grey)
    t(c, 19, 87.5, "Plate 1 x 2", 6.2, fontweight="bold")
    t(c, 19, 83.7, "Red \u00b7 need 4", 5.4, grey)
    _box(c, 4, 34, 42, 43, "#3b3f45", r=3)
    pile = [(8, 40, 7, 4, "#0055BF", 12), (19, 38, 6, 4, "#F2CD37", -20), (32, 41, 7, 3.5, "#C91A09", 15),
            (10, 53, 6, 3.5, "#C91A09", -8), (24, 50, 8, 4, "#237841", 25), (36, 55, 5, 5, "#F4F4F4", 10),
            (17, 62, 7, 4, "#0055BF", -30), (31, 63, 6, 4, "#F2CD37", 5)]
    for x, y, w, h, col, ang in pile:
        c.add_patch(Rectangle((x, y), w, h, angle=ang, color=col))
    for x, y in ((29.5, 39.5), (8.5, 50.5)):
        c.add_patch(Rectangle((x, y), 10.5, 8, fill=False, ec="#7CFC9A", lw=1.4, ls=(0, (3, 2))))
    t(c, 25, 73.5, "Look for Red", 5.6, "#ffffff", ha="center")
    t(c, 25, 24.5, "\u2212     1 / 4     +", 9, ha="center", fontweight="bold")
    _box(c, 4, 9, 42, 8.5, blue)
    t(c, 25, 13.2, "Mark all found", c="#ffffff", ha="center", fontweight="bold")
    fig.tight_layout(w_pad=0.8)
    fig.savefig(FIG_SCREENS)
    plt.close(fig)


def draw_parts_figure() -> None:
    """The commonest parts, and how much of each test set the top 50 cover."""
    with open(ROOT / "data" / "top50_parts.csv", encoding="utf-8") as f:
        parts = list(csv.DictReader(f))[:15]
    fig, (a, b) = plt.subplots(1, 2, figsize=(7.4, 3.5), dpi=220, width_ratios=[1.35, 1])
    names = [p["name"].split(" (")[0].split(" [")[0].replace(" with Groove and Inside Stud Holder", "") for p in parts]
    names = [n if len(n) < 36 else n[:34] + "\u2026" for n in names]
    vals = [int(p["sets_2022_2026"]) for p in parts]
    a.barh(names[::-1], vals[::-1], color="#257de0", height=0.66)
    for i, v in enumerate(vals[::-1]):
        a.text(v + 30, i, f"{v:,}", va="center", fontsize=6.5, color="#666666")
    a.set_xlim(0, 2900)
    a.set_title("Sets that contain the part (of 4,089)", fontsize=8.5, fontweight="bold", loc="left")
    sets = [("Pet Accessories Van\n229 pieces", 53), ("Music Decor Piano\n485 pieces", 60), ("Creative Bricks\n820 pieces", 94)]
    b.barh([s for s, _ in sets][::-1], [100] * 3, color="#ececec", height=0.45)
    b.barh([s for s, _ in sets][::-1], [v for _, v in sets][::-1], color="#257de0", height=0.45)
    for i, (_, v) in enumerate(sets[::-1]):
        b.text(v - 3, i, f"{v}%", va="center", ha="right", fontsize=8, color="#ffffff", fontweight="bold")
    b.set_title("Pieces the top 50 cover", fontsize=8.5, fontweight="bold", loc="left")
    for ax in (a, b):
        for side in ax.spines.values():
            side.set_visible(False)
        ax.set_xticks([])
        ax.tick_params(length=0, labelsize=7, colors="#191919")
    fig.tight_layout(w_pad=1.2)
    fig.savefig(FIG_PARTS)
    plt.close(fig)


# --- fonts and styles ------------------------------------------------------


def _register_fonts() -> tuple[str, str, str]:
    fonts = Path("C:/Windows/Fonts")
    faces = {"Sans": "segoeui.ttf", "Sans-Bold": "segoeuib.ttf", "Sans-Italic": "segoeuii.ttf"}
    if all((fonts / f).exists() for f in faces.values()):
        for name, f in faces.items():
            pdfmetrics.registerFont(TTFont(name, str(fonts / f)))
        pdfmetrics.registerFontFamily(
            "Sans", normal="Sans", bold="Sans-Bold", italic="Sans-Italic", boldItalic="Sans-Bold"
        )
        return "Sans", "Sans-Bold", "Sans-Italic"
    return "Helvetica", "Helvetica-Bold", "Helvetica-Oblique"


REG, BOLD, ITAL = _register_fonts()

S = {
    "title": ParagraphStyle("title", fontName=BOLD, fontSize=26, leading=32, textColor=INK, spaceAfter=10),
    "subtitle": ParagraphStyle("subtitle", fontName=REG, fontSize=13, leading=18, textColor=INK_2, spaceAfter=4),
    "h1": ParagraphStyle(
        keepWithNext=1, name="h1", fontName=BOLD, fontSize=17, leading=22, textColor=INK, spaceBefore=6, spaceAfter=8
    ),
    "h2": ParagraphStyle(
        "h2", fontName=BOLD, fontSize=12.5, leading=17, textColor=INK, spaceBefore=10, spaceAfter=4, keepWithNext=1
    ),
    "stage": ParagraphStyle(
        "stage", fontName=BOLD, fontSize=14, leading=19, textColor=INK, spaceBefore=14, spaceAfter=8
    ),
    "body": ParagraphStyle("body", fontName=REG, fontSize=10.5, leading=15, textColor=INK, spaceAfter=6),
    "small": ParagraphStyle("small", fontName=REG, fontSize=9, leading=12.5, textColor=INK_2, spaceAfter=4),
    "cell": ParagraphStyle("cell", fontName=REG, fontSize=9, leading=12, textColor=INK),
    "cellb": ParagraphStyle("cellb", fontName=BOLD, fontSize=9, leading=12, textColor=INK),
    "box": ParagraphStyle("box", fontName=REG, fontSize=8.3, leading=10.5, textColor=INK, alignment=TA_CENTER),
    "boxb": ParagraphStyle("boxb", fontName=BOLD, fontSize=9.3, leading=12, textColor=INK, alignment=TA_CENTER),
    "eq": ParagraphStyle("eq", fontName=REG, fontSize=10.5, leading=16, textColor=INK, leftIndent=24, spaceAfter=6),
    "code": ParagraphStyle(
        "code",
        fontName="Courier",
        fontSize=8.8,
        leading=12,
        textColor=INK,
        leftIndent=8,
        backColor=colors.HexColor("#f5f5f5"),
        borderPadding=(6, 6, 6, 6),
        spaceBefore=4,
        spaceAfter=10,
    ),
}


INDEX_LEVEL = {"h1": 0, "h2": 1, "step": 1}


class Heading(Paragraph):
    """A heading that adds itself to the contents page and to the PDF viewer's bookmarks when it is drawn."""

    def __init__(self, text: str, style: str):
        super().__init__(text, S["h2" if style == "step" else style])
        self.level = INDEX_LEVEL[style]
        self.entry = text

    def draw(self) -> None:
        key = "".join(c if c.isalnum() else "-" for c in self.entry)
        self.canv.bookmarkHorizontal(key, 0, self.height + 12)
        self.canv.addOutlineEntry(self.entry, key, self.level, closed=self.level > 0)
        self.canv._doctemplate.notify("TOCEntry", (self.level, self.entry, self.canv.getPageNumber(), key))
        super().draw()


def P(text: str, style: str = "body") -> Paragraph:
    return Heading(text, style) if style in INDEX_LEVEL else Paragraph(text, S[style])


def contents() -> list:
    """The clickable index. Its page numbers come from the headings, so the guide is built more than once."""
    toc = TableOfContents()
    toc.dotsMinLevel = 0
    toc.tableStyle = TableStyle(
        [(f"{side}PADDING", (0, 0), (-1, -1), 0) for side in ("LEFT", "RIGHT", "TOP", "BOTTOM")]
    )
    toc.levelStyles = [
        ParagraphStyle("toc0", fontName=BOLD, fontSize=10.5, leading=14, textColor=INK, spaceBefore=6),
        ParagraphStyle("toc1", fontName=REG, fontSize=9.5, leading=14.5, textColor=INK, leftIndent=14),
        ParagraphStyle("toc2", fontName=REG, fontSize=9.5, leading=14.5, textColor=INK_2, leftIndent=28),
    ]
    return [Anchor(), Paragraph("Contents", S["h1"]), P("Click a line to go to it.", "small"), toc, PageBreak()]


class Anchor(Flowable):
    """Marks the contents page, for the link at the foot of every page."""

    def wrap(self, *_) -> tuple[float, float]:
        return 0, 0

    def draw(self) -> None:
        self.canv.bookmarkHorizontal("contents", 0, 40)
        self.canv.addOutlineEntry("Contents", "contents", 0)


def code(text: str) -> str:
    return f"<font face='Courier'>{text}</font>"


def bullets(items: list[str], style: str = "body") -> ListFlowable:
    return ListFlowable(
        [ListItem(P(i, style), leftIndent=12, bulletColor=INK_2) for i in items],
        bulletType="bullet",
        start="•",
        leftIndent=12,
        bulletFontName=REG,
        bulletFontSize=9,
    )


def table(rows: list[list[str]], widths: list[float], header: bool = True) -> Table:
    data = [[P(c, "cellb" if (header and r == 0) else "cell") for c in row] for r, row in enumerate(rows)]
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    style = [
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBELOW", (0, 0), (-1, -1), 0.5, RULE),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
    ]
    if header:
        style += [("LINEBELOW", (0, 0), (-1, 0), 1, INK_2)]
    t.setStyle(TableStyle(style))
    return t


def callout(text: str) -> Table:
    t = Table([[P(text, "body")]], colWidths=[6.5 * inch])
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), TINT),
                ("LINEBEFORE", (0, 0), (0, -1), 3, ACCENT),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return t


STATUS = {
    "done": ("Done", ACCENT, "#257de0"),
    "progress": ("In progress", colors.HexColor("#8fbaf0"), "#257de0"),
    "planned": ("Planned", PLANNED, "#888888"),
}


def step(number: int, title: str, status: str, what: str, details: list[str]) -> list:
    label, badge, label_color = STATUS[status]
    head = Table(
        [
            [
                P(f"<font color='#ffffff'><b>{number}</b></font>", "boxb"),
                Heading(f"Stage {number} · {title}", "step"),
                P(f"<font color='{label_color}'>{label}</font>", "small"),
            ]
        ],
        colWidths=[0.36 * inch, 5.29 * inch, 0.85 * inch],
    )
    head.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, 0), badge),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (1, 0), (1, 0), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 2),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
            ]
        )
    )
    return [KeepTogether([head, Spacer(1, 4), P(what), bullets(details)]), Spacer(1, 6)]


def checkpoint(title: str, items: list[str], status: str) -> list:
    """A stage's gray checkpoint: what should be true before it is finished."""
    body = [P(f"<b>{title}</b>", "cell"), bullets(items, "cell"), P(status, "small")]
    t = Table([[body]], colWidths=[6.5 * inch])
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f2f2f2")),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    return [KeepTogether([t]), Spacer(1, 14)]


def listing(text: str) -> Paragraph:
    """A code block; keeps line breaks and indentation."""
    safe = text.strip("\n").replace("&", "&amp;").replace("<", "&lt;").replace(" ", "&nbsp;").replace("\n", "<br/>")
    return Paragraph(safe, S["code"])


def flow_diagram() -> Table:
    boxes = [  # (name, description, built yet?)
        ("Set number", "Typed, or<br/>scanned", True),
        ("Fetch", "Our server:<br/>set + parts", True),
        ("Parse", "One line per<br/>part + colour", True),
        ("Save", "On the phone,<br/>works offline", True),
        ("Checklist", "Tick off what<br/>you find", True),
        ("Spot it", "Camera boxes<br/>the part", False),
    ]
    row = []
    for i, (name, desc, _) in enumerate(boxes):
        row.append([P(name, "boxb"), P(desc, "box")])
        if i < len(boxes) - 1:
            row.append(P("<font size='14' color='#666666'>→</font>", "boxb"))
    widths = [0.2 * inch if i % 2 else 0.92 * inch for i in range(len(row))]
    t = Table([row], colWidths=widths, rowHeights=[0.8 * inch])
    style = [
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 2),
        ("RIGHTPADDING", (0, 0), (-1, -1), 2),
    ]
    for j, (_, _, built) in enumerate(boxes):
        i = 2 * j
        style += [
            ("BOX", (i, 0), (i, 0), 1.2 if built else 0.8, ACCENT if built else INK_2),
            ("BACKGROUND", (i, 0), (i, 0), TINT if built else colors.HexColor("#fafafa")),
        ]
    t.setStyle(TableStyle(style))
    return t


def _footer(canvas, doc):
    canvas.saveState()
    canvas.setFont(REG, 8.5)
    canvas.setFillColor(INK_2)
    canvas.drawString(inch, 0.6 * inch, "BrickFinder · project guide")
    canvas.drawRightString(letter[0] - inch, 0.6 * inch, f"Page {doc.page}")
    if doc.page > 1:
        canvas.setFillColor(ACCENT)
        canvas.drawCentredString(letter[0] / 2, 0.6 * inch, "Contents")
        box = (letter[0] / 2 - 30, 0.6 * inch - 6, letter[0] / 2 + 30, 0.6 * inch + 12)
        canvas.linkAbsolute("Contents", "contents", box)
    canvas.restoreState()


# --- the build log -----------------------------------------------------------
# The whiteboard's 54 steps in 8 stages, with the same numbers. Step: (name, status, note).
# Status is the post-it's colour: "done" (green), "testing" (blue: built, needs a phone
# test), "todo" (yellow). Checkpoints are the board's gray post-its. Change both together.

STEP_STATUS = {
    "done": ("Done", "#257de0"),
    "testing": ("Phone test", "#257de0"),
    "todo": ("To do", "#888888"),
}

STAGES = [
    {
        "title": "Setup and research",
        "status": "done",
        "what": "Create the app, get access to the parts data, and find out whether the idea is feasible before building it.",
        "steps": [
            ("Project and repo", "done", "Expo and TypeScript, iPhone first. Keys kept out of Git."),
            ("Study Brickognize", "done", "It names one loose part per photo. See docs/research/brickognize.md."),
            ("Test sets and top 50 parts", "done", "42678, 31392 and 11045; data/top50_parts.csv."),
            ("Rebrickable key and test call", "done", "All three test sets load in about 2 seconds."),
            ("Supabase project", "done", "Created. In use since step 11."),
            ("App running on your phone", "done", "Tested on an iPhone with Expo Go on December 24, 2026."),
            ("Clean up and merge to main", "done", "README, automatic checks, LICENSE. README screenshots to come."),
        ],
        "details": [
            "<b>Finding:</b> Brickognize can't find a chosen part in a pile, so BrickFinder needs its own model.",
            "<b>Finding:</b> a 2023 paper on the same problem trained on computer-made pictures plus only 20 real photos "
            "and got 91% on messy real photos. Real photos alone gave 4%. This shapes stage 4.",
            "<b>Finding:</b> the piece count on the box can differ from the parts list (237 against 229 for the van), so the "
            "app always shows the parts list's own total.",
            "<b>Pitfall:</b> Rebrickable allows about one request a second, and can block an address that ignores its “slow down” replies.",
        ],
        "checkpoint": [
            "The app opens on your own phone",
            "main holds the real app, and CI is green on it",
            "A stranger can run it from the README",
        ],
        "stands": "all seven steps are done. main holds the real app, and the checks pass on GitHub.",
    },
    {
        "title": "Set registry",
        "status": "done",
        "what": "Turn the number or barcode on a box into a full parts list, and keep it on the phone.",
        "steps": [
            ("Type a set number", "done", "Accepts 42678, 42678-1 and stray spaces."),
            ("Parts list download and errors", "done", "One line per part and colour; a clear message for each error."),
            ("Saved sets, offline", "done", "A set is downloaded once. Long press removes it."),
            ("Hide the Rebrickable key", "done", "A Supabase function holds the key. A search of the built app finds no key."),
            ("Barcode table from Brickset", "done", "18,181 barcodes for 11,817 sets, from 2000 on."),
            ("Barcode scan screen", "done", "Opens the set. If the barcode is unknown, it offers typing."),
        ],
        "details": [
            "<b>Finding:</b> a box barcode does not contain the set number, and Rebrickable has no barcode field. "
            "Brickset has both, but can't be searched by barcode, so its table has to be copied.",
            "<b>Finding:</b> 60–74% of Brickset's entries from 2008 to 2024 have a barcode, and fewer before that. All figures "
            "of a surprise minifigure series share one.",
            "<b>Before launch:</b> get Brickset's written OK. Its page welcomes phone apps but doesn't mention keeping a copy.",
            "<b>Bonus of step 11:</b> each list is kept in Supabase too, so a set is fetched once for all users. In the live test, a set took 3 to 5 seconds the first time and under 1 second after that.",
            "<b>New key:</b> the server uses a new Rebrickable key. Delete the old one, which was in test builds.",
            "<b>Fallback:</b> typing the number always works, so a missing barcode never blocks anyone.",
            "<b>Shared barcodes:</b> a few belong to several sets. The app then asks which one is yours.",
        ],
        "checkpoint": [
            "3 test boxes scan to the right set, or fall back to typing",
            "No secret key inside the app",
            "Every saved set opens in airplane mode",
        ],
        "stands": "confirmed on December 25, 2026, with barcode pictures from the web. Of two LEGO barcodes, one opened the right set and one wasn't recognised. Another product wasn't recognised either, as it should be. A real box is still to be tried.",
    },
    {
        "title": "Checklist and extras",
        "status": "done",
        "what": "The working heart of today's app: a list of what the build needs, ticked off piece by piece.",
        "steps": [
            ("Checklist and counters", "done", "+ and − on every row, never above what is needed."),
            ("Filter and sort", "done", "Missing or all, one colour, by colour or type."),
            ("Progress is never lost", "done", "Every tap is saved in SQLite."),
            ("“Can't find it?” screen", "done", "Tapping a row opens Find it."),
            ("Several sets at once", "done", "One list for a mixed pile."),
            ("Spanish and colour-blind mode", "done", "Letter codes on colours, finished lines struck through."),
            ("First-run intro", "done", "Three cards, which can be skipped."),
        ],
        "details": [
            "<b>Decided:</b> counts live in SQLite, because they change on every tap. Set lists change rarely and stay in "
            "simpler storage.",
            "<b>Pitfall handled:</b> with quick taps, an older save finishing late could overwrite a newer count. The app "
            "ignores reloads while its own saves are still under way.",
            "<b>Part and colour names stay in English</b> in the Spanish version, because they come from Rebrickable.",
            "<b>Pitfall handled:</b> iPhones discard saved pictures not seen for a week. The app refreshes them each time a set is opened.",
        ],
        "checkpoint": [
            "Every blue step in stages 1–3 tried on a real phone",
            "Each bug found has an issue or a fix",
            "One full small set sorted with the app",
        ],
        "stands": "all seven steps are built and tested on an iPhone.",
    },
    {
        "title": "Pictures to train the camera",
        "status": "progress",
        "what": "Make the labelled pictures the model will learn from.",
        "steps": [
            ("Choose the model", "done", "RF-DETR Nano. See docs/decisions.md."),
            ("Class list", "done", "50 shapes, 75 part numbers. See docs/research/class-list.md."),
            ("Render script", "done", "LDraw bricks in Blender. Pilot of 200 pictures. See ml/render/README.md."),
            ("Render the full set, varied", "done", "20,000 pictures, 744,208 boxes. See ml/render/README.md."),
            ("Photo setup and pile photos", "todo", "20 real photos for training and 30 for testing only."),
            ("Label the real photos", "todo", "A box around every brick: about 2,000 boxes."),
            ("Split and version the data", "todo", "The 30 test photos are never used for training."),
        ],
        "details": [
            "<b>Decided:</b> RF-DETR Nano, because its Apache 2.0 licence allows any kind of app, free or paid. YOLO26 Nano is about ten times "
            "smaller, but its AGPL licence would cover the whole project unless we bought another one.",
            "<b>Finding:</b> the makers of the phone library measured this model at 8 ms a picture on an iPhone 17 and 14 ms on a "
            "2022 iPhone SE. On Android it took 153 to 567 ms, so Android may be too slow.",
            "<b>Pitfall:</b> at the model's normal picture size, a 1x1 brick is only about 8 pixels wide when the photo covers 40 cm. "
            "Step 28 tried a larger size, 640 pixels, and it was clearly better.",
            "<b>Decided:</b> 50 shapes, whatever the colour. Colour is checked separately (step 32), which keeps the model at "
            "50 classes instead of thousands.",
            "<b>Finding:</b> from straight above, a brick and a plate of the same size look identical. The pictures need tilted views, "
            "and the app should ask people to tilt the phone.",
            "<b>Finding:</b> set 11045 is 94% top-50 parts, but only 5 of the 50 shapes. With 42678 and 31392 the photos would cover 41.",
            "<b>Finding:</b> the 20,000 pictures hold 14,393 to 15,264 boxes for each shape, and the 20 checked by eye were right. "
            "They took about 0.8 seconds each on a laptop, instead of 3.4 in the pilot.",
            "<b>Pitfall:</b> a USB stick formatted as FAT32 holds only about 32,000 of these files in one folder. The labels have their own "
            "folder for that reason.",
        ],
        "checkpoint": [
            "20 random renders and 20 real labels checked by eye",
            "Every class has 500+ boxes in training",
            "The 30 test photos are locked away",
            "Model and licence written down",
        ],
        "stands": "the model and the 50 shapes are chosen, and the script that makes the pictures works. The photos wait for real bricks: there are none at hand yet.",
    },
    {
        "title": "Train and measure the model",
        "status": "progress",
        "what": "Teach a model to find those parts, and measure how well it does.",
        "steps": [
            ("First training run", "done", "All 50 shapes: mAP50 of 0.902 on renders. See ml/train/README.md."),
            ("Score each part", "todo", "On the 30 real photos, with the colour check and the spotting. Target: mAP50 of 0.85 on easy ones."),
            ("Fix look-alike parts", "done", "Uses the set's own list. Tested on renders. See ml/shapes/README.md."),
            ("Piles that overlap", "todo", "The biggest risk. Measure it early."),
            ("Colour check", "done", "91.5% right on renders, not on the phone yet. See ml/colour/README.md."),
            ("Export for the phone", "todo", "Target: under 200 ms a picture."),
            ("Plan B: run it on a server", "todo", "Only if the phone is too slow."),
        ],
        "details": [
            "<b>Finding:</b> the first model learned all 50 shapes from 18,000 rendered pictures, in 4 hours 20 minutes on a laptop. "
            "On renders it had never seen, it found 83% of the bricks with the right name and 10% with a wrong one, and missed 7%.",
            "<b>Finding:</b> 1x1 shapes are the hardest, and shapes that differ in one detail, such as a stud on the side. "
            "Some bricks get two boxes, so the app should keep only the most confident one.",
            "<b>Finding:</b> in a real set, one shape comes in 2.2 colours on average, and half of the shapes in only one. "
            "So the colour check chooses between a few colours, not between all of LEGO's.",
            "<b>Finding:</b> a white brick under a warm lamp looks tan. The colour check works out the light from all the bricks in "
            "the photo together: under a strong warm tint it gets 84% right, against 70% when it judges each brick alone.",
            "<b>Pitfall:</b> scores on renders say little about real bricks. The 30 test photos decide (step 29).",
            "<b>Look-alikes:</b> the app uses the set's own list. If the set has a 1x6 but no 1x8, there is nothing to confuse. "
            "On renders, solid boxes on a look-alike fell from 7.2 to 2.8 per 100 bricks. Small details, such as a stud on the side, are still hard.",
            "<b>Overlap:</b> the paper left overlapping bricks out, so expect lower scores. The promise may have to be “finds "
            "pieces spread on a table”, not “finds anything in a bucket”.",
            "<b>On the phone first:</b> it works offline and keeps pictures private.",
        ],
        "checkpoint": [
            "Score table for 50 parts on real photos, in the repository",
            "0.85+ on easy photos, or a written reason why not",
            "The model runs on your phone, or plan B is chosen",
        ],
        "stands": "the first model, the look-alike rule and the colour check do well on renders. None of them has seen a real brick yet: that waits for the test photos.",
    },
    {
        "title": "Camera finder",
        "status": "progress",
        "what": "The core feature: point the phone at the pile and see a box around the part.",
        "steps": [
            ("Live camera view", "done", "Preview, light, permission and error handling."),
            ("Leave Expo Go: development build", "todo", "Needed to run a model. Paid Apple account for iPhone."),
            ("Run the model on camera frames", "todo", "About two pictures a second to start."),
            ("Show only the wanted part", "testing", "Built, but not in the camera yet. See ml/spotting/README.md."),
            ("Draw the boxes", "todo", "Dashed when it is only a “maybe”."),
            ("Found it: vibration and mark", "todo", "Count it without leaving the camera."),
            ("Tips when it can't see well", "todo", "Too dark, too far, blurry, or nothing found."),
        ],
        "details": [
            f"<b>Where it goes:</b> {code('src/components/live-camera.tsx')} is where detection will plug in. The camera package "
            "changes there (VisionCamera instead of expo-camera).",
            "<b>Start step 36 early:</b> approval of an Apple developer account can take days.",
            "<b>Finding:</b> shape and colour help each other. If only the 1x8 comes in blue, a blue brick can't be the 1x6. On renders, "
            "77% of the wanted bricks get a solid box and 13% a dashed one, and 97.8% of the solid boxes are on the right part.",
            "<b>Only 50 shapes are supported,</b> so the Find it screen says when the camera won't be able to box a part.",
        ],
        "checkpoint": [
            "Find 10 different parts from the class list on a table, on your phone",
            "8 of 10 boxed within 10 seconds",
            "No crash in 10 minutes of scanning",
            "“Coming soon” texts removed",
        ],
        "stands": "the camera view works on the phone, and the rules that pick out the wanted part are built. Nothing is detected yet: the model isn't on the phone.",
    },
    {
        "title": "Beta test",
        "status": "planned",
        "what": "Put it in other people's hands and learn from what happens.",
        "steps": [
            ("Speed and battery", "todo", "Target: under 5% battery for 10 minutes of scanning."),
            ("Name, trademark and data terms", "todo", "“LEGO” can't be in the name. Read every source's terms."),
            ("Icon, privacy and crash reports", "todo", "The main icon is still Expo's default."),
            ("iPhone beta: TestFlight", "todo", "Apple's beta channel."),
            ("Android beta: Google Play", "todo", "12 testers for 14 days before a new account can publish."),
            ("Testers and time-to-find", "todo", "5 parts by eye, then 5 with the app, both timed."),
            ("Fix the top problems", "todo", "Crashes and lost progress first."),
        ],
        "details": [
            "<b>Start Google's 14 days early.</b> They can run while bugs are being fixed.",
            "<b>Time-to-find is the headline number.</b> Target: at least 30% faster with the app.",
            f"<b>In the code, still missing for this:</b> a build configuration ({code('eas.json')}) and an Android package name in {code('app.json')}.",
        ],
        "checkpoint": [
            "10+ people finished a session",
            "99%+ of sessions without a crash",
            "Time-to-find measured with real numbers",
            "Google's 14 days completed",
        ],
        "stands": "not started.",
    },
    {
        "title": "Launch and portfolio",
        "status": "planned",
        "what": "Publish the app, and tell the story of how it was made.",
        "steps": [
            ("Free or paid?", "todo", "Your decision. Launching free is recommended."),
            ("Store page", "todo", "Screenshots, a short video and honest limits, in two languages."),
            ("Public launch", "todo", "Version 1.0.0 on both stores."),
            ("README and case study", "todo", "What worked, what failed, and the measured scores."),
            ("Share it", "todo", "LinkedIn, resume, brick forums."),
            ("Ideas for version 2", "todo", "Not before 1.0 is out."),
        ],
        "details": [
            "<b>Why free:</b> it avoids licence questions with LEGO and the data sources, and it is still a strong portfolio "
            "piece. The earlier plan was one saved set free and a $4.99 Pro unlock.",
        ],
        "checkpoint": [
            "1.0 is public in at least one store",
            "README, video and case study are live",
            "Post and resume line published",
        ],
        "stands": "not started.",
    },
]

NEXT_ACTIONS = [
    "<b>Phone test of step 38:</b> for a minifig piece, Find it should say that the camera won't be able to box it.",
    "<b>Get real bricks</b> for the test photos (step 25). Sets 31392 and 42678 cover the most shapes.",
    "<b>Then:</b> label the photos (step 26), and score the model, the colour check and the spotting on them (step 29).",
]


def step_table(first: int, steps: list[tuple[str, str, str]]) -> Table:
    rows = [["Step", "Status", "Notes"]]
    for n, (name, status, note) in enumerate(steps, first):
        label, color = STEP_STATUS[status]
        rows.append([f"{n}. {name}", f"<font color='{color}'>{label}</font>", note])
    return table(rows, [2.35 * inch, 0.85 * inch, 3.3 * inch])


def progress_table() -> Table:
    rows = [["Stage", "Steps", "Done", "Phone test", "To do"]]
    total, first = dict.fromkeys(STEP_STATUS, 0), 1
    for n, stage in enumerate(STAGES, 1):
        k = {s: sum(1 for st in stage["steps"] if st[1] == s) for s in total}
        last = first + len(stage["steps"]) - 1
        rows.append([f"{n}. {stage['title']}", f"{first}–{last}", *(str(k[s] or "–") for s in total)])
        first = last + 1
        for s in total:
            total[s] += k[s]
    rows.append(["<b>All</b>", f"<b>{first - 1}</b>", *(f"<b>{v}</b>" for v in total.values())])
    return table(rows, [2.9 * inch, 0.9 * inch, 0.9 * inch, 0.9 * inch, 0.9 * inch])


# --- the document ------------------------------------------------------------


def story() -> list:
    all_steps = [st for stage in STAGES for st in stage["steps"]]
    done, testing, todo = (sum(1 for st in all_steps if st[1] == k) for k in ("done", "testing", "todo"))
    to_test = f"{testing} to test on the phone, " if testing else ""
    today = date.today()
    s: list = []

    # Cover
    s += [
        Spacer(1, 0.4 * inch),
        P("BrickFinder", "title"),
        P("A guide to what the app does, why, and how it is built", "subtitle"),
        P(
            f"Status: in progress · {done} of {len(all_steps)} steps done, {to_test}{todo} to do · "
            f"{today:%b} {today.day}, {today.year}",
            "subtitle",
        ),
        P(f"Code: <link href='{REPO}' color='#257de0'>{REPO}</link>", "subtitle"),
        P(f"Plan: <link href='{BOARD}' color='#257de0'>BrickFinder App Board</link> (whiteboard)", "subtitle"),
        Spacer(1, 0.25 * inch),
        Image(str(FIG_SCREENS), width=6.4 * inch, height=6.4 * inch * _aspect(FIG_SCREENS)),
        P(
            "The three main screens, drawn from the app's layout (not screenshots; the counts are made up). Everything "
            "shown works today except the dashed boxes on the pile: spotting the part is still to be built.",
            "small",
        ),
        PageBreak(),
    ]

    s += contents()

    # Where it stands
    s += [
        P("Where the project stands", "h1"),
        callout(
            "<b>Started on December 5, 2026.</b> BrickFinder works today as an offline parts checklist: type a set number "
            "or scan the box, get its parts, tick them off, alone or for several sets at once, in English or Spanish. The camera opens and "
            "shows the pile, but <b>doesn't recognise anything yet</b>. That is the main promise of the app and the largest "
            "piece of work left. A first model finds bricks in rendered pictures, and the app has the rules to pick out the wanted part by shape and colour, but none of this has been tried on real photos or connected to the camera."
        ),
        Spacer(1, 6),
        P("Progress by stage", "h2"),
        progress_table(),
        Spacer(1, 4),
        P(
            "“Phone test” means the step is built and passes its automated tests, but hasn't been confirmed on a real "
            "phone. Every screen built so far was tested on an iPhone, most recently on December 25, 2026. The whiteboard estimates 11–16 more weeks at 15 hours a week.",
            "small",
        ),
        P("What to do next", "h2"),
        bullets(NEXT_ACTIONS),
        P("Decisions made", "h2"),
        bullets(
            [
                "<b>Rebrickable supplies the parts lists.</b> It is free and has every part, colour and picture.",
                "<b>Offline first.</b> A set is downloaded once and then lives on the phone.",
                "<b>The camera model is RF-DETR Nano,</b> for its open licence. The reasons are in docs/decisions.md.",
                "<b>The model learns shapes, not colours.</b> 50 shapes cover 53–94% of the pieces in the test sets.",
                "<b>Computer-made pictures do most of the training,</b> with a small number of real photos.",
                "<b>One codebase for iPhone and Android,</b> with Expo. iPhone comes first.",
            ]
        ),
        PageBreak(),
    ]

    # 1. Objective
    s += [
        P("1. What this project is for", "h1"),
        P(
            "Building an old set from a mixed box of bricks is mostly searching. You know which piece you need. It is "
            "somewhere in the pile, and finding it takes far longer than placing it. BrickFinder answers two questions: "
            "<b>which pieces am I still missing, and where in this pile is the one I need?</b>"
        ),
        bullets(
            [
                "<b>Which pieces?</b> Type the set number or scan the box, and the app lists every part, with its picture, colour and "
                "quantity. Tap + as you find them. <i>This works today.</i>",
                "<b>Where is it?</b> Tap a part you can't find, hold the phone over the pile, and the app draws a box around "
                "it. <i>This is planned.</i>",
            ]
        ),
        P("Who it is for", "h2"),
        P(
            "People rebuilding sets from mixed boxes: parents, collectors, and anyone who bought a second-hand lot. That is "
            "why it can combine several sets into one list, works without internet, and has a colour-blind mode. "
            "Telling colours apart is half the task."
        ),
        P("What finished looks like", "h2"),
        callout(
            "Someone types or scans a set, spreads the pile in one layer, and finds a missing part faster with the camera "
            "than by eye: 8 of 10 parts on a table within 10 seconds. At least 10 testers have used it, version 1.0 is public in at "
            "least one store, and the README, video and case study are linked from your resume and LinkedIn."
        ),
        PageBreak(),
    ]

    # 2. Key terms
    terms = [
        ["Term", "Meaning"],
        ["Set, set number", "A boxed product, such as 42678. Rebrickable adds a version, “-1” for nearly every set: 42678-1."],
        ["Part, part number", "One shape of piece, whatever its colour. Plate 1 x 2 is part 3023."],
        ["Line", "One row of the checklist: one part in one colour, with how many the build needs."],
        ["Manifest", "The app's word for a set's full parts list, cleaned up and ready to show."],
        ["Spare", "An extra small piece packed in the box. The build doesn't need it, so it isn't counted."],
        ["Minifig", "A small figure. Its pieces come in the same bags, so the list includes them."],
        ["Rebrickable", "A free public database of sets and parts. The source of every parts list."],
        ["Brickset", "Another set database. It has the barcodes that Rebrickable lacks."],
        ["API, API key", "A way for programs to ask a service for data; the password that identifies the program asking."],
        ["Expo, React Native", "The tools the app is written with. One codebase in TypeScript becomes an iPhone and an Android app."],
        ["Screen, component, hook", "A page of the app; a reusable piece of a page; a function that gives a page its data."],
        ["SQLite", "A small database inside the phone. Holds the found counts."],
        ["AsyncStorage", "Simple named storage on the phone. Holds the saved sets and the settings."],
        ["Supabase", "A hosted database. It keeps the Rebrickable key, the shared parts lists and the barcode table."],
        ["Object detection", "Finding things in a picture and drawing a box around each one."],
        ["Model, training", "The program that does the detecting; teaching it from labelled pictures."],
        ["RF-DETR, YOLO", "Two families of detection models with versions small enough for a phone. We use RF-DETR Nano."],
        ["Class", "One kind of thing the model can recognise. Here, one part shape."],
        ["Synthetic render", "A picture made by a computer from a 3D model. The computer knows where every brick is, so it needs no labelling by hand."],
        ["LDraw", "A free library of 3D brick models (ldraw.org), by its authors, under CC BY 4.0."],
        ["mAP", "Mean average precision, the usual score for detection. Higher is better."],
        ["ExecuTorch", "The tool that will run the model on the phone, on iPhone and Android."],
        ["Expo Go, development build", "Expo's ready-made app for trying a project; your own version of it, needed once the app has a model."],
        ["EAS, TestFlight", "Expo's service for building the app; Apple's channel for beta testers."],
    ]
    s += [P("2. Terms used in this guide", "h1"), table(terms, [1.75 * inch, 4.75 * inch]), PageBreak()]

    # 3. How it works
    s += [
        P("3. How the app works", "h1"),
        P("A set number goes in on the left and turns into a checklist. Blue boxes are built."),
        Spacer(1, 4),
        flow_diagram(),
        Spacer(1, 10),
        table(
            [
                ["Step", "What happens", "Code (in src/)"],
                ["Set number", "“ 31058 - 1” is tidied into 31058-1. Anything that can't be a set number is refused with a hint.", "app/(home)/index.tsx<br/>lib/parts.ts"],
                ["Barcode", "Instead of typing: the camera reads the box, and our barcode table gives the set number.", "app/(home)/scan.tsx<br/>lib/barcodes.ts"],
                ["Fetch", "One request to our Supabase function. It answers from its own table, or asks Rebrickable and saves the answer.", "lib/set-api.ts"],
                ["Parse", "Repeated rows are merged into one line per part and colour. Spares are kept apart.", "lib/parts.ts"],
                ["Save", "The list is stored on the phone and its pictures are downloaded in the background.", "lib/set-store.ts<br/>lib/offline-images.ts"],
                ["Checklist", "Filter, group, count. Every tap is saved.", "components/checklist-view.tsx<br/>lib/checklist.ts<br/>lib/found-store.ts"],
                ["Spot it", "Today: a live camera view with a light. Planned: boxes on the part.", "components/find-part-view.tsx<br/>components/live-camera.tsx"],
            ],
            [0.95 * inch, 3.35 * inch, 2.2 * inch],
        ),
        Spacer(1, 8),
        P("How the code is organised", "h2"),
        P("The code is in layers, and each layer only uses the ones below it:"),
        bullets(
            [
                f"<b>Screens</b> ({code('src/app/')}) are thin. Each file is a page, and its path is its address. They pick "
                "the data and hand it to a component.",
                f"<b>Components</b> ({code('src/components/')}) draw things. The checklist and Find it are each written once "
                "and shared by the single-set and several-sets screens.",
                f"<b>Hooks</b> ({code('src/hooks/')}) connect the two: they load data, keep it current and report loading or errors.",
                f"<b>Library</b> ({code('src/lib/')}) holds the rules and the storage. The counting and merging rules know "
                "nothing about screens, which makes them easy to test.",
            ]
        ),
        KeepTogether(
            [
                P("The screens", "h2"),
                table(
                    [
                        ["Address", "Screen", "What you can do"],
                        ["/", "My sets", "Type a number, start a scan, reopen or remove a saved set, pick sets to combine"],
                        ["/scan", "Scan box barcode", "Point the camera at the box to open its set, or go back to typing"],
                        ["/set/42678-1", "Checklist", "Count pieces, filter by missing or colour, group by colour or type"],
                        ["/set/42678-1/find", "Find it", "See one part, use the camera, count it or mark all found"],
                        ["/combo?sets=…", "Several sets", "The same checklist for a mixed pile"],
                        ["/combo/find?sets=…", "Find it, several sets", "The same, plus which sets need the part"],
                        ["/settings", "Settings", "Language, colour-blind mode, show the intro again"],
                    ],
                    [1.6 * inch, 1.5 * inch, 3.4 * inch],
                ),
            ]
        ),
        KeepTogether(
            [
                P("The server", "h2"),
                P(
                    f"The Rebrickable key lives in a Supabase function, {code('set-manifest')}, so it is never inside the app. "
                    f"The code is in {code('supabase/functions/set-manifest/')}. For each request, the function:"
                ),
                bullets(
                    [
                        "checks the app's public key and the shape of the set number;",
                        f"looks in the table {code('set_manifests')}, and answers from there if the list is under 30 days old;",
                        "otherwise asks Rebrickable, saves the answer for everyone, and sends it to the app. If Rebrickable fails and "
                        "there is an older list, it sends that one.",
                    ]
                ),
                P(
                    f"Only the function can read or write that table. A second table, {code('set_barcodes')}, says which set a box barcode "
                    f"belongs to. The app can ask it about one barcode at a time ({code('sets_for_barcode')}), but can't list it.",
                    "small",
                ),
            ]
        ),
        P("From Rebrickable's rows to one line", "h2"),
        P(
            "Rebrickable can list the same part several times: once for the build, once as a spare, once inside a minifig. "
            f"{code('parseManifest')} gives every part and colour a key, such as {code('3023:4')} (part 3023 in colour 4), and "
            "adds up the rows that share it. An invented example:"
        ),
        table(
            [
                ["Rebrickable sends", "Quantity", "Spare?", "The checklist shows"],
                ["3023, red", "4", "No", "Plate 1 x 2, red: need 4 (+1 spare)"],
                ["3023, red", "1", "Yes", "Merged into the line above"],
                ["3023, blue", "2", "No", "Plate 1 x 2, blue: need 2"],
                ["3024, red", "1", "Yes", "Nothing: it exists only as a spare"],
            ],
            [1.7 * inch, 0.8 * inch, 0.8 * inch, 3.2 * inch],
        ),
        Spacer(1, 8),
        KeepTogether(
            [
                P("Several sets, one pile", "h2"),
                P(
                    "The combined list adds up what the sets need, but <b>each set keeps its own count</b>. A found piece goes to "
                    "the first set that still needs it. Taking one back removes it from the last set that has one. "
                    f"{code('planFound')} in {code('src/lib/combined.ts')} works this out. Example: set A needs 2 of a part and "
                    "set B needs 3."
                ),
                table(
                    [
                        ["Action", "Set A (needs 2)", "Set B (needs 3)", "Combined list"],
                        ["Start", "0", "0", "0 / 5"],
                        ["Tap + twice", "2", "0", "2 / 5"],
                        ["Tap + again", "2", "1", "3 / 5"],
                        ["Tap −", "2", "0", "2 / 5"],
                        ["Mark all found", "2", "3", "5 / 5"],
                    ],
                    [1.7 * inch, 1.6 * inch, 1.6 * inch, 1.6 * inch],
                ),
                Spacer(1, 4),
                P("So a set opened on its own always shows its own true progress.", "small"),
            ]
        ),
        KeepTogether(
            [
                P("What is stored on the phone", "h2"),
                table(
                    [
                        ["What", "Where", "Details"],
                        ["Parts lists", "AsyncStorage", "One entry a set, plus an index for My sets. Carries a version number, so an older format is downloaded again."],
                        ["Found counts", "SQLite, brickfinder.db", "Table <i>found</i>: set number, part key, count. Zero is stored as no row."],
                        ["Pictures", "Picture cache on disk", "Refreshed each time a set is opened."],
                        ["Settings", "AsyncStorage", "Language, colour-blind mode, intro seen."],
                    ],
                    [1.2 * inch, 1.7 * inch, 3.6 * inch],
                ),
                Spacer(1, 4),
                P("The app sends nothing about the user. It asks our Supabase server for sets and barcodes, and downloads the pictures from Rebrickable.", "small"),
            ]
        ),
        KeepTogether(
            [
                P("What happens on a tap", "h2"),
                P(
                    "1. The number on screen changes at once. 2. The new count is written to SQLite in the background. "
                    "3. The database tells every open screen showing that set, and they reload. So marking a part found on Find it "
                    "updates the checklist behind it. If a save fails, the screen stays right, and only that tap is lost at the next start."
                ),
            ]
        ),
        KeepTogether(
            [
                P("When something goes wrong", "h2"),
                P("The app waits up to 30 seconds for the server. The server spends about 20 seconds at most on Rebrickable, and tries a failed request up to 3 times."),
                table(
                    [
                        ["Problem", "What the app does", "“Try again” button"],
                        ["No such set", "Says to check the number on the box", "No, it wouldn't help"],
                        ["Key missing or refused", "Says so", "No"],
                        ["Too many requests", "The server waits as long as Rebrickable asks, if 5 seconds or less", "Yes"],
                        ["Rebrickable is down", "The server tries again after 1 and 2 seconds", "Yes"],
                        ["No connection", "The app tries again twice, then says so", "Yes"],
                        ["Unreadable answer", "Says something unexpected came back", "Yes"],
                    ],
                    [1.7 * inch, 3.3 * inch, 1.5 * inch],
                ),
            ]
        ),
        KeepTogether(
            [
                P("How spotting a part will work", "h2"),
                P("The model and the rules exist, but they aren't in the camera screen yet. For each picture, about twice a second:"),
                bullets(
                    [
                        "The <b>model</b> finds known shapes and draws a box around each.",
                        "The <b>parts list</b> rules out shapes and colours that aren't in your sets.",
                        "<b>Shape and colour together</b> decide: a solid box for yes, a dashed one for maybe.",
                        "The <b>screen</b> draws what is left over the live picture, and the phone buzzes.",
                    ]
                ),
            ]
        ),
        KeepTogether(
            [
                P("Why 50 parts are enough to start", "h2"),
                Image(str(FIG_PARTS), width=6.5 * inch, height=6.5 * inch * _aspect(FIG_PARTS)),
                P(
                    "Left: the 15 commonest parts in the 4,089 sets of 2022–2026. Right: the share of pieces in each test set that "
                    "are among the top 50. From Rebrickable's public data, December 5, 2026.",
                    "small",
                ),
            ]
        ),
        PageBreak(),
    ]

    # 4. Stages
    s += [
        P("4. The plan, step by step", "h1"),
        P(
            f"The {len(all_steps)} steps, their numbers and the gray checkpoints are those of the whiteboard, which has the full "
            "instructions for each step. Don't leave a stage until its checkpoint is true. This section adds what was "
            "found and decided."
        ),
    ]
    first = 1
    for n, stage in enumerate(STAGES, 1):
        block = step(n, stage["title"], stage["status"], stage["what"], stage["details"])
        head, gap, what, details = block[0]._content
        s += [KeepTogether([head, gap, what, step_table(first, stage["steps"])]), Spacer(1, 8), details, Spacer(1, 6)]
        s += checkpoint(f"Checkpoint {n}", stage["checkpoint"], f"Where it stands: {stage['stands']}")
        first += len(stage["steps"])

    # 5. Running it
    s += [
        PageBreak(),
        P("5. Running it yourself", "h1"),
        P(
            f"You need Node.js, a Supabase project and a free Rebrickable key. Copy {code('.env.example')} to {code('.env')} and fill in "
            f"the two Supabase values. Copy {code('supabase/.env.example')} to {code('supabase/.env')} and paste the Rebrickable key there. "
            "Never put that key in the first file: its values end up inside the app."
        ),
        P("Set up the server, once for each Supabase project. Repeat the last line after changing the function:"),
        listing(
            """
npx supabase login
npx supabase link
npx supabase db push --remote
npx supabase secrets set --env-file supabase/.env
npx supabase functions deploy set-manifest --use-api
"""
        ),
        P("Then run the app and the checks:"),
        listing(
            """
npm install
npx expo start             # then scan the QR code with the phone

npm test                   # 320 automated tests, 1 to 2 minutes
npx tsc --noEmit           # check the types
npx expo lint              # check the style
npx expo-doctor            # check the package versions
npx expo install --fix     # bring packages to the versions Expo expects
"""
        ),
        P(
            f"After changing {code('.env')}, restart {code('npx expo start')}: the values are built into the app. If the phone's "
            "Expo Go app doesn't support this Expo version, make a development build instead."
        ),
        P(
            f"If Expo Go asks you to sign in, run {code('npx expo login')} on the PC, sign in to Expo Go with the same account, and "
            "start again. If the phone can't reach the PC, add "
            f"{code('--tunnel ngrok')} (it needs {code('@expo/ngrok')}). Turn the tunnel off afterwards: anyone with its address can open the app."
        ),
        P("Scripts for the data:"),
        listing(
            """
# try the real Rebrickable service on the three test sets
node --env-file=supabase/.env scripts/check-manifest.mts

# refresh the list of part categories
node --env-file=supabase/.env scripts/gen-part-categories.mts

# get new barcodes from Brickset, about once a week
node --env-file=supabase/.env scripts/sync-barcodes.mts

# rank the commonest parts, from Rebrickable's downloads
python -I scripts/research/analyze_rebrickable.py <folder>

# rebuild this guide
pip install -r docs/requirements.txt
python docs/build_guide.py
"""
        ),
        P("What the tests cover", "h2"),
        P(
            "GitHub runs lint, the typecheck and the tests on every pull request and every push to main. The tests run on a "
            "computer, with a stand-in for the camera and a real SQLite database. They don't replace trying "
            "the app on a phone."
        ),
        table(
            [
                ["Area", "Examples", "Files in __tests__/"],
                ["Rules", "Merging rows, counting, filters, sharing pieces between sets, barcodes", "parts, checklist, combined, barcodes"],
                ["Server", "Every error, retries, the saved table, and the app talking to the function", "rebrickable, set-manifest"],
                ["Storage", "Saving, reopening, damaged or outdated data", "set-store, found-store"],
                ["Whole flows", "Type a number, scan a box, tick parts off, combine sets, camera permission", "sets-flow, scan-flow, checklist-flow, combined-flow, camera-flow, phase7-flow"],
                ["Language", "Every English text has a Spanish one with the same blanks", "i18n"],
                ["Spotting", "Look-alike shapes, warm light, shape and colour together, printed parts", "look-alikes, colour, spotting"],
                ["Class list", "Fixed numbers, no part in two classes", "classes"],
            ],
            [1.1 * inch, 3.2 * inch, 2.2 * inch],
        ),
        Spacer(1, 6),
        KeepTogether(
            [
                P("Project layout", "h2"),
                table(
                    [
                        ["Path", "Contents", "Status"],
                        ["src/app/", "The screens", "Started"],
                        ["src/components/, src/hooks/", "Pieces of screens, and what feeds them data", "Started"],
                        ["src/lib/", "Rules, storage, the call to our server", "Started"],
                        ["supabase/", "The server function, and the tables for lists and barcodes", "Started"],
                        ["src/i18n/strings.ts", "Every text in the app, in both languages", "Done"],
                        ["src/data/", "Part categories and the camera's shapes, written by scripts", "Done"],
                        ["data/top50_parts.csv", "The 50 commonest parts", "Done"],
                        ["data/classes.csv", "The shapes the model will learn, and which look alike", "Done"],
                        ["data/other_parts.csv", "Parts mixed into the practice pictures without a box", "Done"],
                        ["docs/decisions.md", "The big choices, with reasons and sources", "Started"],
                        ["docs/research/", "Notes on barcodes, Brickognize, test sets", "Done"],
                        ["docs/", "This guide, its script and figures", "Started"],
                        ["scripts/", "Checks and data scripts", "Started"],
                        ["__tests__/, __mocks__/", "Tests, and the stand-ins they use", "Started"],
                        ["app.json", "Name, icons, permissions", "Started"],
                        [".github/workflows/ci.yml", "The automatic checks on GitHub", "Done"],
                        ["README.md", "What the app is and how to run it", "Done"],
                        ["ml/render/", "Makes the labelled pictures that train the model", "Started"],
                        ["ml/train/", "Trains the model and scores it. Every run is in ml/runs.csv", "Started"],
                        ["ml/colour/", "Fits and scores the colour check in src/lib/colour.ts", "Started"],
                        ["ml/shapes/, ml/spotting/", "Score the look-alike rule, and the search for one part", "Started"],
                        ["Training pictures and model", "Kept out of the repository, because of their size", "Started"],
                    ],
                    [2.1 * inch, 3.5 * inch, 0.9 * inch],
                ),
            ]
        ),
        P("Common changes", "h2"),
        bullets(
            [
                "<b>Any change:</b> work on a new branch, open a pull request, and merge it when CI is green.",
                f"<b>Change or add a text:</b> {code('src/i18n/strings.ts')}, in English and Spanish. A test fails if one is missing.",
                f"<b>Add a screen:</b> a new file in {code('src/app/(home)/')}, and a line in its {code('_layout.tsx')} for the title.",
                f"<b>Change what a parts list stores:</b> raise {code('SCHEMA')} in {code('src/lib/set-store.ts')}, so saved sets are downloaded again.",
                f"<b>Change the found table:</b> add a step to {code('migrate')} in {code('src/lib/found-store.ts')}. Never edit an old "
                "step: phones have already run it.",
            ]
        ),
        Spacer(1, 12),
    ]

    # 6. Limits
    s += [
        KeepTogether(
            [
                P("6. Known limitations", "h1"),
                bullets(
                    [
                        "<b>The camera doesn't recognise parts.</b> It is a viewfinder with a light.",
                        "<b>Anyone can call the server function.</b> Its address and public key are in the app. They can't get the Rebrickable "
                        "key, but many lookups of different sets could use up its request limit.",
                        "<b>A quiet server may pause.</b> Supabase can pause a free project after 7 days without use. New sets then fail "
                        "until it is restored; saved sets still open.",
                        "<b>Lists saved on the phone are never refreshed.</b> If Rebrickable corrects a set, the only way to get the correction is "
                        "to remove the set and add it again, which also clears its counts.",
                        "<b>Progress is on one phone only.</b> There is no account, backup or sync.",
                        "<b>The browser version doesn't build.</b> The SQLite package needs extra setup there. iPhone and "
                        "Android are the targets.",
                        "<b>Android has had less attention.</b> It has a placeholder Settings icon and no package name yet.",
                        "<b>Look-alikes and overlapping piles</b> will be the hard cases for the camera, by all the evidence so far.",
                    ]
                ),
            ]
        ),
        Spacer(1, 6),
        KeepTogether(
            [
                P("7. References", "h1"),
                bullets(
                    [
                        "Rebrickable. <link href='https://rebrickable.com/api/v3/docs/' color='#257de0'>API documentation</link> and "
                        "<link href='https://rebrickable.com/downloads/' color='#257de0'>data downloads</link>.",
                        "Vidal et al. (2023). The Brickognize paper. <i>Sensors</i>. "
                        "<link href='https://pmc.ncbi.nlm.nih.gov/articles/PMC9967933/' color='#257de0'>Full text</link>. Source of the "
                        "accuracy figures in section 4.",
                        "Brickset. <link href='https://brickset.com/article/52664/api-version-3-documentation' color='#257de0'>API "
                        "version 3 documentation</link>.",
                        "Expo. <link href='https://docs.expo.dev/versions/v58.0.0/' color='#257de0'>SDK 58 documentation</link>.",
                        f"In the repository: {code('docs/research/')}, with the full notes behind stages 1, 2, 4 and 5.",
                    ]
                ),
                Spacer(1, 4),
                P("LEGO is a trademark of the LEGO Group, which does not sponsor or endorse this project.", "small"),
            ]
        ),
    ]
    return s


def main() -> None:
    FIG_DIR.mkdir(parents=True, exist_ok=True)
    draw_screens_figure()
    draw_parts_figure()
    doc = SimpleDocTemplate(
        str(OUT),
        pagesize=letter,
        leftMargin=inch,
        rightMargin=inch,
        topMargin=0.9 * inch,
        bottomMargin=0.9 * inch,
        title="BrickFinder: project guide",
        author="BrickFinder project",
        subject="How the app works and how it is built",
    )
    doc.multiBuild(story(), onFirstPage=_footer, onLaterPages=_footer)
    print(f"Wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
