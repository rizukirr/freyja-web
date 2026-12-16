import React, {useRef, useState} from 'react'
import Layout from '@theme/Layout'
import Link from '@docusaurus/Link'
import Head from '@docusaurus/Head'
import useDocusaurusContext from '@docusaurus/useDocusaurusContext'
import CodeBlock from '@theme/CodeBlock'
import HeroParticles from '../components/HeroParticles'

const summary = 'Freyja is an open-source Rust library for LLM calls and AI agents, with one request type for OpenAI, Anthropic, Gemini and any compatible endpoint.'

function StructuredData() {
  const {siteConfig} = useDocusaurusContext()
  const site = `${siteConfig.url}${siteConfig.baseUrl}`
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareSourceCode',
        '@id': `${site}#software`,
        name: 'Freyja',
        description: summary,
        url: site,
        image: `${site}img/social-card.png`,
        programmingLanguage: 'Rust',
        codeRepository: 'https://github.com/rizukirr/Freyja',
        license: 'https://opensource.org/licenses/MIT',
        isAccessibleForFree: true,
        sameAs: ['https://github.com/rizukirr/Freyja', 'https://crates.io/crates/freyja', 'https://docs.rs/freyja'],
        author: {'@id': 'https://github.com/rizukirr#person'}
      },
      {
        '@type': 'Person',
        '@id': 'https://github.com/rizukirr#person',
        name: 'rizuki',
        url: 'https://github.com/rizukirr',
        sameAs: ['https://github.com/rizukirr']
      }
    ]
  }
  return (
    <Head>
      <script type="application/ld+json">{JSON.stringify(data)}</script>
    </Head>
  )
}

const providers = [
  {name: 'OpenAI', preset: 'OpenAi'},
  {name: 'Anthropic', preset: 'Anthropic'},
  {name: 'Gemini', preset: 'Gemini'}
]

function ProviderExample() {
  const [selected, setSelected] = useState(0)
  const tabs = useRef([])
  const code = `use freyja::{Agent, Client, EndpointPreset};

let client = Client::from_env(
    EndpointPreset::${providers[selected].preset}
)?;

let agent = Agent::new(client)
    .system("Answer in one short sentence.");

let result = agent.ask("What is Rust?").await?;
println!("{}", result.answer);`

  function handleKeyDown(event, index) {
    let next
    if (event.key === 'ArrowRight') next = (index + 1) % providers.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + providers.length) % providers.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = providers.length - 1
    else return
    event.preventDefault()
    setSelected(next)
    tabs.current[next]?.focus()
  }

  return (
    <div className="provider-workbench">
      <div className="provider-tabs" role="tablist" aria-label="Example provider">
        {providers.map((provider, index) => (
          <button key={provider.preset} ref={element => {tabs.current[index] = element}}
            className="provider-tab" role="tab" id={`provider-${index}`}
            aria-selected={selected === index} aria-controls="provider-code"
            tabIndex={selected === index ? 0 : -1} type="button"
            onClick={() => setSelected(index)} onKeyDown={event => handleKeyDown(event, index)}>
            {provider.name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="provider-code" aria-labelledby={`provider-${selected}`} tabIndex={0}>
        <CodeBlock language="rust">{code}</CodeBlock>
      </div>
      <div className="workbench-note">
        <span>Switch providers. Keep your agent.</span>
        <InstallCommand />
      </div>
    </div>
  )
}

function InstallCommand() {
  const [copied, setCopied] = useState(false)
  const command = 'cargo add freyja'

  async function copy() {
    try {
      await navigator.clipboard.writeText(command)
    } catch {
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="install-command">
      <code><span aria-hidden="true">$ </span>{command}</code>
      <button type="button" onClick={copy} aria-label={copied ? 'Copied' : 'Copy install command'}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

export default function Home() {
  const heroRef = useRef(null)
  const [motionPaused, setMotionPaused] = useState(false)

  return (
    <Layout title="Rust library for provider-neutral AI agents" description={summary}>
      <StructuredData />
      <main>
        <section ref={heroRef} className="hero-stage" aria-labelledby="hero-heading">
          <HeroParticles hostRef={heroRef} paused={motionPaused} />
          <div className="home-hero site-width">
            <div className="opening-layout">
              <div className="intro-copy">
                <h1 id="hero-heading">One agent,<br />Any Model</h1>
                <p>Build provider-neutral AI agents with typed Rust tools.</p>
                <div className="intro-actions">
                  <Link className="primary-action" to="/docs/getting-started">Get started</Link>
                  <Link className="text-action" href="https://docs.rs/freyja">Read the API</Link>
                </div>
              </div>
              <ProviderExample />
            </div>
            <div className="installation">
              <span>Rust 1.88 or later</span>
              <span className="development-note">Pre-1.0, unstable API.</span>
              <button type="button" className="motion-toggle" aria-pressed={motionPaused}
                onClick={() => setMotionPaused(value => !value)}>
                {motionPaused ? 'Play background' : 'Pause background'}
              </button>
            </div>
          </div>
        </section>
        <section className="reading-section" aria-labelledby="reading-heading">
          <div className="site-width">
            <div className="reading-head">
              <h2 id="reading-heading">A path from<br />prompt to agent.</h2>
              <p>{summary}</p>
            </div>
            <div className="reading-links">
              <Link to="/docs/getting-started"><h3>Make your first call</h3><p>Install, configure, and send.</p></Link>
              <Link to="/docs/building-an-agent"><h3>Build an agent</h3><p>Turn Rust functions into tools.</p></Link>
              <Link to="/docs/providers"><h3>Choose your provider</h3><p>Dialects, endpoints, and capability boundaries.</p></Link>
            </div>
          </div>
        </section>
        <section className="agent-section site-width" aria-labelledby="agent-heading">
          <div className="agent-copy">
            <h2 id="agent-heading">Rust types in.<br />Tools out.</h2>
            <p><code>#[tool]</code> derives the argument schema and executor. The agent runs the loop. Your storage keeps the transcript.</p>
            <Link className="text-action" to="/docs/reference/tools">Explore typed tools</Link>
          </div>
          <div className="agent-example">
            <CodeBlock language="rust">{`#[tool(description = "adds two numbers")]
fn add(a: i64, b: i64) -> i64 {
    a + b
}

let agent = Agent::new(client)
    .tool(add)
    .memory(Window::last(20));`}</CodeBlock>
          </div>
        </section>
      </main>
    </Layout>
  )
}
