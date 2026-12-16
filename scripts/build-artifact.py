#!/usr/bin/env python3
"""Bundle index.html, styles.css, i18n.js and app.js into one file.

Default: an HTML fragment for publishing as a claude.ai Artifact (the host
adds <html>/<head>/<body>). With --standalone DEST: a complete page with the
CSS and JS inlined, ready to upload to any static host (e.g. GitHub Pages)."""
import pathlib
import shutil
import re
import sys

root = pathlib.Path(__file__).resolve().parent.parent
html = (root / "index.html").read_text(encoding="utf-8")
css = (root / "styles.css").read_text(encoding="utf-8")


def inline_scripts(markup):
    """Replace every local <script src="x.js"> with the file's contents."""
    return re.sub(
        r'<script src="([\w.-]+\.js)(?:\?v=[\w-]+)?"></script>',
        lambda m: "<script>\n" + (root / m.group(1)).read_text(encoding="utf-8") + "</script>",
        markup,
    )


if len(sys.argv) > 2 and sys.argv[1] == "--standalone":
    page = re.sub(r'<link rel="stylesheet" href="styles\.css(?:\?v=[\w-]+)?">', lambda _: f"<style>\n{css}</style>", html)
    page = inline_scripts(page)
    dest = pathlib.Path(sys.argv[2])
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(page, encoding="utf-8")
    # The ATS PDF loads its font from fonts/ next to the page.
    for folder in ("fonts", "vendor"):
        shutil.copytree(root / folder, dest.parent / folder, dirs_exist_ok=True)
    print(dest)
    sys.exit(0)

head = re.search(r"<head>(.*?)</head>", html, re.S).group(1)
body = re.search(r"<body[^>]*>(.*?)</body>", html, re.S).group(1)
body_data = re.findall(r'data-([\w-]+)="([^"]*)"', re.search(r"<body([^>]*)>", html).group(1))

# Keep the title, the claude: meta tag and the Google Fonts link; the host
# supplies charset/viewport, and the local stylesheet is inlined below.
keep = [line.strip() for line in head.splitlines()
        if re.match(r'\s*<(title|meta name="claude|link rel="stylesheet" href="https)', line)]
body = inline_scripts(body)

out = (
    "\n".join(keep)
    + f"\n<style>\n{css}</style>\n"
    # The host owns <body>, so its data-* attributes are set from script.
    + "<script>"
    + "".join(f'document.body.setAttribute("data-{k}", "{v}");' for k, v in body_data)
    + "</script>\n"
    + body.strip()
    + "\n"
)
dest = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / "dist" / "kreator-cv.html"
dest.parent.mkdir(parents=True, exist_ok=True)
dest.write_text(out, encoding="utf-8")
print(dest)
