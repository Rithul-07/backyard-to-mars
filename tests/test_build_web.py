"""Tests for build_web.transform: the hosted page must load three.js from the CDN and carry the share tags."""
import pathlib
import sys

import pytest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import build_web  # noqa: E402

SOURCE = """<!doctype html><html><head><title>Backyard to Mars</title>
<meta property="og:title" content="Backyard to Mars">
<meta property="og:description" content="Grow a backyard rocket company. Beat three rivals to a Mars colony. How fast can you get there?">
<meta name="twitter:card" content="summary_large_image">
<script src="../three.min.js"></script>
</head><body><script type="module">
const x = new THREE.Vector3();
</script></body></html>"""


def test_swaps_local_three_for_cdn_import_map():
    out = build_web.transform(SOURCE, "ICON")
    assert "../three.min.js" not in out
    assert '"three": "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js"' in out
    assert "const THREE = { ...CORE, EffectComposer, RenderPass, UnrealBloomPass, OutputPass, GLTFLoader };" in out
    assert "import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';" in out
    assert out.index("const THREE =") < out.index("new THREE.Vector3()")


def test_adds_share_card_tags_once():
    out = build_web.transform(SOURCE, "ICON")
    assert out.count('property="og:title"') == 1
    assert out.count('name="twitter:card"') == 1
    assert f'content="{build_web.SITE_URL}og.png"' in out
    assert 'data:image/svg+xml;base64,ICON' in out


def test_refuses_a_source_that_changed_shape():
    with pytest.raises(ValueError):
        build_web.transform(SOURCE.replace('<script src="../three.min.js"></script>', ""), "ICON")


def test_real_game_file_builds():
    game = build_web.SOURCE / "index.html"
    if not game.exists():
        pytest.skip("game file not installed on this machine")
    out = build_web.transform(game.read_text(), "ICON")
    assert "../three.min.js" not in out and "<title>Backyard to Mars</title>" in out


def test_loads_the_font_from_the_site():
    out = build_web.transform(SOURCE, "ICON")
    assert "font-family: Fredoka; src: url(fonts/Fredoka.ttf)" in out


def test_build_copies_models_and_font(tmp_path, monkeypatch):
    game = build_web.SOURCE / "index.html"
    if not game.exists():
        pytest.skip("game file not installed on this machine")
    monkeypatch.setattr(build_web, "OUT", tmp_path / "docs")
    build_web.build()
    out = tmp_path / "docs"
    assert (out / "models/platformer/character.glb").is_file()
    assert (out / "models/city/Textures/colormap.png").is_file()
    assert (out / "fonts/Fredoka.ttf").is_file()
    assert (out / ".nojekyll").is_file()


def test_leaderboard_url_is_injected_only_when_set():
    assert "LEADERBOARD_URL" not in build_web.transform(SOURCE, "ICON")
    out = build_web.transform(SOURCE, "ICON", "https://lb.example.workers.dev")
    assert '<script>window.LEADERBOARD_URL = "https://lb.example.workers.dev";</script>' in out
    assert out.index("window.LEADERBOARD_URL") < out.index("<script type=\"module\">")
