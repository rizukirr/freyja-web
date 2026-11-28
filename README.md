# Freyja website

Documentation and a blog for [Freyja](https://github.com/rizukirr/freyja), built with Docusaurus. The visual system uses warm paper, forest green, self-hosted IBM Plex Sans and IBM Plex Mono, and coordinated light and dark modes.

## Run locally

Use Node.js 22 or later.

```bash
npm ci
npm start
```

Open `http://localhost:3000/freyja-web/`. The homepage includes a keyboard-accessible provider switcher. Documentation is under `/docs/`, and articles are under `/blog/`.

## Documentation source

The committed `docs/` directory is a snapshot of the public Markdown documentation in the Freyja repository. A checkout of the Rust library is not required to build or deploy this website.

To refresh the snapshot from the sibling `../freyja` checkout:

```bash
npm run sync-docs
```

To use a different checkout:

```bash
npm run sync-docs -- /absolute/path/to/freyja
```

The sync imports tracked public Markdown files and excludes plans, specs, notes, reviews, and verification reports. It gives README landing pages stable routes, links the roadmap back to GitHub, updates the installation version from Cargo.toml, and reconciles the four content inconsistencies found during the initial review. It does not modify the Rust repository. Make enduring documentation edits upstream, refresh, and review the diff before committing the snapshot.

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

`src/css/tokens.css` defines the palette, type, spacing, and Docusaurus theme mappings. `src/css/custom.css` styles the homepage and reading experience. `src/pages/index.js` contains the homepage. The small blog metadata override in `src/theme/` keeps dates and reading time in separate items.

The documentation and website source are available under the MIT license. The bundled font packages include their own font licenses.
