import type { ReactNode } from 'react'

import {
  columnPercents,
  imageStyle,
  paragraphStyle,
  safeImageSrc,
  tableBox,
  tableLines,
  textStyle,
} from '@/entities/bulletin/model/rich'
import type { RichNode } from '@/entities/bulletin/model/types'

function renderText(node: RichNode, key: number): ReactNode {
  let out: ReactNode = node.text ?? ''
  for (const mark of node.marks ?? []) {
    if (mark.type === 'bold') out = <strong>{out}</strong>
    if (mark.type === 'italic') out = <em>{out}</em>
    if (mark.type === 'underline') out = <u>{out}</u>
    if (mark.type === 'strike') out = <s>{out}</s>
    if (mark.type === 'textStyle') out = <span style={textStyle(mark.attrs)}>{out}</span>
    if (mark.type === 'label') out = <span data-label="">{out}</span>
  }
  return <span key={key}>{out}</span>
}

function renderChildren(node: RichNode) {
  return (node.content ?? []).map((child, i) => renderNode(child, i))
}

function cellProps(node: RichNode) {
  const colSpan = Number(node.attrs?.colspan) || 1
  const rowSpan = Number(node.attrs?.rowspan) || 1
  return { colSpan: colSpan > 1 ? colSpan : undefined, rowSpan: rowSpan > 1 ? rowSpan : undefined }
}

function renderTable(node: RichNode, key: number) {
  const widths = columnPercents(node)
  return (
    <table key={key} data-lines={tableLines(node.attrs)} data-box={tableBox(node.attrs)}>
      {widths && (
        <colgroup>
          {widths.map((w, i) => (
            <col key={i} style={{ width: `${w}%` }} />
          ))}
        </colgroup>
      )}
      <tbody>{renderChildren(node)}</tbody>
    </table>
  )
}

function renderNode(node: RichNode, key: number): ReactNode {
  switch (node.type) {
    case 'text':
      return renderText(node, key)
    case 'hardBreak':
      return <br key={key} />
    case 'paragraph':
      return (
        <p key={key} style={paragraphStyle(node.attrs)}>
          {node.content?.length ? renderChildren(node) : <br />}
        </p>
      )
    case 'heading':
      return node.attrs?.level === 3 ? (
        <h3 key={key} style={paragraphStyle(node.attrs)}>
          {renderChildren(node)}
        </h3>
      ) : (
        <h2 key={key} style={paragraphStyle(node.attrs)}>
          {renderChildren(node)}
        </h2>
      )
    case 'bulletList':
      return <ul key={key}>{renderChildren(node)}</ul>
    case 'orderedList':
      return <ol key={key}>{renderChildren(node)}</ol>
    case 'listItem':
      return <li key={key}>{renderChildren(node)}</li>
    case 'horizontalRule':
      return <hr key={key} />
    case 'image': {
      const src = safeImageSrc(node.attrs?.src)
      return src ? <img key={key} src={src} alt="" style={imageStyle(node.attrs)} /> : null
    }
    case 'table':
      return renderTable(node, key)
    case 'tableRow':
      return <tr key={key}>{renderChildren(node)}</tr>
    case 'tableHeader':
      return (
        <th key={key} {...cellProps(node)}>
          {renderChildren(node)}
        </th>
      )
    case 'tableCell':
      return (
        <td key={key} {...cellProps(node)}>
          {renderChildren(node)}
        </td>
      )
    case 'doc':
      return <div key={key}>{renderChildren(node)}</div>
    default:
      return node.content ? <div key={key}>{renderChildren(node)}</div> : null
  }
}

export function RichText({ doc }: { doc: RichNode }) {
  return <>{renderChildren(doc)}</>
}
