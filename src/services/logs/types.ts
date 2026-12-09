export const LOG_LIMITS = { characters: 2 * 1024 * 1024, decodedCharacters: 4 * 1024 * 1024, nodes: 20_000, depth: 64, layers: 4, candidates: 32, lines: 5000 } as const
export type LogKind = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null' | 'message'
export interface LogPart { text?: string; node?: number }
export interface LogNode {
  label: string
  kind: LogKind
  source: number
  start: number
  end: number
  children: number[]
  text?: string
  parts?: LogPart[]
}
export interface LogDocument {
  state: 'ready' | 'raw' | 'empty' | 'limited'
  sources: string[]
  nodes: LogNode[]
  root: number | null
}
export interface LogPresentation {
  text: string
  state: 'ready' | 'partial' | 'empty' | 'limited'
}
