import type { CSSProperties, ReactNode } from 'react'

import type { RichNode } from '@/entities/bulletin/model/types'

const ALIGNS = new Set(['left', 'center', 'right', 'justify'])

function alignStyle(node: RichNode): CSSProperties | undefined {
  const align = node.attrs?.textAlign
  return typeof align === 'string' && ALIGNS.has(align) && align !== 'left'
    ? { textAlign: align as CSSProperties['textAlign'] }
    : undefined
}

function renderText(node: RichNode, key: number): ReactNode {
  let out: ReactNode = node.text ?? ''
  for (const mark of node.marks ?? []) {
    if (mark.type === 'bold') out = <strong>{out}</strong>
    if (mark.type === 'italic') out = <em>{out}</em>
    if (mark.type === 'underline') out = <u>{out}</u>
    if (mark.type === 'strike') out = <s>{out}</s>
  }
  return <span key={key}>{out}</span>
}

function renderChildren(node: RichNode) {
  return (node.content ?? []).map((child, i) => renderNode(child, i))
}

function renderNode(node: RichNode, key: number): ReactNode {
  switch (node.type) {
    case 'text':
      return renderText(node, key)
    case 'hardBreak':
      return <br key={key} />
    case 'paragraph':
      return (
        <p key={key} style={alignStyle(node)}>
          {node.content?.length ? renderChildren(node) : <br />}
        </p>
      )
    case 'heading':
      return node.attrs?.level === 3 ? (
        <h3 key={key} style={alignStyle(node)}>
          {renderChildren(node)}
        </h3>
      ) : (
        <h2 key={key} style={alignStyle(node)}>
          {renderChildren(node)}
        </h2>
      )
    case 'bulletList':
      return <ul key={key}>{renderChildren(node)}</ul>
    case 'orderedList':
      return <ol key={key}>{renderChildren(node)}</ol>
    case 'listItem':
      return <li key={key}>{renderChildren(node)}</li>
    case 'doc':
      return <div key={key}>{renderChildren(node)}</div>
    default:
      return node.content ? <div key={key}>{renderChildren(node)}</div> : null
  }
}

export function RichText({ doc }: { doc: RichNode }) {
  return <>{renderChildren(doc)}</>
}
