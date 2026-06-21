# ERAYA — Website

A static, dependency-free website: the Antigravity hero (180-frame scroll-scrubbed
canvas animation) plus the integrated Stitch content sections (Marquee, Products,
Feature Cards, Contact, Footer), with a scroll-driven white→black cinematic theme
transition across the lower sections.

## Folder structure
```
.
├── index.html
├── style.css            Hero styles
├── hero.js                Hero scroll-scrub logic
├── stitch.css            Styles for marquee/products/cards/contact/footer
├── stitch.js              Scroll-reveal + cinematic dimming logic
├── assets/
│   ├── frames/              180 real product-animation PNG frames
│   └── images/               Product + contact section images (.jpg)
├── .gitignore
└── README.md
```

Everything is plain HTML/CSS/JS — no build step, no framework, no package.json.
Tailwind is loaded via CDN for the Stitch sections only.

## Run locally
```
python3 -m http.server 3000
```
or
```
npx serve -l 3000
```
Then open **http://localhost:3000**.

---

## Deploying on Hostinger

This is a static site, so any of these work:

**Option A — hPanel File Manager / FTP (simplest)**
1. Download or clone this repo to your machine.
2. In hPanel, go to **Files → File Manager** (or connect via FTP/SFTP using the
   credentials under **Files → FTP Accounts**).
3. Upload the *contents* of this folder (not the folder itself) into
   `public_html/` (or a subfolder if you want it at a sub-path).
4. Make sure `index.html` ends up directly inside `public_html/` — that's what
   Hostinger serves at your domain root.

**Option B — Git deploy (if your Hostinger plan supports it)**
Some Hostinger plans (Cloud/Business hosting) support deploying directly from a
GitHub repo under **Advanced → Git** in hPanel. Point it at this repo and the
branch you push to (`main`), and set the deploy path to `public_html/`.

No environment variables, database, or server-side runtime are required —
it's pure static HTML/CSS/JS plus the Google Fonts and Tailwind CDN scripts
already linked in `index.html`.

---

## Pushing this to GitHub

This folder is already an initialized git repo with one commit and the remote
set to your repository. From inside this folder, just run:

```
git push -u origin main
```

If GitHub rejects it because the repo already has commits (e.g. it was created
with a README/license), either pull and merge first:
```
git pull origin main --allow-unrelated-histories
git push -u origin main
```
or, if you want this project to fully replace whatever's currently there:
```
git push -u origin main --force
```
