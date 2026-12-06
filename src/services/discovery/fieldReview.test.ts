import { describe, expect, it } from 'vitest'
import { discoverFields } from './discover'
import { indexFields } from '../navigation/fields'
import { fieldExamples, fieldGroupPaths, fieldPathParts, fieldSampleContent, groupDiscoveredFields } from './fieldReview'

const review = (content: string, format: 'JSON' | 'XML' | 'IDoc XML' = 'JSON') => fieldExamples({ ...discoverFields(content, format), navigation: indexFields(content, format) }, content)

describe('Field review groups', () => {
  it('keeps quoted keys and array containers distinct when building ancestors', () => {
    expect(fieldPathParts('customer.address.city')).toEqual([{ path: 'customer', label: 'customer' }, { path: 'customer.address', label: 'address' }, { path: 'customer.address.city', label: 'city' }])
    expect(fieldPathParts('items[].nested[].id').map(part => part.path)).toEqual(['items[]', 'items[].nested[]', 'items[].nested[].id'])
    expect(fieldPathParts('$[].id').map(part => part.path)).toEqual(['$[]', '$[].id'])
    expect(fieldPathParts('["a.b"]["x[]"].id')).toEqual([{ path: '["a.b"]', label: 'a.b' }, { path: '["a.b"]["x[]"]', label: 'x[]' }, { path: '["a.b"]["x[]"].id', label: 'id' }])
    expect(fieldPathParts('["a\\"b"].id')[0].label).toBe('a"b')
    expect(fieldPathParts('root["a.b"].@code').map(part => part.path)).toEqual(['root', 'root["a.b"]', 'root["a.b"].@code'])
    expect(fieldPathParts('[""]')[0].label).toBe('(empty key)')
  })
  it('groups nested leaves in payload order without losing root fields or mixed XML values', () => {
    const fields = discoverFields('{"id":1,"customer":{"id":"C1","address":{"city":"TR"}},"items":[{"sku":"A"}]}', 'JSON').fields
    const grouped = groupDiscoveredFields(fields)
    expect(grouped[0]).toEqual({ type: 'field', field: fields[0] })
    expect(grouped[1]).toMatchObject({ type: 'group', path: 'customer', count: 2 })
    expect(grouped[2]).toMatchObject({ type: 'group', path: 'items[]', count: 1 })
    expect(fieldGroupPaths(grouped)).toEqual(['customer', 'customer.address', 'items[]'])
    const xmlFields = discoverFields('<root><p>Hello <b>world</b>!</p><a.b code="1"/></root>', 'XML').fields
    const xml = groupDiscoveredFields(xmlFields)
    const leaves = (entries: ReturnType<typeof groupDiscoveredFields>): string[] => entries.flatMap(entry => entry.type === 'group' ? leaves(entry.children) : [entry.field.path])
    expect(leaves(xml)).toHaveLength(xmlFields.length)
    expect(new Set(leaves(xml))).toEqual(new Set(xmlFields.map(field => field.path)))
    expect(fieldGroupPaths(xml)).toContain('root["a.b"]')
  })
})

describe('Field review examples', () => {
  it('preserves exact JSON tokens, falsy values, string whitespace and empty containers', () => {
    const content = '{"id":9007199254740993,"negative":-0,"active":false,"optional":null,"empty":"","spaced":"  a  b  ","obj":{},"items":[]}'
    const examples = review(content)
    expect([...examples.values()].map(example => example.text)).toEqual(['9007199254740993', '-0', 'false', 'null', '""', '"  a  b  "', '{}', '[]'])
    expect(fieldSampleContent(examples.get('id')!, content)).toBe('9007199254740993')
    expect(review('false').get('$')?.text).toBe('false')
  })
  it('uses the first repeated JSON or XML occurrence and retains full original content', () => {
    const json = '{"items":[{"id":"A"},{"id":"B"}],"id":1,"id":2}'
    const examples = review(json)
    expect(examples.get('items[].id')).toMatchObject({ text: '"A"', occurrences: 2 })
    expect(examples.get('id')).toMatchObject({ text: '1', occurrences: 2 })
    expect(fieldSampleContent(examples.get('items[].id')!, json)).toBe('"A"')
    const xml = '<ORDERS><Item code="A&amp;B"><Code><![CDATA[<A>]]></Code></Item><Item code="C"><Code>B</Code></Item><Empty/></ORDERS>'
    const values = review(xml, 'IDoc XML')
    expect(values.get('ORDERS.Item.@code')).toMatchObject({ text: 'A&amp;B', occurrences: 2 })
    expect(values.get('ORDERS.Item.Code')).toMatchObject({ text: '<A>', occurrences: 2 })
    expect(values.get('ORDERS.Empty')?.text).toBe('(empty)')
    expect(fieldSampleContent(values.get('ORDERS.Item.@code')!, xml)).toBe('code="A&amp;B"')
    expect(fieldSampleContent(values.get('ORDERS.Item.Code')!, xml)).toBe('<Code><![CDATA[<A>]]></Code>')
    expect(review('<Root><Mixed>Hello <Child>world</Child>!</Mixed></Root>', 'XML').get('Root.Mixed')?.text).toBe('<Mixed>Hello <Child>world</Child>!</Mixed>')
  })
  it('bounds previews without cutting emoji pairs or truncating the full field view', () => {
    const value = 'a'.repeat(158) + '😀' + 'tail'.repeat(100)
    const content = JSON.stringify({ long: value })
    const example = review(content).get('long')!
    expect(example.text.endsWith('…')).toBe(true)
    expect(example.text).not.toMatch(/[\ud800-\udbff]…$/u)
    expect(fieldSampleContent(example, content)).toBe(JSON.stringify(value))
    const xml = `<Root><Text>${'a'.repeat(300)}</Text></Root>`
    expect(review(xml, 'XML').get('Root.Text')?.text.endsWith('…')).toBe(true)
  })
  it('does not invent examples without a current usable navigation index', () => {
    const discovery = discoverFields('{"id":1}', 'JSON')
    expect(fieldExamples(discovery, '{"id":1}').size).toBe(0)
    expect(fieldExamples({ ...discovery, navigation: { state: 'invalid', locations: [] } }, '{"id":}').size).toBe(0)
    expect(review('{"broken":}').size).toBe(0)
  })
})
