"""Zero-dependency Visual Director Studio Server + Local Preview.

Runs both:
  - Live Portfolio Site:     http://127.0.0.1:8787/
  - Visual CMS Admin Studio: http://127.0.0.1:8787/studio

Supports drag-and-drop image/video uploads straight to media/<project-id>/,
optional automatic WebP compression (when cwebp is installed), recursive Media
Library browsing, visual editing of content/projects.json (including Credits,
Recognition, and all Modular Editorial Blocks), and automatic one-click rebuild
of dist/ + Portfolio-Preview.html!
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse
import io
import json
import mimetypes
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
CONTENT = ROOT / "content"
MEDIA = ROOT / "media"
DIST = ROOT / "dist"

sys.path.insert(0, str(ROOT / "scripts"))
import build as site_builder

BUILD_LOCK = threading.Lock()


class _SafeStream:
    """Wrap stdout/stderr so detached background daemons never crash on EPIPE."""
    def __init__(self, stream):
        self._stream = stream

    def write(self, data):
        try:
            return self._stream.write(data)
        except OSError:
            return len(data)

    def flush(self):
        try:
            self._stream.flush()
        except OSError:
            pass

    def __getattr__(self, name):
        return getattr(self._stream, name)


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}
ALLOWED_EXTS = IMAGE_EXTS | {".mp4", ".webm", ".mov", ".m4v"}
WEBP_CONVERTIBLE = {".png", ".jpg", ".jpeg"}
CWEBP_BIN = shutil.which("cwebp") or ("/opt/homebrew/bin/cwebp" if Path("/opt/homebrew/bin/cwebp").exists() else None)


def sanitize_folder(raw_folder: str) -> str:
    if not raw_folder:
        return ""
    cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "-", raw_folder.strip().lower()).strip("-_")
    return cleaned[:64]


def unique_filename(raw_name: str, target_dir: Path, force_ext: str = "") -> str:
    decoded = unquote(raw_name or "upload.jpg")
    base = Path(decoded).name
    stem = re.sub(r"[^a-zA-Z0-9._-]+", "-", Path(base).stem).strip("-._") or "asset"
    ext = (force_ext or Path(base).suffix).lower()
    if ext not in ALLOWED_EXTS:
        raise ValueError(f"Unsupported file extension: {ext}")
    candidate = f"{stem}{ext}"
    counter = 2
    while (target_dir / candidate).exists():
        candidate = f"{stem}-{counter}{ext}"
        counter += 1
    return candidate


def try_convert_webp(data: bytes, orig_ext: str) -> bytes | None:
    if not CWEBP_BIN or orig_ext not in WEBP_CONVERTIBLE:
        return None
    try:
        with tempfile.TemporaryDirectory() as tmpdir:
            src_file = Path(tmpdir) / f"in{orig_ext}"
            dst_file = Path(tmpdir) / "out.webp"
            src_file.write_bytes(data)
            subprocess.run(
                [CWEBP_BIN, "-q", "88", "-m", "4", "-quiet", str(src_file), "-o", str(dst_file)],
                check=True,
                timeout=30,
            )
            if dst_file.exists():
                converted = dst_file.read_bytes()
                if len(converted) < len(data):
                    return converted
    except Exception:
        return None
    return None


class StudioHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST), **kwargs)

    def send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def send_html_file(self, path: Path):
        data = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, format, *args):
        try:
            super().log_message(format, *args)
        except OSError:
            pass

    def do_GET(self):
        parsed = urlparse(self.path)
        route = parsed.path

        if route in ("/studio", "/studio/"):
            return self.send_html_file(SRC / "studio.html")

        if route == "/api/projects":
            try:
                projects = json.loads((CONTENT / "projects.json").read_text(encoding="utf-8"))
                return self.send_json({
                    "ok": True,
                    "projects": projects,
                    "webpAvailable": bool(CWEBP_BIN),
                })
            except Exception as exc:
                return self.send_json({"ok": False, "error": str(exc)}, status=500)

        if route == "/api/media":
            MEDIA.mkdir(exist_ok=True)
            files = []
            candidates = [
                p for p in MEDIA.rglob("*")
                if p.is_file() and not p.name.startswith(".") and p.suffix.lower() in ALLOWED_EXTS
            ]
            candidates.sort(key=lambda x: (x.parent.as_posix(), x.name.lower()))
            for p in candidates:
                rel = p.relative_to(MEDIA)
                folder = rel.parent.as_posix() if rel.parent != Path(".") else ""
                mime = mimetypes.guess_type(p.name)[0] or "application/octet-stream"
                files.append({
                    "name": p.name,
                    "folder": folder,
                    "url": "media/" + rel.as_posix(),
                    "sizeKB": round(p.stat().st_size / 1024, 1),
                    "isVideo": mime.startswith("video/"),
                })
            return self.send_json({"ok": True, "files": files, "webpAvailable": bool(CWEBP_BIN)})

        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        route = parsed.path

        if route == "/api/projects":
            try:
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length)
                payload = json.loads(raw.decode("utf-8"))
                projects = payload.get("projects") if isinstance(payload, dict) else payload
                if not isinstance(projects, list) or len(projects) == 0:
                    return self.send_json({"ok": False, "error": "Projects must be a non-empty list"}, status=400)
                with BUILD_LOCK:
                    site_builder._atomic_write_text(
                        CONTENT / "projects.json",
                        json.dumps(projects, ensure_ascii=False, indent=2) + "\n",
                    )
                    site_builder.build()
                return self.send_json({"ok": True, "count": len(projects)})
            except Exception as exc:
                return self.send_json({"ok": False, "error": str(exc)}, status=500)

        if route == "/api/upload":
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if length <= 0 or length > 250 * 1024 * 1024:
                    return self.send_json({"ok": False, "error": "Invalid file size (max 250MB)"}, status=400)
                raw_name = self.headers.get("X-Filename", "upload.jpg")
                folder = sanitize_folder(self.headers.get("X-Project-Id", ""))
                optimize = self.headers.get("X-Optimize", "0") == "1"

                decoded_name = unquote(raw_name)
                orig_ext = Path(decoded_name).suffix.lower()
                if orig_ext not in ALLOWED_EXTS:
                    raise ValueError(f"Unsupported file extension: {orig_ext}")

                data = self.rfile.read(length)
                orig_kb = round(len(data) / 1024, 1)
                final_ext = orig_ext
                optimized = False

                if optimize:
                    webp_bytes = try_convert_webp(data, orig_ext)
                    if webp_bytes is not None:
                        data = webp_bytes
                        final_ext = ".webp"
                        optimized = True

                target_dir = (MEDIA / folder) if folder else MEDIA
                dist_dir = (DIST / "media" / folder) if folder else (DIST / "media")
                target_dir.mkdir(parents=True, exist_ok=True)
                dist_dir.mkdir(parents=True, exist_ok=True)

                safe_name = unique_filename(raw_name, target_dir, force_ext=final_ext)
                dest = target_dir / safe_name
                dest.write_bytes(data)
                shutil.copy2(dest, dist_dir / safe_name)

                rel_url = f"media/{folder}/{safe_name}" if folder else f"media/{safe_name}"
                return self.send_json({
                    "ok": True,
                    "name": safe_name,
                    "folder": folder,
                    "url": rel_url,
                    "sizeKB": round(len(data) / 1024, 1),
                    "origKB": orig_kb,
                    "optimized": optimized,
                })
            except ValueError as exc:
                return self.send_json({"ok": False, "error": str(exc)}, status=400)
            except Exception as exc:
                return self.send_json({"ok": False, "error": str(exc)}, status=500)

        if route == "/api/upload-zip":
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if length <= 0 or length > 250 * 1024 * 1024:
                    return self.send_json({"ok": False, "error": "Invalid zip size (max 250MB)"}, status=400)
                folder = sanitize_folder(self.headers.get("X-Project-Id", ""))
                optimize = self.headers.get("X-Optimize", "0") == "1"
                raw_zip = self.rfile.read(length)

                target_dir = (MEDIA / folder) if folder else MEDIA
                dist_dir = (DIST / "media" / folder) if folder else (DIST / "media")
                target_dir.mkdir(parents=True, exist_ok=True)
                dist_dir.mkdir(parents=True, exist_ok=True)

                uploaded = []
                with zipfile.ZipFile(io.BytesIO(raw_zip)) as zf:
                    entries = sorted(zf.infolist(), key=lambda x: x.filename.lower())
                    for info in entries:
                        if info.is_dir() or "__MACOSX" in info.filename:
                            continue
                        base_name = Path(info.filename).name
                        if not base_name or base_name.startswith("."):
                            continue
                        orig_ext = Path(base_name).suffix.lower()
                        if orig_ext not in IMAGE_EXTS:
                            continue
                        data = zf.read(info)
                        if not data or len(data) > 60 * 1024 * 1024:
                            continue
                        final_ext = orig_ext
                        optimized = False
                        if optimize:
                            webp_bytes = try_convert_webp(data, orig_ext)
                            if webp_bytes is not None:
                                data = webp_bytes
                                final_ext = ".webp"
                                optimized = True
                        safe_name = unique_filename(base_name, target_dir, force_ext=final_ext)
                        dest = target_dir / safe_name
                        dest.write_bytes(data)
                        shutil.copy2(dest, dist_dir / safe_name)
                        rel_url = f"media/{folder}/{safe_name}" if folder else f"media/{safe_name}"
                        uploaded.append({
                            "name": safe_name,
                            "url": rel_url,
                            "sizeKB": round(len(data) / 1024, 1),
                            "optimized": optimized,
                        })
                if not uploaded:
                    return self.send_json({"ok": False, "error": "ZIP 中未找到可用图片文件"}, status=400)
                return self.send_json({"ok": True, "files": uploaded})
            except zipfile.BadZipFile:
                return self.send_json({"ok": False, "error": "无效的 ZIP 压缩包"}, status=400)
            except Exception as exc:
                return self.send_json({"ok": False, "error": str(exc)}, status=500)

        return self.send_json({"ok": False, "error": "Not found"}, status=404)


def main():
    sys.stdout = _SafeStream(sys.stdout)
    sys.stderr = _SafeStream(sys.stderr)
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8787
    site_builder.build()
    server = ReusableThreadingHTTPServer(("127.0.0.1", port), StudioHandler)
    print(f"DIRECTOR.LAB Live Site:  http://127.0.0.1:{port}/")
    print(f"DIRECTOR.LAB Visual CMS: http://127.0.0.1:{port}/studio")
    sys.stdout.flush()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStudio server stopped.")


if __name__ == "__main__":
    main()
