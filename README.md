# Freyja website

Documentation and a blog for [Freyja](https://github.com/rizukirr/freyja), built with Docusaurus. The visual system derives from the original Freya emblem (`#22272e` Nordic slate charcoal and `#f2aa40` burnished amber gold), self-hosted IBM Plex Sans and IBM Plex Mono, and coordinated dark and light modes.

## Run locally

Use Node.js 22 or later.

```bash
npm ci
npm start
```

Open `http://localhost:3000/freyja-web/`. Search is built from the production build, so it returns no results under `npm start`. Use `npm run build && npm run serve` to try it. The homepage includes a keyboard-accessible provider switcher. Documentation is under `/docs/`, and articles are under `/blog/`.

## Documentation source

The `docs/` directory is the Freyja documentation. Edit it here. The Rust repository no longer carries a copy.

## Write a blog post

Add `blog/YYYY-MM-DD-your-title.md` with front matter:

```markdown
---
title: "Your article title"
description: "A short description for search results and previews."
slug: your-title
tags: [rust]
---

The introduction appears in the blog index and feed.

<!-- truncate -->

The rest of the article goes here.
```

Declare additional tags in `blog/tags.yml`. Use `.mdx` when a post needs React components. RSS and Atom feeds are generated automatically. The homepage's two article links are editorial selections in `src/pages/index.js`, so update those when selecting new featured posts.

## Check and build

```bash
npm test
npm run build
npm run serve
```

The production build checks links and creates static files in `build/`. Browser checks use the production server so that rendering without JavaScript tests the generated HTML. Start it on port 4173:

```bash
npm run serve -- --port 4173
```

In another terminal:

```bash
CHROME_PATH=/path/to/chromium npm run test:browser
```

The browser check covers provider selection, keyboard navigation, persistent color mode, representative docs and blog routes, mobile overflow, the mobile menu, and rendering without JavaScript. Set `TEST_URL` to test another running URL.

## GitHub Pages

The included `.github/workflows/deploy.yml` builds pull requests and deploys pushes to `main` through GitHub Actions. In the website repository, set Settings > Pages > Source to GitHub Actions. No external hosting service or deploy key is required.

The default address is `https://rizukirr.github.io/freyja-web/`. In Actions, the owner and project path come from `GITHUB_REPOSITORY`, so forks and a renamed repository receive the correct base path. For a custom domain, set `SITE_URL` and `BASE_URL` in the workflow's build environment. Use `/` as `BASE_URL` for a site hosted at the domain root.

The workflow is prepared locally. Creating the remote repository, pushing, and enabling Pages are separate publishing actions.

## Design files

`src/css/tokens.css` defines the slate-and-gold brand palette, type scale, spacing, and Docusaurus theme mappings. `src/css/custom.css` styles the homepage and reading experience. `src/pages/index.js` contains the homepage.

Brand source files live in `brand/freyja.figcraft` and `brand/svg/`. Site assets live in `static/img/`: `logo-mark.svg`, `logo-mark-dark.svg`, `logo-wordmark.svg`, `logo-wordmark-dark.svg`, `freyja-icon.svg`, `freyja-touch-icon.png`, `social-card.svg`, and `social-card.png`. Run `npm run build:brand` to regenerate the PNG exports from the SVG masters.

The documentation and website source are available under the MIT license. The bundled font packages include their own font licenses.
