# DIRECTOR.LAB — Unified WebGL & Modular Editorial Portfolio + Visual CMS Studio

A zero-dependency, CMS-ready portfolio engine for an independent cross-disciplinary director (Commercial / MV / Show Direction / Stage Visuals).

## Quick Start (Live Site + Visual Upload Backend)

Run one command to start both the **live portfolio** and the **Visual CMS Studio**:

```bash
python3 scripts/studio.py
```

- **Live Portfolio Site**: `http://127.0.0.1:8787/`
- **Replay 3D Liquid Intro**: `http://127.0.0.1:8787/?intro=1` (or click `↻ INTRO` in the top-right bar)
- **Visual CMS Upload Backend**: `http://127.0.0.1:8787/studio`

In `/studio` you can visually add/edit projects, drag-and-drop real images (`.jpg/.png/.webp`) and videos (`.mp4/.webm`), assemble Modular Editorial Blocks (`通栏大图`, `Demo 对比滑杆/同步分屏`, `胶片静帧矩阵`, `影院视频`, `宣言大字`, `章节正文`, `对称/错落分栏`), and click **保存并发布到网站** to automatically save `content/projects.json` and rebuild `dist/` + `Portfolio-Preview.html`.

## Manual Static Build Only

```bash
python3 scripts/build.py
```

Outputs `dist/` (ready to deploy to Cloudflare Pages / Vercel / Netlify / any static host) and `Portfolio-Preview.html` (portable single-file preview).

## Future Cloud Deployment & Online CMS Workflow

Because all content lives cleanly in `content/projects.json` + `media/` and builds to static `dist/`:

1. **Free / Ultra-Low-Cost Static Hosting (Recommended)**: Push to GitHub and connect **Cloudflare Pages** or **Vercel** (build command: `python3 scripts/build.py`, output directory: `dist`). Attach your custom domain later in 5 minutes.
2. **Managing Content After Launch**:
   - **Option A (Zero-cost local Studio + Git push)**: Edit & upload locally in `http://127.0.0.1:8787/studio`, preview immediately, then `git push` -> Cloudflare Pages / Vercel auto-deploys in ~15 seconds.
   - **Option B (Online Web CMS anywhere)**: Connect **Decap CMS / Sanity / Directus** directly to the same `projects.json` schema, and host heavy 4K MV/Stage videos on **Cloudflare Stream / R2 / Mux / Vimeo Pro** for global instant streaming.

## Optional Project Overrides (`content/projects.json` & Studio)

- **List Display Titles (`listTitle`, `listSub`)**: By default, Works List splits each title on separators (`—`, `–`, `-`, `·`, `|`) into a uniform single-line main title and a small mono subtitle line. Set `listTitle: { en, zh }` and `listSub: { en, zh }` per project (or in `/studio`) to override how a title appears in List mode.
- **9:16 Portfolio PDF (`pdf.layout`, `pdf.images`)**: Visitors can pick any subset of works from **DOWNLOAD PDF / 下载作品集** to export a 9:16 portrait PDF (Page 1 profile + one page per work). Each project automatically picks a fixed layout (`feature` 5 images, `stack` 4 images, or `solo` 3 images) and samples images from its cover and editorial blocks; set `pdf: { layout: "feature" | "stack" | "solo", images: ["media/..."] }` in `projects.json` or `/studio` to pin a specific layout or image sequence.
