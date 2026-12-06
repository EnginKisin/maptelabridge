import type { DiscoveredField, FieldDiscovery } from './types'
import type { FieldLocation } from '../navigation/fields'
import { canonicalPath } from './paths'

export interface FieldPathPart { path: string; label: string }
export interface FieldGroup { type: 'group'; path: string; label: string; count: number; children: FieldReviewEntry[] }
export type FieldReviewEntry = FieldGroup | { type: 'field'; field: DiscoveredField }
export interface FieldExample { text: string; location: FieldLocation; occurrences: number }

export function fieldPathParts(path: string): FieldPathPart[] {
  const parts: FieldPathPart[] = []
  let prefix = ''
  for (const match of path.matchAll(/\[(?:"(?:\\.|[^"\\])*"|\d*)\]|[^.[\]]+/g)) {
    const token = match[0]
    prefix += token.startsWith('[') || !prefix ? token : `.${token}`
    if (/^\[\d*\]$/.test(token) && parts.length) {
      parts[parts.length - 1] = { path: prefix, label: parts[parts.length - 1].label + token }
    } else {
      const label: string = token.startsWith('["') ? JSON.parse(token.slice(1, -1)) : token
      parts.push({ path: prefix, label: label || '(empty key)' })
    }
  }
  return parts
}

export function groupDiscoveredFields(fields: DiscoveredField[]): FieldReviewEntry[] {
  const roots: FieldReviewEntry[] = []
  const groups = new Map<string, FieldGroup>()
  for (const field of fields) {
    let children = roots
    for (const part of fieldPathParts(field.path).slice(0, -1)) {
      let group = groups.get(part.path)
      if (!group) {
        group = { type: 'group', ...part, count: 0, children: [] }
        groups.set(part.path, group)
        children.push(group)
      }
      group.count++
      children = group.children
    }
    children.push({ type: 'field', field })
  }
  return roots
}

export function fieldGroupPaths(entries: FieldReviewEntry[]): string[] {
  return entries.flatMap(entry => entry.type === 'group' ? [entry.path, ...fieldGroupPaths(entry.children)] : [])
}

export function fieldSampleContent(example: FieldExample, content: string): string {
  return content.slice(example.location.valueStart ?? example.location.start, example.location.end)
}

export function fieldExamples(discovery: FieldDiscovery, content: string): Map<string, FieldExample> {
  const result = new Map<string, FieldExample>()
  if (discovery.navigation?.state !== 'ready') return result
  const paths = new Set(discovery.fields.map(field => field.path))
  const elementParents = new Set(discovery.navigation.locations.filter(location => location.kind === 'element' && location.parent !== null).map(location => location.parent))
  for (const [index, location] of discovery.navigation.locations.entries()) {
    const path = canonicalPath(location.path, discovery.format)
    if (!path || !paths.has(path)) continue
    const existing = result.get(path)
    if (existing) { existing.occurrences++; continue }
    const mixed = location.kind === 'element' && elementParents.has(index)
    const sampleStart = location.valueStart ?? (mixed ? location.start : undefined)
    const value = sampleStart === undefined ? location.preview || '' : content.slice(sampleStart, Math.min(location.end, sampleStart + 161))
    const compact = location.valueStart !== undefined && location.kind === 'string' ? value : value.replace(/\s+/g, ' ').trim()
    const shortened = compact.slice(0, 160).replace(/[\ud800-\udbff]$/, '')
    const more = sampleStart === undefined ? (location.preview?.length || 0) >= 161 : location.end - sampleStart > 160
    const text = shortened ? shortened + (more || shortened.length < compact.length ? '…' : '') : '(empty)'
    result.set(path, { text, location, occurrences: 1 })
  }
  return result
}
