import { describe, expect, it } from 'vitest'
import { logNodeSource, readLogs } from './parse'
import { LOG_LIMITS } from './types'

describe('Read-only log interpretation', () => {
  it('reads arbitrary group names, ordered messages and empty groups', () => {
    const content = JSON.stringify({ 'any.service.method': ['refundedAmount 329200', 'balances {"card":329200,"points":0}'], 'empty.other': [] })
    const data = readLogs(content)
    expect(data.state).toBe('ready')
    const group = data.nodes.find(node => node.label === 'any.service.method')!
    expect(group.children.map(id => data.nodes[id].text)).toEqual(['refundedAmount 329200', 'balances {"card":329200,"points":0}'])
    expect(data.nodes.find(node => node.label === 'empty.other')?.children).toEqual([])
    expect(data.nodes.find(node => node.label === 'card')?.kind).toBe('number')
  })

  it('opens JSON in any string field without changing its string type', () => {
    const inner = '{"data":[{"id":9007199254740993,"id":-0,"amount":1e400}],"x":1,"x":2}'
    const content = JSON.stringify({ statusCode: 200, arbitraryEnvelope: inner })
    const data = readLogs(content)
    const envelope = data.nodes.find(node => node.label === 'arbitraryEnvelope')!
    expect(envelope.kind).toBe('string')
    expect(envelope.text).toBe(inner)
    expect(logNodeSource(data, data.nodes.indexOf(envelope))).toBe(JSON.stringify(inner))
    expect(envelope.parts).toHaveLength(1)
    expect(data.nodes.map((node, id) => node.label === 'id' ? logNodeSource(data, id) : null).filter(Boolean)).toEqual(['9007199254740993', '-0'])
    expect(logNodeSource(data, data.nodes.findIndex(node => node.label === 'amount'))).toBe('1e400')
    expect(data.nodes.filter(node => node.label === 'x')).toHaveLength(2)
  })

  it('recognizes bracketed tags and multiple JSON fragments with prefixes and suffixes', () => {
    const text = '[CUSTOM_SERVICE] SUCCESS {"request":{"id":1}} then [1,2] done'
    const data = readLogs(JSON.stringify({ anything: [text] }))
    const message = data.nodes.find(node => node.text === text)!
    expect(message.parts?.filter(part => part.node !== undefined)).toHaveLength(2)
    expect(message.parts?.filter(part => part.text).map(part => part.text)).toEqual(['[CUSTOM_SERVICE] SUCCESS ', ' then ', ' done'])
    expect(readLogs(text).nodes.some(node => node.label === 'request')).toBe(true)
  })

  it('handles escaped quotes, braces inside strings, Unicode and decoded newlines safely', () => {
    const inner = JSON.stringify({ address: 'First line\nİstanbul 😃', text: 'a } brace and "quote"', path: 'C:\\tmp\\file' })
    const message = 'request ' + inner
    const data = readLogs(JSON.stringify({ logs: [message] }))
    expect(data.nodes.find(node => node.label === 'address')?.text).toBe('First line\nİstanbul 😃')
    expect(data.nodes.find(node => node.label === 'text')?.text).toBe('a } brace and "quote"')
    expect(data.nodes.find(node => node.label === 'path')?.text).toBe('C:\\tmp\\file')
    expect(data.nodes.find(node => node.label === '01')?.text).toBe(message)
  })

  it('supports nested JSON string layers without unescaping unrelated text', () => {
    const data = readLogs(JSON.stringify({ nested: JSON.stringify(JSON.stringify({ value: 42 })), literal: 'C:\\new\\test', id: '00123', flag: 'true' }))
    expect(data.nodes.find(node => node.label === 'value')?.kind).toBe('number')
    for (const label of ['literal', 'id', 'flag']) expect(data.nodes.find(node => node.label === label)?.parts).toBeUndefined()
    expect(data.nodes.find(node => node.label === 'literal')?.text).toBe('C:\\new\\test')
  })

  it('keeps truncated outer JSON raw instead of presenting random inner fragments', () => {
    for (const input of ['{"body":"{\\"data\\":[ ... cut', '{"httpMethod":"POST", ... "other":[]}', '[{"a":1},', '{\n "a":1,\n broken\n}']) {
      expect(readLogs(input)).toEqual({ state: 'raw', sources: [], nodes: [], root: null })
    }
    const data = readLogs(JSON.stringify({ logs: ['response {"data":[1,2]'] }))
    expect(data.nodes.find(node => node.label === '01')?.text).toBe('response {"data":[1,2]')
    expect(data.nodes.find(node => node.label === '01')?.parts).toBeUndefined()
  })

  it('reads JSON Lines and plain log lines with CRLF, blank lines and original ranges', () => {
    const jsonLines = '{"id":9007199254740993}\r\n\r\n{"id":2}'
    const data = readLogs(jsonLines)
    expect(data.state).toBe('ready')
    expect(data.nodes[data.root!].children.map(id => data.nodes[id].label)).toEqual(['01', '03'])
    expect(data.nodes.map((node, id) => node.label === 'id' ? logNodeSource(data, id) : null).filter(Boolean)).toEqual(['9007199254740993', '2'])
    const lines = readLogs('started\r\n\r\nrequest {"a":1}\nfinished')
    expect(lines.nodes[lines.root!].children.map(id => logNodeSource(lines, id))).toEqual(['started', 'request {"a":1}', 'finished'])
  })

  it('keeps literal special keys, duplicate groups and HTML text as data', () => {
    const data = readLogs('{"__proto__":{"polluted":true},"a.b":["<img src=x onerror=alert(1)>"],"a.b":[]}')
    expect(data.nodes.filter(node => node.label === 'a.b')).toHaveLength(2)
    expect(data.nodes.find(node => node.label === '01')?.text).toBe('<img src=x onerror=alert(1)>')
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('bounds size, node count, nesting, decoded layers and line count', () => {
    expect(readLogs('')).toMatchObject({ state: 'empty', root: null })
    expect(readLogs('x'.repeat(LOG_LIMITS.characters + 1))).toMatchObject({ state: 'limited', nodes: [] })
    expect(readLogs(JSON.stringify(Array.from({ length: LOG_LIMITS.nodes }, (_, id) => id)))).toMatchObject({ state: 'limited', nodes: [] })
    expect(readLogs('['.repeat(LOG_LIMITS.depth + 2) + '0' + ']'.repeat(LOG_LIMITS.depth + 2))).toMatchObject({ state: 'limited', nodes: [] })
    expect(readLogs('line\n'.repeat(LOG_LIMITS.lines + 1))).toMatchObject({ state: 'limited', nodes: [] })
    let encoded = '{"value":42}'
    for (let count = 0; count < LOG_LIMITS.layers + 3; count++) encoded = JSON.stringify(encoded)
    const data = readLogs(encoded)
    expect(data.state).toBe('ready')
    expect(data.nodes.length).toBeLessThanOrEqual(LOG_LIMITS.layers + 1)
    expect(data.nodes.some(node => node.label === 'value')).toBe(false)
  })
})
