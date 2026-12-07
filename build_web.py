"""Build the hostable web copy of Backyard to Mars into docs/ (served by GitHub Pages).

The game's source of truth is ~/Games/vibes/backyard-to-mars/index.html, which loads three.js from
Game Vibes' shared ../three.min.js. A hosted page has no such file beside it, so this script:

  1. swaps that script tag for an import map that loads the same three.js (0.180) and its bloom
     passes from jsDelivr, and rebuilds the global THREE object the game expects;
  2. adds the share-card and search tags (Open Graph, Twitter/X card, canonical URL, favicon);
  3. adds three.js's GLTF loader and the Fredoka font, so the game swaps its hand-made shapes for the
     Kenney models (CC0) in assets/models and uses its bright cartoon look;
  4. copies the icon, the share card, the models and the font next to it;
  5. points the game at the online leaderboard (leaderboard/, a Cloudflare Worker), once it is deployed.

Usage: python3 build_web.py        -> writes docs/ (index.html, icon.svg, og.png, models/, fonts/)
"""
import base64
import html
import json
import pathlib
import shutil
import sys

HERE = pathlib.Path(__file__).resolve().parent
SOURCE = pathlib.Path.home() / "Games/vibes/backyard-to-mars"
OUT = HERE / "docs"
SITE_URL = "https://rithul-07.github.io/backyard-to-mars/"
CDN = "https://cdn.jsdelivr.net/npm/three@0.180.0"
# The deployed leaderboard Worker (leaderboard/). Empty: no leaderboard, and its buttons stay hidden.
LEADERBOARD_URL = "https://backyard-to-mars-leaderboard.backyard-to-mars-leaderboard.workers.dev"

TITLE = "Backyard to Mars"
DESCRIPTION = "A tiny 3D rocket tycoon. Build a rocket company in your garage and beat three rivals to Mars. Free, in your browser, on your phone too."

LOCAL_SCRIPT = '<script src="../three.min.js"></script>'
MODULE_START = '<script type="module">\n'
OLD_META = [
    '<meta property="og:title" content="Backyard to Mars">\n',
    '<meta property="og:description" content="Grow a backyard rocket company. Beat three rivals to a Mars colony. How fast can you get there?">\n',
    '<meta name="twitter:card" content="summary_large_image">\n',
]
GLOBAL_THREE = """<script type="module">
import * as CORE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const THREE = { ...CORE, EffectComposer, RenderPass, UnrealBloomPass, OutputPass, GLTFLoader };
"""


def head_tags(icon_b64: str, leaderboard_url: str = "") -> str:
    d, t, u = html.escape(DESCRIPTION), html.escape(TITLE), SITE_URL
    leaderboard = [f"<script>window.LEADERBOARD_URL = {json.dumps(leaderboard_url)};</script>"] if leaderboard_url else []
    return "\n".join([*leaderboard,
        f'<script type="importmap">{{ "imports": {{ "three": "{CDN}/build/three.module.js", "three/addons/": "{CDN}/examples/jsm/" }} }}</script>',
        f'<link rel="icon" href="data:image/svg+xml;base64,{icon_b64}">',
        '<link rel="preload" href="fonts/Fredoka.ttf" as="font" type="font/ttf" crossorigin>',
        "<style>@font-face { font-family: Fredoka; src: url(fonts/Fredoka.ttf) format('truetype'); font-weight: 300 700; font-display: swap; }</style>",
        f'<link rel="canonical" href="{u}">',
        '<meta name="theme-color" content="#8fd6f6">',
        f'<meta property="og:type" content="website">',
        f'<meta property="og:url" content="{u}">',
        f'<meta property="og:title" content="{t}">',
        f'<meta property="og:description" content="{d}">',
        f'<meta property="og:image" content="{u}og.png">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{t}">',
        f'<meta name="twitter:description" content="{d}">',
        f'<meta name="twitter:image" content="{u}og.png">',
    ])


def transform(source: str, icon_b64: str, leaderboard_url: str = "") -> str:
    """Turn the Game Vibes page into the hosted page. Fails loudly if the source changed shape."""
    for needle in (LOCAL_SCRIPT, MODULE_START, *OLD_META):
        if source.count(needle) != 1:
            raise ValueError(f"expected exactly one {needle.strip()!r} in the game file")
    for old in OLD_META:
        source = source.replace(old, "")
    source = source.replace(LOCAL_SCRIPT, head_tags(icon_b64, leaderboard_url))
    return source.replace(MODULE_START, GLOBAL_THREE)


def build() -> pathlib.Path:
    icon = (SOURCE / "icon.svg").read_bytes()
    page = transform((SOURCE / "index.html").read_text(), base64.b64encode(icon).decode(), LEADERBOARD_URL)
    OUT.mkdir(exist_ok=True)
    (OUT / "index.html").write_text(page)
    (OUT / "icon.svg").write_bytes(icon)
    og = HERE / "assets" / "og.png"
    if not og.exists():
        raise FileNotFoundError(f"missing share card {og}")
    shutil.copyfile(og, OUT / "og.png")
    for folder in ("models", "fonts"):                  # Kenney models (CC0) and Fredoka (OFL)
        src = HERE / "assets" / folder
        if not src.is_dir():
            raise FileNotFoundError(f"missing {src}")
        shutil.rmtree(OUT / folder, ignore_errors=True)
        shutil.copytree(src, OUT / folder)
    (OUT / ".nojekyll").write_text("")          # serve files as they are, no Jekyll processing
    return OUT / "index.html"


if __name__ == "__main__":
    try:
        print(build())
    except (ValueError, FileNotFoundError) as error:
        sys.exit(f"build_web: {error}")
