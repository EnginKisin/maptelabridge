import type { MappingRow, Side } from '../../models/workspace'
import { newMapping } from '../../models/workspace'
import { canonicalPath } from './paths'
import type { FieldDiscovery } from './types'

export function fieldPresence(path: string, discovery: FieldDiscovery, known = new Set(discovery.knownPaths)): 'present' | 'missing' | 'unknown' {
  const canonical = canonicalPath(path, discovery.format)
  if (!canonical) return 'unknown'
  if (known.has(canonical)) return 'present'
  if (discovery.state !== 'ready') return 'unknown'
  if (discovery.unknownDescendants.some(prefix => !prefix || canonical === prefix || canonical.startsWith(`${prefix}.`) || canonical.startsWith(`${prefix}[`))) return 'unknown'
  return 'missing'
}
export function unmappedFields(rows: MappingRow[], discovery: FieldDiscovery, side: Side) {
  const mapped = new Set(rows.map(row => canonicalPath(row[side], discovery.format)))
  return discovery.fields.filter(field => !mapped.has(field.path))
}
export function addDiscoveredFields(rows: MappingRow[], discovery: FieldDiscovery, side: Side, paths: string[]): MappingRow[] {
  const requested = new Set(paths)
  const available = unmappedFields(rows, discovery, side).filter(field => requested.has(field.path))
  if (rows.length + available.length > 10_000) throw new Error('A workspace can contain at most 10,000 mapping rows.')
  if (!available.length) return rows
  return [...rows, ...available.map(field => ({ ...newMapping(), [side]: field.path }))]
}

export function matchDiscoveredFields(rows: MappingRow[], discoveries: Record<Side, FieldDiscovery>, source: string, target: string): MappingRow[] {
  return matchDiscoveredFieldPairs(rows, discoveries, [{ source, target }])
}

export interface FieldMatch { source: string; target: string; constant?: boolean; defaultValue?: string }

export function fieldMatchKey(pair: FieldMatch, discoveries: Record<Side, FieldDiscovery>): string {
  return JSON.stringify([canonicalPath(pair.source, discoveries.source.format), canonicalPath(pair.target, discoveries.target.format)])
}

export function matchDiscoveredFieldPairs(rows: MappingRow[], discoveries: Record<Side, FieldDiscovery>, pairs: FieldMatch[]): MappingRow[] {
  if (!pairs.length) return rows
  const paths = { source: new Set(discoveries.source.fields.map(field => field.path)), target: new Set(discoveries.target.fields.map(field => field.path)) }
  const existing = new Set(rows.map(row => fieldMatchKey(row, discoveries)))
  for (const pair of pairs) {
    const key = fieldMatchKey(pair, discoveries)
    const ready = (side: Side) => discoveries[side].state === 'ready' || discoveries[side].state === 'limited'
    const validSource = pair.constant ? pair.source === '' : ready('source') && paths.source.has(pair.source)
    if (!validSource || !ready('target') || !paths.target.has(pair.target) || existing.has(key)) return rows
    existing.add(key)
  }
  if (rows.length + pairs.length > 10_000) throw new Error('A workspace can contain at most 10,000 mapping rows.')
  return [...rows, ...pairs.map(pair => ({ ...newMapping(), source: pair.source, target: pair.target, rule: pair.constant ? 'Constant' as const : 'Direct' as const, defaultValue: pair.constant ? pair.defaultValue ?? '' : '' }))]
}
