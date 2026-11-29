import {existsSync} from 'node:fs'
import {dirname, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {themes} from 'prism-react-renderer'

const siteDir = dirname(fileURLToPath(import.meta.url))

function preserveDiagramUrls() {
  return tree => {
    const walk = node => {
      if (node && node.type === 'image' && typeof node.url === 'string' && /^\/img\/diagrams\/[a-z0-9-]+\.svg$/.test(node.url)) {
        if (existsSync(resolve(siteDir, 'static', node.url.slice(1)))) {
          node.url = `pathname://${node.url}`
        }
      }
      if (Array.isArray(node?.children)) node.children.forEach(walk)
    }
    walk(tree)
  }
}

const repository = process.env.GITHUB_REPOSITORY?.split('/')
const owner = repository?.[0] || 'rizukirr'
const project = repository?.[1] || 'freyja-web'
const baseUrl = process.env.BASE_URL || (project.endsWith('.github.io') ? '/' : `/${project}/`)
const codeTheme = {
  ...themes.github,
  plain: {color: 'var(--color-code-ink)', backgroundColor: 'var(--color-code)'},
  styles: [
    {types: ['comment', 'prolog'], style: {color: 'var(--color-code-muted)'}},
    {types: ['keyword', 'builtin', 'boolean'], style: {color: 'var(--color-code-keyword)'}},
    {types: ['string', 'char', 'attr-value'], style: {color: 'var(--color-code-string)'}},
    {types: ['function', 'class-name'], style: {color: 'var(--color-code-function)'}},
    {types: ['number', 'constant'], style: {color: 'var(--color-code-number)'}},
    {types: ['punctuation', 'operator'], style: {color: 'var(--color-code-ink)'}}
  ]
}

export default {
  title: 'Freyja',
  tagline: 'Rust agents. Your choice of provider.',
  favicon: 'img/freyja-favicon.svg',
  url: process.env.SITE_URL || `https://${owner}.github.io`,
  baseUrl,
  headTags: [
    {tagName: 'link', attributes: {rel: 'apple-touch-icon', sizes: '180x180', href: `${baseUrl}img/apple-touch-icon.png`}},
    {tagName: 'meta', attributes: {name: 'theme-color', media: '(prefers-color-scheme: light)', content: '#245b45'}},
    {tagName: 'meta', attributes: {name: 'theme-color', media: '(prefers-color-scheme: dark)', content: '#151b18'}}
  ],
  organizationName: owner,
  projectName: project,
  trailingSlash: true,
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  markdown: {
    format: 'detect',
    hooks: {onBrokenMarkdownLinks: 'throw', onBrokenMarkdownImages: 'throw'}
  },
  i18n: {defaultLocale: 'en', locales: ['en']},
  presets: [['classic', {
    docs: {
      sidebarPath: './sidebars.js',
      exclude: ['**/plans/**', '**/specs/**', '**/notes/**', '**/reviews/**', '**/verifications/**'],
      editUrl: 'https://github.com/rizukirr/freyja-web/edit/main/',
      beforeDefaultRemarkPlugins: [preserveDiagramUrls]
    },
    blog: {
      blogTitle: 'Freyja field notes',
      blogDescription: 'Release notes and engineering decisions from the Freyja Rust library.',
      showReadingTime: true,
      blogSidebarTitle: 'Field notes',
      blogSidebarCount: 'ALL',
      onInlineTags: 'throw',
      onUntruncatedBlogPosts: 'throw',
      feedOptions: {type: ['rss', 'atom'], title: 'Freyja field notes', language: 'en'}
    },
    theme: {customCss: './src/css/custom.css'}
  }]],
  themeConfig: {
    image: 'img/social-card.png',
    metadata: [
      {property: 'og:image:alt', content: 'Freyja: Rust agents. Your choice of provider.'},
      {name: 'twitter:image:alt', content: 'Freyja: Rust agents. Your choice of provider.'}
    ],
    colorMode: {defaultMode: 'light', respectPrefersColorScheme: true},
    navbar: {
      title: 'freyja',
      logo: {
        alt: '',
        src: 'img/logo-mark.svg',
        srcDark: 'img/logo-mark-dark.svg',
        width: 28,
        height: 28
      },
      hideOnScroll: false,
      items: [
        {to: '/docs/introduction', label: 'Guide', position: 'left'},
        {to: '/docs/providers', label: 'Providers', position: 'left'},
        {to: '/docs/reference/client', label: 'Reference', position: 'left'},
        {to: '/blog', label: 'Blog', position: 'left'},
        {href: 'https://github.com/rizukirr/freyja', label: 'GitHub', position: 'right'}
      ]
    },
    footer: {
      style: 'light',
      logo: {
        alt: 'Freyja',
        src: 'img/logo-mark.svg',
        srcDark: 'img/logo-mark-dark.svg',
        href: '/',
        width: 28,
        height: 28
      },
      links: [
        {title: 'Read', items: [
          {label: 'Getting started', to: '/docs/getting-started'},
          {label: 'Building an agent', to: '/docs/building-an-agent'},
          {label: 'Field notes', to: '/blog'}
        ]},
        {title: 'Build', items: [
          {label: 'Rust API', href: 'https://docs.rs/freyja'},
          {label: 'Source code', href: 'https://github.com/rizukirr/freyja'},
          {label: 'crates.io', href: 'https://crates.io/crates/freyja'}
        ]}
      ],
      copyright: 'Freyja is open source, under the MIT license.'
    },
    prism: {theme: codeTheme, darkTheme: codeTheme, additionalLanguages: ['rust', 'toml', 'bash', 'json', 'http']},
    tableOfContents: {minHeadingLevel: 2, maxHeadingLevel: 3}
  }
}
