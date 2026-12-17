import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowRight, Check, ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Eye, Link2, LoaderCircle, MoreHorizontal, Pencil, Plus, Trash2, TriangleAlert, X } from 'lucide-react'
import type { MappingRow, Payload, Side } from '../../models/workspace'
import type { DiscoveredField, FieldDiscovery } from '../../services/discovery/types'
import { fieldMatchKey, unmappedFields } from '../../services/discovery/reconcile'
import type { FieldMatch } from '../../services/discovery/reconcile'
import { fieldExamples, fieldGroupPaths, fieldPathParts, fieldSampleContent, groupDiscoveredFields } from '../../services/discovery/fieldReview'
import type { FieldExample, FieldReviewEntry } from '../../services/discovery/fieldReview'
import { Modal } from '../layout/Modal'
import { IconButton } from '../layout/IconButton'

type PreparedMatch = FieldMatch & { id: string }
const sides = ['source', 'target'] as const
const blankSelection = { source: '', target: '' }
const isReady = (discovery: FieldDiscovery) => discovery.state === 'ready' || discovery.state === 'limited'

export function DiscoveredFields({ rows, discoveries, payloads, onAdd, onMatch, onClose }: {
  rows: MappingRow[]
  discoveries: Record<Side, FieldDiscovery>
  payloads: Record<Side, Payload>
  onAdd: (side: Side, paths: string[]) => void
  onMatch: (pairs: FieldMatch[]) => boolean
  onClose: () => void
}) {
  const [search, setSearch] = useState<Record<Side, string>>({ source: '', target: '' })
  const [showMapped, setShowMapped] = useState(false)
  const [selection, setSelection] = useState<FieldMatch>(blankSelection)
  const [prepared, setPrepared] = useState<PreparedMatch[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmClose, setConfirmClose] = useState(false)
  const [message, setMessage] = useState('')
  const [moreOpen, setMoreOpen] = useState(false)
  const [singleSelection, setSingleSelection] = useState<FieldMatch>(blankSelection)
  const [collapsed, setCollapsed] = useState<Record<Side, Set<string>>>({ source: new Set(), target: new Set() })
  const [searchCollapsed, setSearchCollapsed] = useState<Record<Side, Set<string>>>({ source: new Set(), target: new Set() })
  const [sample, setSample] = useState<{ side: Side; path: string; example: FieldExample; content: string } | null>(null)
  const examples = useMemo(() => ({ source: fieldExamples(discoveries.source, payloads.source.content), target: fieldExamples(discoveries.target, payloads.target.content) }), [discoveries.source, discoveries.target, payloads.source.content, payloads.target.content])
  const sourceSearchRef = useRef<HTMLInputElement>(null)
  const available = useMemo(() => ({ source: unmappedFields(rows, discoveries.source, 'source'), target: unmappedFields(rows, discoveries.target, 'target') }), [rows, discoveries])
  const availablePaths = useMemo(() => ({ source: new Set(available.source.map(field => field.path)), target: new Set(available.target.map(field => field.path)) }), [available])
  const allPaths = useMemo(() => ({ source: new Set(discoveries.source.fields.map(field => field.path)), target: new Set(discoveries.target.fields.map(field => field.path)) }), [discoveries])
  const existingPairs = useMemo(() => new Set(rows.map(row => fieldMatchKey(row, discoveries))), [rows, discoveries])
  const reserved = useMemo(() => ({ source: new Set(prepared.map(pair => pair.source)), target: new Set(prepared.map(pair => pair.target)) }), [prepared])
  const capacity = Math.max(0, 10_000 - rows.length)
  const validPair = (pair: FieldMatch) => sides.every(side => side === 'source' && pair.constant ? pair.source === '' : isReady(discoveries[side]) && allPaths[side].has(pair[side]))
  const current = {
    source: isReady(discoveries.source) && allPaths.source.has(selection.source) ? selection.source : '',
    target: isReady(discoveries.target) && allPaths.target.has(selection.target) ? selection.target : '',
    constant: selection.constant ?? false,
    defaultValue: selection.defaultValue ?? '',
  }
  useEffect(() => {
    setSelection(previous => previous.source === current.source && previous.target === current.target ? previous : { ...previous, source: current.source, target: current.target })
  }, [current.source, current.target])
  const duplicateFor = (pair: FieldMatch, exceptId: string | null = editingId) => {
    if ((!pair.source && !pair.constant) || !pair.target) return ''
    const key = fieldMatchKey(pair, discoveries)
    if (existingPairs.has(key)) return 'This match already exists in the mapping table.'
    return prepared.some(item => item.id !== exceptId && fieldMatchKey(item, discoveries) === key) ? 'This match is already in your list.' : ''
  }
  const duplicate = duplicateFor(current)
  const invalidPrepared = prepared.some(pair => !validPair(pair) || existingPairs.has(fieldMatchKey(pair, discoveries)))
  const canSaveEdit = Boolean(editingId && validPair(current) && !duplicate)
  const canCommit = prepared.length > 0 && prepared.length <= capacity && !invalidPrepared && !editingId
  const clearSelection = () => { setSelection(blankSelection); setEditingId(null); setMessage('') }
  const addPair = (pair: FieldMatch) => {
    if (!validPair(pair)) return
    const error = duplicateFor(pair)
    if (error) { setMessage(error); return }
    if (!editingId && prepared.length >= capacity) { setMessage('The mapping limit has been reached. Remove a match from your list to make room.'); return }
    if (editingId) setPrepared(previous => previous.map(item => item.id === editingId ? { ...pair, id: item.id } : item))
    else setPrepared(previous => [...previous, { ...pair, id: crypto.randomUUID() }])
    setSelection(blankSelection)
    setMessage(editingId ? 'Match updated.' : 'Match added to your list. Choose another source field to continue.')
    setEditingId(null)
    sourceSearchRef.current?.focus({ preventScroll: true })
  }
  const select = (side: Side, path: string) => {
    setMessage('')
    if (side === 'source') {
      setSelection({ source: current.source === path ? '' : path, target: editingId ? current.target : '' })
      return
    }
    if (!editingId && !current.source && !current.constant) return
    const next = { ...current, target: current.target === path ? '' : path }
    setSelection(next)
    if (!editingId && next.target) addPair(next)
  }
  const edit = (pair: PreparedMatch) => {
    setEditingId(pair.id)
    setSelection({ source: pair.source, target: pair.target, constant: pair.constant, defaultValue: pair.defaultValue })
    setSearch({ source: '', target: '' })
    setCollapsed(previous => {
      const next = { source: new Set(previous.source), target: new Set(previous.target) }
      for (const side of sides) for (const part of fieldPathParts(pair[side])) next[side].delete(part.path)
      return next
    })
    if ((!pair.constant && !availablePaths.source.has(pair.source)) || !availablePaths.target.has(pair.target)) setShowMapped(true)
    setMessage('')
    sourceSearchRef.current?.focus({ preventScroll: true })
  }
  const remove = (id: string) => {
    setPrepared(previous => previous.filter(pair => pair.id !== id))
    if (editingId === id) clearSelection()
  }
  const commit = () => {
    if (!canCommit) return
    if (!onMatch(prepared)) { setMessage('The fields changed. Review the matches in your list and try again.'); return }
    const count = prepared.length
    setPrepared([])
    clearSelection()
    setMessage(`Added ${count} ${count === 1 ? 'mapping' : 'mappings'}.`)
    setMoreOpen(false)
  }
  const close = () => { if (prepared.length) setConfirmClose(true); else onClose() }
  const addableFields = (side: Side) => available[side].filter(field => !reserved[side].has(field.path) && field.path.toLowerCase().includes(search[side].trim().toLowerCase()))
  const addSingleSide = (side: Side, paths: string[]) => {
    if (editingId || !isReady(discoveries[side]) || !paths.length || paths.length + prepared.length > capacity) return
    onAdd(side, paths)
    setSingleSelection(previous => ({ ...previous, [side]: '' }))
    clearSelection()
    setMessage(`Added ${paths.length} ${side}-only ${paths.length === 1 ? 'mapping' : 'mappings'}.`)
  }
  const fieldList = (side: Side) => {
    const discovery = discoveries[side]
    const label = side === 'source' ? 'Source' : 'Target'
    const searching = Boolean(search[side].trim())
    const fields = (showMapped ? discovery.fields : available[side]).filter(field => field.path.toLowerCase().includes(search[side].trim().toLowerCase()))
    const displayed = fields.slice(0, 100)
    const selected = fields.find(field => field.path === current[side])
    if (selected && !displayed.includes(selected)) displayed[displayed.length - 1] = selected
    const groups = groupDiscoveredFields(displayed)
    const groupPaths = fieldGroupPaths(groups)
    const closedGroups = searching ? searchCollapsed[side] : collapsed[side]
    const setGroups = searching ? setSearchCollapsed : setCollapsed
    const toggleGroup = (path: string) => setGroups(previous => {
      const next = new Set(previous[side])
      if (next.has(path)) next.delete(path); else next.add(path)
      return { ...previous, [side]: next }
    })
    const waiting = side === 'target' && !current.source && !current.constant && !editingId
    const renderField = (field: DiscoveredField, depth: number) => {
      const mapped = !availablePaths[side].has(field.path)
      const pending = reserved[side].has(field.path)
      const isSelected = current[side] === field.path
      const name = fieldPathParts(field.path).at(-1)?.label || field.path
      const example = examples[side].get(field.path)
      return <li key={`field:${field.path}`} className={`discovery-field-row ${isSelected ? 'is-selected' : ''}`} style={{ paddingLeft: Math.min(depth, 5) * 12 }}>
        <button className="discovery-field" title={field.path} aria-label={`Select ${side} field ${field.path}`} aria-pressed={isSelected} aria-describedby={waiting ? 'field-match-guide' : undefined} disabled={!isReady(discovery) || waiting} onClick={() => select(side, field.path)}>
          <span className="discovery-field-heading"><strong>{name}</strong><span className="field-kind">{field.kind}</span>{isSelected && <Check aria-hidden="true" />}</span>
          {name !== field.path && <code>{field.path}</code>}
          {example && <span className="discovery-example"><span>e.g.</span><code title={example.text}>{example.text}</code>{example.occurrences > 1 && <small title="Example from the first occurrence">first of {example.occurrences}</small>}</span>}
          {(mapped || pending) && <span className="discovery-field-badges">{mapped && <span><Check />Mapped</span>}{pending && <span><Link2 />In list</span>}</span>}
        </button>
        {example && <IconButton label={`View ${side} sample ${field.path}`} onClick={() => setSample({ side, path: field.path, example, content: payloads[side].content })}><Eye /></IconButton>}
      </li>
    }
    const renderEntries = (entries: FieldReviewEntry[], depth = 0): ReactNode => entries.map(entry => {
      if (entry.type === 'field') return renderField(entry.field, depth)
      const open = !closedGroups.has(entry.path)
      const groupId = `field-group-${side}-${encodeURIComponent(entry.path)}`
      return <li className="discovery-group" key={`group:${entry.path}`}>
        <button className="discovery-group-heading" style={{ paddingLeft: 8 + Math.min(depth, 5) * 12 }} title={entry.path} aria-label={`Toggle ${side} group ${entry.path}`} aria-expanded={open} aria-controls={groupId} onClick={() => toggleGroup(entry.path)}>{open ? <ChevronDown /> : <ChevronRight />}<strong>{entry.label}</strong><span>{entry.count}</span></button>
        <ul id={groupId} hidden={!open}>{open && renderEntries(entry.children, depth + 1)}</ul>
      </li>
    })
    return <section className={`discovery-column discovery-column-${side} ${waiting ? 'is-waiting' : ''}`} aria-label={`${label} field list`} key={side}>
      <div className="discovery-column-heading"><h3><span className="discovery-step">{side === 'source' ? '1' : '2'}</span>{label}</h3><div className="discovery-group-tools"><span>{fields.length} {fields.length === 1 ? 'field' : 'fields'}</span>{groupPaths.length > 0 && <><IconButton label={`Expand all ${side} groups`} disabled={!closedGroups.size} onClick={() => setGroups(previous => ({ ...previous, [side]: new Set() }))}><ChevronsUpDown /></IconButton><IconButton label={`Collapse all ${side} groups`} disabled={groupPaths.every(path => closedGroups.has(path))} onClick={() => setGroups(previous => ({ ...previous, [side]: new Set(groupPaths) }))}><ChevronsDownUp /></IconButton></>}</div></div>
      {discovery.state !== 'ready' && <div className={`discovery-message discovery-${discovery.state}`} role="status">{discovery.state === 'pending' ? <LoaderCircle className="spin" /> : <TriangleAlert />}<span>{discovery.message}</span></div>}
      <div className="discovery-controls"><input ref={side === 'source' ? sourceSearchRef : undefined} type="search" aria-label={`Filter ${side} fields`} placeholder={`Search ${side} fields…`} value={search[side]} onChange={event => { setSearch(previous => ({ ...previous, [side]: event.target.value })); setSearchCollapsed(previous => ({ ...previous, [side]: new Set() })) }} /></div>
      <ul className="discovery-list" aria-label={`${label} fields`}>
        {side === 'source' && <li className={`discovery-constant ${current.constant ? 'is-selected' : ''}`}>
          <button className="discovery-field" aria-label="No source field (constant/default)" aria-pressed={current.constant} onClick={() => { setSelection(current.constant ? { source: '', target: editingId ? current.target : '' } : { source: '', target: editingId ? current.target : '', constant: true, defaultValue: '' }); setMessage('') }}>
            <span className="discovery-field-heading"><strong>No source field</strong><span className="field-kind">Constant / default</span>{current.constant && <Check aria-hidden="true" />}</span>
            <span className="discovery-constant-hint">Use a fixed value for a target field.</span>
          </button>
          {current.constant && <label className="discovery-default">Default value<input aria-label="Constant default value" placeholder="Enter a value, or leave empty" value={current.defaultValue} onChange={event => setSelection(previous => ({ ...previous, defaultValue: event.target.value }))} /></label>}
        </li>}
        {renderEntries(groups)}
        {!fields.length && <li className="discovery-empty">{discovery.state === 'pending' ? 'Waiting for the latest payload…' : !isReady(discovery) ? 'No fields available.' : searching ? 'No fields match your search.' : discovery.fields.length ? 'All fields are mapped. Turn on Show mapped fields to reuse them.' : 'No fields found in this payload.'}</li>}
      </ul>
      {fields.length > 100 && <div className="discovery-legend">First 100 of {fields.length} fields. Search to find more.</div>}
    </section>
  }
  const singleSideActions = (side: Side) => {
    const label = side === 'source' ? 'Source' : 'Target'
    const fields = addableFields(side)
    const chosen = fields.slice(0, 100).some(field => field.path === singleSelection[side]) ? singleSelection[side] : ''
    const disabled = !isReady(discoveries[side]) || Boolean(editingId)
    return <section key={side} className="discovery-single-side" aria-label={`Add ${side}-only mappings`}>
      <label>{label} field only<select aria-label={`${label} field to add`} value={chosen} disabled={disabled || !fields.length} onChange={event => setSingleSelection(previous => ({ ...previous, [side]: event.target.value }))}><option value="">Choose a field…</option>{fields.slice(0, 100).map(field => <option value={field.path} key={field.path}>{field.path}</option>)}</select></label>
      <div><button className="button small" aria-label={chosen ? `Add ${side} field ${chosen}` : `Add selected ${side} field`} disabled={disabled || !chosen || prepared.length >= capacity} onClick={() => addSingleSide(side, [chosen])}><Plus />Add field</button><button className="button small" aria-label={`Add all ${side} fields`} disabled={disabled || !fields.length || fields.length + prepared.length > capacity} onClick={() => addSingleSide(side, fields.map(field => field.path))}>{search[side] ? 'Add search results' : 'Add all'} ({fields.length})</button></div>
    </section>
  }
  return <><Modal title="Match fields" onClose={close} className="discovery-modal" initialFocus="h2">
    <div className="discovery-body" inert={confirmClose}>
      <div className={`discovery-guide ${current.source || current.constant ? 'has-source' : ''}`} id="field-match-guide">
        <div><strong>{editingId ? `Editing match ${prepared.findIndex(pair => pair.id === editingId) + 1}` : current.source || current.constant ? 'Choose its target field on the right' : 'Choose a source field on the left'}</strong>{current.constant ? <span>Set a default value, then choose a target. The mapping will use the Constant rule.</span> : current.source ? <code title={current.source}>{current.source}</code> : <span>Then choose its target. For a fixed value, choose No source field.</span>}{editingId && <span>Select replacement fields, then save your changes.</span>}</div>
        {editingId ? <><button className="button primary" disabled={!canSaveEdit} onClick={() => addPair(current)}>Save changes</button><button className="button" onClick={clearSelection}>Cancel edit</button></> : (current.source || current.constant) && <IconButton label="Cancel selection" onClick={clearSelection}><X /></IconButton>}
      </div>
      <div className="discovery-view-options"><label><input type="checkbox" checked={showMapped} onChange={event => setShowMapped(event.target.checked)} />Show mapped fields</label><button className="button small discovery-more-trigger" aria-expanded={moreOpen} aria-controls="field-match-more" onClick={() => setMoreOpen(value => !value)}><MoreHorizontal />More actions</button></div>
      {moreOpen && <section className="discovery-other-actions" id="field-match-more" aria-label="Other field actions"><p>Add fields without a match. These rows go straight to the mapping table. Use the searches below to narrow the choices.</p><div>{sides.map(singleSideActions)}</div></section>}
      <div className="discovery-columns">{sides.map(fieldList)}</div>
      <div className="discovery-feedback" role="status">{duplicate || message}</div>
      <section className="discovery-prepared" aria-label="Matches to add">
        <div className="discovery-prepared-heading"><h3>Matches to add <span className="count-badge">{prepared.length}</span></h3><span>{prepared.length ? 'Review your matches, then add them together' : 'Your matches will appear here'}</span></div>
        <ol className="discovery-prepared-list">{prepared.map((pair, index) => <li key={pair.id} className={`${editingId === pair.id ? 'is-editing' : ''} ${!validPair(pair) || existingPairs.has(fieldMatchKey(pair, discoveries)) ? 'is-invalid' : ''}`}>
          <span className="discovery-pair-number">{index + 1}</span>
          <div className="discovery-pair-paths"><code title={pair.constant ? `No source field · Constant: ${pair.defaultValue || '(empty)'}` : pair.source}>{pair.constant ? `Constant: ${pair.defaultValue || '(empty)'}` : pair.source}</code><ArrowRight aria-hidden="true" /><code title={pair.target}>{pair.target}</code>{(!validPair(pair) || existingPairs.has(fieldMatchKey(pair, discoveries))) && <span className="discovery-pair-issue">A field is unavailable or this match already exists. Edit or remove it.</span>}</div>
          <IconButton label={`Edit match ${index + 1}`} onClick={() => edit(pair)}><Pencil /></IconButton>
          <IconButton label={`Remove match ${index + 1}`} onClick={() => remove(pair.id)}><Trash2 /></IconButton>
        </li>)}</ol>
        {!prepared.length && <div className="discovery-prepared-empty"><Link2 />Choose a source and target to create your first match.</div>}
      </section>
      {(prepared.length >= capacity || invalidPrepared) && <div className="discovery-capacity" role="status">{invalidPrepared ? 'Some fields are no longer available. Edit or remove the affected matches.' : capacity <= 0 ? 'The 10,000 mapping row limit has been reached.' : 'Your list uses all remaining mapping rows.'}</div>}
    </div>
    {confirmClose ? <div className="discovery-discard" role="alert"><span>Discard {prepared.length} unsaved {prepared.length === 1 ? 'match' : 'matches'}?</span><button autoFocus className="button" onClick={() => setConfirmClose(false)}>Keep editing</button><button className="button" onClick={onClose}>Discard and close</button></div> : <div className="modal-actions discovery-actions"><span>{editingId ? 'Save or cancel your edit to continue' : prepared.length ? `${prepared.length} ${prepared.length === 1 ? 'match' : 'matches'} ready to add` : 'Select fields to start matching'}</span><button className="button" onClick={close}>Close</button><button className="button primary" disabled={!canCommit} onClick={commit}><Plus />{prepared.length ? `Add ${prepared.length} ${prepared.length === 1 ? 'mapping' : 'mappings'}` : 'Add mappings'}</button></div>}
  </Modal>
    {sample && <Modal title="Field sample" className="field-sample-modal" onClose={() => setSample(null)} initialFocus="h2"><p><strong>{sample.side === 'source' ? 'Source' : 'Target'}</strong> · <code>{sample.path}</code></p><p>{sample.example.occurrences > 1 ? `Full field content from the first of ${sample.example.occurrences} occurrences.` : 'Full field content as it appears in the payload.'}</p><textarea aria-label="Full field sample" readOnly spellCheck={false} value={fieldSampleContent(sample.example, sample.content)} /><div className="modal-actions"><button className="button" onClick={() => setSample(null)}>Close sample</button></div></Modal>}
  </>
}
