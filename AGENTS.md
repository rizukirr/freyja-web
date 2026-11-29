## Rules

- When swizzling a Docusaurus MDX component under `src/theme/MDXComponents/`, inspect compiled HTML in `build/` for one consumer page before building downstream tasks.
- When replacing a favicon or static icon under `trailingSlash: true`, use a new `.svg` or `.png` filename rather than reusing the old filename or appending a query string (`docusaurus serve` redirects query-string asset URLs with HTTP 302).
