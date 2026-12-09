import { describe, expect, it } from 'vitest'
import { presentLogs } from './present'
import { LOG_LIMITS } from './types'

describe('Code-style log presentation', () => {
  it('puts messages on separate lines and indents embedded JSON without rounding or dropping duplicates', () => {
    const view = presentLogs(JSON.stringify({ 'arbitrary.module': ['started', 'balances {"id":9007199254740993,"id":-0,"amount":1e400}', '[CUSTOM] SUCCESS {"request":{"id":1},"response":{"accepted":true}}'] }))
    expect(view.state).toBe('ready')
    expect(view.text).toContain('"arbitrary.module": [\n    started,\n    balances {\n      "id": 9007199254740993,\n      "id": -0,\n      "amount": 1e400\n    }')
    expect(view.text).toContain('[CUSTOM] SUCCESS {\n      "request": {')
    expect(view.text).not.toContain('\\"')
  })
  it('opens arbitrary JSON string fields while retaining ordinary string escapes', () => {
    const view = presentLogs(JSON.stringify({ anyField: JSON.stringify({ data: [{ id: 'DEMO' }] }), note: 'C:\\new\\test' }))
    expect(view.state).toBe('ready')
    expect(view.text).toContain('"anyField": {\n    "data": [')
    expect(view.text).toContain('"note": "C:\\\\new\\\\test"')
  })
  it('formats incomplete outer JSON without filling missing values or deleting the cut marker', () => {
    const source = '{"httpMethod":"POST", ... "unknown":{"x":[]}}'
    const view = presentLogs(source)
    expect(view.state).toBe('partial')
    expect(view.text.split('\n').length).toBeGreaterThan(4)
    expect(view.text).toContain('...')
    expect(view.text).toContain('"httpMethod": "POST"')
    expect(view.text.match(/[{}\[\]]/g)).toEqual(source.match(/[{}\[\]]/g))
  })
  it('unpacks recognizable JSON escapes in an incomplete string without repairing the source', () => {
    const source = '{"statusCode":200,"body":"{\\"data\\":[{\\"id\\":1}, ... {\\"id\\":2}]}"}'
    const view = presentLogs(source)
    expect(view.state).toBe('partial')
    expect(view.text).toContain('"body": {')
    expect(view.text).toContain('"id": 1')
    expect(view.text).toContain('"id": 2')
    expect(view.text).toContain('...')
    expect(view.text).not.toContain('\\"data')
  })
  it('keeps incomplete prefixed messages and does not invent closing braces', () => {
    const view = presentLogs('[SERVICE] INFO {"id":1')
    expect(view.state).toBe('partial')
    expect(view.text).toContain('[SERVICE] INFO {\n  "id": 1')
    expect(view.text.trim().endsWith('1')).toBe(true)
    expect(view.text).not.toContain('}')
  })
  it('keeps all JSONL records and large text values instead of paginating cards or shortening fields', () => {
    const longValue = 'A'.repeat(33_000)
    const view = presentLogs('{"id":9007199254740993}\n' + JSON.stringify({ longValue }))
    expect(view.state).toBe('ready')
    expect(view.text).toContain('9007199254740993')
    expect(view.text).toContain(longValue)
    expect(presentLogs('x'.repeat(LOG_LIMITS.characters + 1))).toMatchObject({ state: 'limited' })
  })
})
