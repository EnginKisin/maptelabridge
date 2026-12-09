import { indexFields } from '../navigation/fields'
import { LOG_LIMITS } from './types'
import type { LogDocument, LogKind, LogNode, LogPart } from './types'

class LogLimit extends Error {}

export function readLogs(content: string): LogDocument {
  const data: LogDocument = { state: 'ready', sources: [], nodes: [], root: null }
  if (!content.trim()) return { ...data, state: 'empty' }
  if (content.length > LOG_LIMITS.characters) return { ...data, state: 'limited' }
  let decodedCharacters = 0
  const looksLikeJson = (text: string) => /^[{[\"]/.test(text.trimStart()) && !/^\[[\p{L}_][\p{L}\p{N}_ .:/-]*\]\s/u.test(text.trimStart())
  const add = (node: LogNode, depth: number) => {
    if (data.nodes.length >= LOG_LIMITS.nodes || depth > LOG_LIMITS.depth) throw new LogLimit()
    data.nodes.push(node)
    return data.nodes.length - 1
  }
  const addSource = (source: string) => {
    decodedCharacters += source.length
    if (decodedCharacters > LOG_LIMITS.decodedCharacters) throw new LogLimit()
    data.sources.push(source)
    return data.sources.length - 1
  }

  const readJson = (source: string, label: string, depth: number, layers: number): number | null => {
    const index = indexFields(source, 'JSON')
    if (index.state === 'limited') throw new LogLimit()
    if (index.state !== 'ready') return null
    const sourceId = addSource(source)
    const ids: number[] = []
    const depths: number[] = []
    for (const location of index.locations) {
      const parent = location.parent === null ? null : ids[location.parent]
      const currentDepth = location.parent === null ? depth : depths[location.parent] + 1
      const arrayItem = parent !== null && data.nodes[parent].kind === 'array' ? /^\[(\d+)\]$/.exec(location.label) : null
      const node: LogNode = {
        label: parent === null ? label : arrayItem ? String(Number(arrayItem[1]) + 1).padStart(2, '0') : location.label,
        kind: location.kind as LogKind, source: sourceId, start: location.valueStart!, end: location.end, children: [],
      }
      const id = add(node, currentDepth)
      ids.push(id); depths.push(currentDepth)
      if (parent !== null) data.nodes[parent].children.push(id)
    }
    for (let position = 0; position < index.locations.length; position++) {
      const node = data.nodes[ids[position]]
      if (node.kind !== 'string') continue
      node.text = JSON.parse(source.slice(node.start, node.end)) as string
      if (layers < LOG_LIMITS.layers) node.parts = readMessage(node.text, depths[position] + 1, layers + 1)
    }
    return ids[0]
  }

  const balancedEnd = (text: string, start: number) => {
    const stack: string[] = []
    let quoted = false, escaped = false
    for (let offset = start; offset < text.length; offset++) {
      const char = text[offset]
      if (quoted) {
        if (escaped) escaped = false
        else if (char === '\\') escaped = true
        else if (char === '"') quoted = false
      } else if (char === '"') quoted = true
      else if (char === '{' || char === '[') {
        stack.push(char)
        if (stack.length > LOG_LIMITS.depth) return null
      } else if (char === '}' || char === ']') {
        if (stack.pop() !== (char === '}' ? '{' : '[')) return null
        if (!stack.length) return offset + 1
      }
    }
    return null
  }

  const readMessage = (text: string, depth: number, layers: number): LogPart[] | undefined => {
    const trimmed = text.trim()
    if (looksLikeJson(trimmed)) {
      const whole = readJson(trimmed, 'JSON', depth, layers)
      if (whole !== null) return [{ node: whole }]
      return undefined
    }
    const parts: LogPart[] = []
    let offset = 0, copied = 0, candidates = 0
    while (offset < text.length && candidates < LOG_LIMITS.candidates) {
      const match = /[\[{]/.exec(text.slice(offset))
      if (!match) break
      const start = offset + match.index
      const end = balancedEnd(text, start)
      candidates++
      if (end === null) break
      const id = readJson(text.slice(start, end), 'JSON', depth, layers)
      if (id !== null) {
        if (start > copied) parts.push({ text: text.slice(copied, start) })
        parts.push({ node: id }); copied = end
      }
      offset = end
    }
    if (!parts.length) return undefined
    if (copied < text.length) parts.push({ text: text.slice(copied) })
    return parts
  }

  try {
    data.root = readJson(content, 'Document', 0, 0)
    if (data.root !== null) return data
    const lines = content.split(/\r\n|\r|\n/)
    if (lines.length > LOG_LIMITS.lines) throw new LogLimit()
    const jsonLines = lines.length > 1 && lines.every(line => {
      if (!line.trim()) return true
      try { JSON.parse(line); return true } catch { return false }
    })
    if (looksLikeJson(content) && !jsonLines) return { state: 'raw', sources: [], nodes: [], root: null }
    const source = addSource(content)
    data.root = add({ label: 'Log entries', kind: 'array', source, start: 0, end: content.length, children: [] }, 0)
    let start = 0
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index]
      if (line.trim()) {
        const label = String(index + 1).padStart(2, '0')
        const id = jsonLines ? readJson(line, label, 1, 0)! : add({ label, kind: 'message', source, start, end: start + line.length, text: line, children: [] }, 1)
        data.nodes[data.root].children.push(id)
        if (!jsonLines) data.nodes[id].parts = readMessage(line, 2, 0)
      }
      start += line.length + (content.slice(start + line.length, start + line.length + 2) === '\r\n' ? 2 : 1)
    }
    return data
  } catch (error) {
    if (error instanceof LogLimit) return { state: 'limited', sources: [], nodes: [], root: null }
    return { state: 'raw', sources: [], nodes: [], root: null }
  }
}

export function logNodeSource(data: LogDocument, id: number): string {
  const node = data.nodes[id]
  return data.sources[node.source].slice(node.start, node.end)
}
