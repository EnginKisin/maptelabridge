import { logNodeSource, readLogs } from './parse'
import { LOG_LIMITS } from './types'
import type { LogPresentation } from './types'

const DISPLAY_LIMIT = 8 * 1024 * 1024
class DisplayLimit extends Error {}
const bounded = (text: string) => {
  if (text.length > DISPLAY_LIMIT) throw new DisplayLimit()
  return text
}
const indent = (text: string) => text.split('\n').map(line => '  ' + line).join('\n')
const structuredText = (text: string) => /[\{\[]\s*(?:["{\[\d-]|\.\.\.)/.test(text)

function arrangePartial(text: string, layer = 0): string {
  const output: string[] = []
  let depth = 0, lineStart = true, pendingSpace = false
  const write = (value: string) => {
    if (lineStart) { output.push('  '.repeat(Math.min(depth, LOG_LIMITS.depth))); lineStart = false }
    else if (pendingSpace && output.length && !/[\s\[{:]$/.test(output[output.length - 1])) output.push(' ')
    pendingSpace = false
    output.push(value)
  }
  const newline = () => {
    pendingSpace = false
    if (!lineStart) output.push('\n')
    lineStart = true
  }
  for (let offset = 0; offset < text.length;) {
    const char = text[offset]
    if (/\s/.test(char)) { pendingSpace = true; offset++; continue }
    if (char === '"') {
      const start = offset++
      let closed = false
      while (offset < text.length) {
        const next = text[offset++]
        if (next === '\\' && offset < text.length) offset++
        else if (next === '"') { closed = true; break }
      }
      const token = text.slice(start, offset)
      const after = text.slice(offset).trimStart()
      if (after.startsWith(':')) { write(token); continue }
      let decoded: string
      try { decoded = JSON.parse(token) as string }
      catch {
        const body = token.slice(1, closed ? -1 : undefined)
        decoded = body.replace(/\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4})/g, escape => JSON.parse('"' + escape + '"') as string)
      }
      if (layer < LOG_LIMITS.layers && structuredText(decoded)) {
        const arranged = arrangePartial(decoded, layer + 1)
        write(arranged.replace(/\n/g, '\n' + '  '.repeat(Math.min(depth, LOG_LIMITS.depth))))
      } else write(token)
      continue
    }
    if (char === '[') {
      const tag = /^\[[\p{L}_][\p{L}\p{N}_ .:/-]*\](?=\s|$)/u.exec(text.slice(offset))
      if (tag) { write(tag[0]); offset += tag[0].length; continue }
    }
    if (char === '{' || char === '[') {
      write(char); depth++; offset++
      if (!/^[\s]*[}\]]/.test(text.slice(offset))) newline()
    } else if (char === '}' || char === ']') {
      depth = Math.max(0, depth - 1)
      if (!/[{[]$/.test(output[output.length - 1] || '')) newline()
      write(char); offset++
    } else if (char === ',') { write(','); newline(); offset++ }
    else if (char === ':') { write(': '); offset++ }
    else {
      const start = offset++
      while (offset < text.length && !/[\s{}\[\],:"]/.test(text[offset])) offset++
      write(text.slice(start, offset))
    }
  }
  return bounded(output.join('').trim())
}

export function presentLogs(content: string): LogPresentation {
  if (!content.trim()) return { text: '', state: 'empty' }
  if (content.length > LOG_LIMITS.characters) return { text: content.slice(0, LOG_LIMITS.characters), state: 'limited' }
  try {
    const data = readLogs(content)
    if (data.state === 'limited') return { text: content, state: 'limited' }
    if (data.state === 'raw' || data.root === null) return { text: arrangePartial(content), state: 'partial' }
    let partial = false
    const render = (id: number, message = false): string => {
      const node = data.nodes[id]
      if (node.kind === 'object' || node.kind === 'array') {
        const object = node.kind === 'object'
        const entries = node.children.map(child => {
          const value = render(child, !object)
          return object ? JSON.stringify(data.nodes[child].label) + ': ' + value : value
        })
        if (id === data.root && node.label === 'Log entries') return bounded(entries.join('\n\n'))
        if (!entries.length) return object ? '{}' : '[]'
        return bounded((object ? '{\n' : '[\n') + indent(entries.join(',\n')) + (object ? '\n}' : '\n]'))
      }
      if (node.parts?.length) return bounded(node.parts.map(part => part.node === undefined ? part.text || '' : render(part.node)).join(''))
      if (node.kind === 'message' || node.kind === 'string' && (message || structuredText(node.text || ''))) {
        const text = node.text || ''
        if (structuredText(text)) { partial = true; return arrangePartial(text) }
        return text
      }
      return logNodeSource(data, id)
    }
    return { text: bounded(render(data.root)), state: partial ? 'partial' : 'ready' }
  } catch {
    return { text: content, state: 'limited' }
  }
}
