export default {
  guide: [
    {type: 'doc', id: 'index', label: 'Documentation'},
    {type: 'category', label: 'Start here', collapsed: false, items: [
      'introduction', 'getting-started', 'concepts', 'features', 'compare'
    ]},
    {type: 'category', label: 'Core concepts', collapsed: false, items: [
      'guides/agents', 'guides/conversations', 'guides/memory', 'guides/hooks', 'guides/human-approval', 'guides/long-running-agents',
      'guides/multi-agent', 'guides/workflows', 'guides/streaming', 'guides/structured-output', 'guides/media', 'guides/embeddings', 'guides/retrieval', 'guides/mcp', 'guides/batches', 'guides/outages', 'guides/cost', 'guides/observability', 'guides/testing'
    ]},
    {type: 'category', label: 'Build with Freyja', collapsed: false, items: [
      'building-an-agent', 'calling-the-model-directly',
      {type: 'category', label: 'Designing agents', items: [
        'design/system-prompt', 'design/tools', 'design/grounding', 'design/safety', 'design/testing'
      ]},
      {type: 'category', label: 'Recipes', items: [
        {type: 'category', label: 'Build an agent', collapsed: false, items: ['recipes/support-agent', 'recipes/agent-harness', 'recipes/long-term-memory', 'recipes/load-documents', 'recipes/update-documents', 'recipes/agent-skills']},
        {type: 'category', label: 'Chat', collapsed: false, items: ['recipes/ask-a-pdf', 'recipes/long-conversations']}
      ]},
      {type: 'category', label: 'Extending Freyja', link: {type: 'doc', id: 'extending/index'}, items: [
        'extending/storage', 'extending/tool', 'extending/model', 'extending/embedder',
        'extending/vector-store',
        'extending/memory', 'extending/token-counter', 'extending/hook'
      ]}
    ]},
    {type: 'category', label: 'Providers', link: {type: 'doc', id: 'providers/index'}, items: [
      'providers/openai', 'providers/anthropic', 'providers/gemini', 'providers/openai-chat', 'providers/custom'
    ]},
    {type: 'category', label: 'Reference', items: [
      'reference/client', 'reference/requests', 'reference/messages', 'reference/tools',
      'reference/storage', 'reference/responses', 'reference/streaming', 'reference/errors',
      {type: 'category', label: 'Wire formats', items: [
        'reference/wire/openai', 'reference/wire/anthropic', 'reference/wire/gemini', 'reference/wire/openai-chat'
      ]}
    ]},
    {type: 'category', label: 'Contributing', items: [
      'internals/architecture', 'internals/capability-model', 'internals/adding-a-dialect'
    ]}
  ]
}
