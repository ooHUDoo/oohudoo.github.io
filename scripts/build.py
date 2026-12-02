"""Zero-dependency build script for DIRECTOR.LAB Portfolio.

Generates:
  1. dist/                     — Clean static website (serve with python3 -m http.server)
  2. Portfolio-Preview.html    — Standalone single-file preview (works offline via file://)
"""
from pathlib import Path
import base64
import json
import mimetypes
import os
import re
import shutil
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
CONTENT = ROOT / "content"
MEDIA = ROOT / "media"
DIST = ROOT / "dist"

CSS_ORDER = ["tokens.css", "glass.css", "views.css", "detail.css", "pdf.css"]
JS_ORDER = [
    "state.js",
    "art.js",
    "shaders.js",
    "gl-engine.js",
    "home-swarm.js",
    "works.js",
    "detail.js",
    "info.js",
    "pdf.js",
    "app.js",
]


def _safe_print(msg: str) -> None:
    try:
        print(msg, flush=True)
    except OSError:
        pass


def _atomic_write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(text)
        os.chmod(tmp_name, 0o644)
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def _sync_media(src_root: Path, dst_root: Path) -> None:
    if not src_root.exists():
        return
    dst_root.mkdir(parents=True, exist_ok=True)
    for src_file in src_root.rglob("*"):
        if not src_file.is_file() or src_file.name.startswith("."):
            continue
        rel = src_file.relative_to(src_root)
        dst_file = dst_root / rel
        if dst_file.exists():
            s_st = src_file.stat()
            d_st = dst_file.stat()
            if s_st.st_size == d_st.st_size and int(s_st.st_mtime) == int(d_st.st_mtime):
                continue
        dst_file.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src_file, dst_file)


def build():
    DIST.mkdir(exist_ok=True)

    html_tpl = (SRC / "index.html").read_text(encoding="utf-8")
    css = "\n\n".join((SRC / "styles" / name).read_text(encoding="utf-8") for name in CSS_ORDER)

    labels_json = json.loads((CONTENT / "labels.json").read_text(encoding="utf-8"))
    projects_json = json.loads((CONTENT / "projects.json").read_text(encoding="utf-8"))

    js_modules = "\n\n".join((SRC / "js" / name).read_text(encoding="utf-8") for name in JS_ORDER)

    def make_bundle(media_inline=None):
        header = (
            "const I18N = " + json.dumps(labels_json, ensure_ascii=False) + ";\n"
            "const PROJECTS = " + json.dumps(projects_json, ensure_ascii=False) + ";\n"
            "const MEDIA_INLINE = " + json.dumps(media_inline or {}) + ";\n"
        )
        return "(function() {\n'use strict';\n" + header + "\n" + js_modules + "\n})();\n"

    # 1. Build modular dist/
    _atomic_write_text(DIST / "app.css", css)
    _atomic_write_text(DIST / "app.js", make_bundle())
    _sync_media(MEDIA, DIST / "media")
    dist_html = (
        html_tpl
        .replace("<!-- STYLES -->", '<link rel="stylesheet" href="app.css" />')
        .replace("<!-- APP -->", '<script src="app.js"></script>')
    )
    _atomic_write_text(DIST / "index.html", dist_html)

    # 2. Build portable offline Portfolio-Preview.html
    # Inline media as base64 when total size <= 12MB; larger archives keep relative media/ paths
    media_inline = {}
    if MEDIA.exists():
        media_files = [
            p for p in sorted(MEDIA.rglob("*"))
            if p.is_file() and not p.name.startswith(".")
        ]
        total_bytes = sum(p.stat().st_size for p in media_files)
        if total_bytes <= 12 * 1024 * 1024:
            for path in media_files:
                mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
                rel = "media/" + path.relative_to(MEDIA).as_posix()
                b64 = base64.b64encode(path.read_bytes()).decode("ascii")
                media_inline[rel] = f"data:{mime};base64,{b64}"

    offline_js = re.sub(r"</script", r"<\\/script", make_bundle(media_inline), flags=re.I)
    preview_html = (
        html_tpl
        .replace("<!-- STYLES -->", "<style>\n" + css + "\n</style>")
        .replace("<!-- APP -->", "<script>\n" + offline_js + "\n</script>")
    )
    _atomic_write_text(ROOT / "Portfolio-Preview.html", preview_html)

    inline_note = f"inlined {len(media_inline)} media files" if media_inline else "external media/ links"
    _safe_print(f"Built dist/ ({len(projects_json)} projects) and Portfolio-Preview.html ({len(preview_html) // 1024} KB, {inline_note})")


if __name__ == "__main__":
    build()
