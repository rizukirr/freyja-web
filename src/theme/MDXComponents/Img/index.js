import React from 'react'
import ConceptsWireFormats from '@site/static/img/diagrams/concepts-wire-formats.svg'
import AgentToolLoop from '@site/static/img/diagrams/agent-tool-loop.svg'
import ArchitectureCrateLayout from '@site/static/img/diagrams/architecture-crate-layout.svg'
import ArchitectureRequestFlow from '@site/static/img/diagrams/architecture-request-flow.svg'
import ArchitectureStreamingPipeline from '@site/static/img/diagrams/architecture-streaming-pipeline.svg'
import CapabilityThreeLayers from '@site/static/img/diagrams/capability-three-layers.svg'
import CapabilityRefusalLaw from '@site/static/img/diagrams/capability-refusal-law.svg'
import CapabilityFailureAsymmetry from '@site/static/img/diagrams/capability-failure-asymmetry.svg'
import CapabilityNeutralVsHatch from '@site/static/img/diagrams/capability-neutral-vs-hatch.svg'
import CapabilityRackAndEngines from '@site/static/img/diagrams/capability-rack-and-engines.svg'
import CapabilityBuildPipeline from '@site/static/img/diagrams/capability-build-pipeline.svg'
import DialectModuleLayout from '@site/static/img/diagrams/dialect-module-layout.svg'
import StorageConversationFlow from '@site/static/img/diagrams/storage-conversation-flow.svg'
import StreamingEventAssembly from '@site/static/img/diagrams/streaming-event-assembly.svg'

const DIAGRAMS = {
  'concepts-wire-formats': ConceptsWireFormats,
  'agent-tool-loop': AgentToolLoop,
  'architecture-crate-layout': ArchitectureCrateLayout,
  'architecture-request-flow': ArchitectureRequestFlow,
  'architecture-streaming-pipeline': ArchitectureStreamingPipeline,
  'capability-three-layers': CapabilityThreeLayers,
  'capability-refusal-law': CapabilityRefusalLaw,
  'capability-failure-asymmetry': CapabilityFailureAsymmetry,
  'capability-neutral-vs-hatch': CapabilityNeutralVsHatch,
  'capability-rack-and-engines': CapabilityRackAndEngines,
  'capability-build-pipeline': CapabilityBuildPipeline,
  'dialect-module-layout': DialectModuleLayout,
  'storage-conversation-flow': StorageConversationFlow,
  'streaming-event-assembly': StreamingEventAssembly
}

export default function MDXImg(props) {
  const match = typeof props.src === 'string' && props.src.match(/\/img\/diagrams\/([a-z0-9-]+)\.svg$/)
  const Diagram = match ? DIAGRAMS[match[1]] : null
  if (Diagram) {
    return (
      <span className="doc-diagram" data-diagram={match[1]}>
        <Diagram role="img" aria-label={props.alt || match[1]} className="doc-diagram__svg" />
      </span>
    )
  }
  return <img decoding="async" loading="lazy" {...props} />
}
