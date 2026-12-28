const DIRECTIVES = {
  Shebang: /^/,
  Line: /^\s*(eslint-disable-(next-)?line|@ts-expect-error)(\s|$)|^\/\s*<reference\s/,
  Block: /^\s*(eslint-(enable|disable(-(next-)?line)?)|@ts-expect-error)(\s|$)|^\s*@vite-ignore\s*$/,
}

const EMOJI = /(?:\p{RGI_Emoji}|\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)(?!\uFE0E)/gv

function isBanned(comment) {
  return !DIRECTIVES[comment.type].test(comment.value)
}

function renderJsxText(raw) {
  const lines = raw.split(/\r?\n/)
  return lines
    .map((line, i) => (i > 0 ? line.replace(/^[ \t]+/, '') : line))
    .map((line, i) => (i < lines.length - 1 ? line.replace(/[ \t]+$/, '') : line))
    .filter(Boolean)
    .join(' ')
}

function removeContainer(source, container) {
  const siblings = container.parent.children
  const index = siblings.indexOf(container)
  const [before, after] = [siblings[index - 1], siblings[index + 1]].map((node) =>
    node?.type === 'JSXText' ? source.getText(node) : '',
  )
  const range = [container.range[0] - before.length, container.range[1] + after.length]
  const rendered = renderJsxText(before) + renderJsxText(after)

  const ownLine = /\n[ \t]*$/.test(before) && /^[ \t]*\r?\n/.test(after)
  const joined = ownLine
    ? before.replace(/[ \t]*$/, '') + after.replace(/^[ \t]*\r?\n/, '')
    : /^[ \t]*\r?\n/.test(after)
      ? before.replace(/[ \t]*$/, '') + after
      : before + after
  if (renderJsxText(joined) === rendered) return { range, text: joined }

  const [space] = before.match(/[ \t]*$/)
  const text = before.slice(0, before.length - space.length)
  if (renderJsxText(text) + space + renderJsxText(after) === rendered) {
    return { range, text: `${text}{'${space}'}${after}` }
  }
  return { range, text: `${before}{''}${after}` }
}

function removeFromGap(source, comment) {
  const prev = source.getTokenBefore(comment)
  if (prev?.value === '<' && source.getText(comment).startsWith('//*')) return null
  const next = source.getTokenAfter(comment)
  const range = [prev?.range[1] ?? 0, next?.range[0] ?? source.text.length]
  const tight = /^[([]$/.test(prev?.value) || /^[)\],;]$/.test(next?.value)
  const comments = source.getAllComments().filter((c) => c.range[0] >= range[0] && c.range[1] <= range[1])

  let text = ''
  let position = range[0]
  for (const gapComment of comments) {
    const [start, end] = gapComment.range
    text += source.text.slice(position, start)
    position = end
    if (!isBanned(gapComment)) {
      text += source.text.slice(start, end)
      continue
    }
    const rest = source.text.slice(end, range[1])
    const [space] = rest.match(/^[ \t]*/)
    const lineBreak = rest.slice(space.length).match(/^\r?\n/)?.[0]
    const startsLine = /\n[ \t]*$/.test(text) || (!prev && /^[ \t]*$/.test(text))
    const endsLine = lineBreak !== undefined || (!next && space.length === rest.length)

    if (endsLine) {
      text = text.replace(/[ \t]*$/, '')
      if (startsLine) position += space.length + (lineBreak?.length ?? 0)
      continue
    }
    position += space.length
    if (startsLine) continue
    text = text.replace(/[ \t]*$/, '')
    if (/[\n\r\u2028\u2029]/.test(source.text.slice(start, end))) text += '\n'
    else if (!tight) text += ' '
  }
  return { range, text: text + source.text.slice(position, range[1]) }
}

function removeComment(source, comment) {
  const node = source.getNodeByRangeIndex(comment.range[0])
  const onlyBanned = node?.type === 'JSXEmptyExpression' && source.getCommentsInside(node.parent).every(isBanned)
  return onlyBanned ? removeContainer(source, node.parent) : removeFromGap(source, comment)
}

export const noComments = {
  meta: { type: 'suggestion', fixable: 'code' },
  create(context) {
    const source = context.sourceCode
    return {
      Program() {
        for (const comment of source.getAllComments().filter(isBanned)) {
          context.report({
            loc: comment.loc,
            message: '주석을 쓰지 않는다. 동작에 필요한 지시 주석만 쓴다.',
            fix(fixer) {
              const removal = removeComment(source, comment)
              return removal && fixer.replaceTextRange(removal.range, removal.text)
            },
          })
        }
      },
    }
  },
}

export const noEmoji = {
  create(context) {
    const source = context.sourceCode
    return {
      Program() {
        for (const { 0: emoji, index } of source.text.matchAll(EMOJI)) {
          context.report({
            loc: { start: source.getLocFromIndex(index), end: source.getLocFromIndex(index + emoji.length) },
            message: '이모지를 쓰지 않는다. 사용자가 요청한 이모지는 eslint-disable-next-line으로 허용한다.',
          })
        }
      },
    }
  },
}
