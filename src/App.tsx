import { useCallback, useEffect, useRef, useState } from 'react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { ArrowDownToLine, ArrowRight, BookOpen, Braces, Check, ChevronDown, ChevronUp, CircleHelp, Columns2, Download, Ellipsis, ExternalLink, FileDiff, FilePlus2, FileSpreadsheet, FileText, Github, GripHorizontal, Keyboard, LoaderCircle, MessageSquare, Moon, PanelBottomClose, PanelBottomOpen, Plus, Rows3, ShieldCheck, StickyNote, Sun, Trash2, Upload, X } from 'lucide-react'
import { blankWorkspace, hasWork, sampleWorkspace } from './models/workspace'
import type { Payload, Side, Workspace } from './models/workspace'
import type { FieldNavigationRequest } from './services/navigation/fields'
import { PayloadEditor } from './components/editor/PayloadEditor'
import { PayloadDiff } from './components/editor/PayloadDiff'
import { MappingTable } from './components/mapping/MappingTable'
import { AnalysisNotes } from './components/notes/AnalysisNotes'
import { AnalysisReport } from './components/report/AnalysisReport'
import { IconButton } from './components/layout/IconButton'
import { Modal } from './components/layout/Modal'
import { useSplitter } from './hooks/useSplitter'
import { useFieldDiscovery } from './hooks/useFieldDiscovery'
import { exportExcel, importExcel } from './services/excel/client'
import { matchDiscoveredFieldPairs } from './services/discovery/reconcile'
import { excelFilename } from './services/excel/filename'
import { MAX_FILE_BYTES } from './services/excel/limits'

interface Confirmation { title: string; description: string; action: () => void }
type WorkMode = 'editor' | 'mapping'
const MODE_STORAGE_KEY = 'maptelabridge.workMode'
function lastWorkMode(): WorkMode {
  const requested = new URLSearchParams(window.location.search).get('mode')
  if (requested === 'editor' || requested === 'mapping') return requested
  try { return localStorage.getItem(MODE_STORAGE_KEY) === 'mapping' ? 'mapping' : 'editor' }
  catch { return 'editor' }
}
export default function App() {
  useEffect(() => {
    const url = new URL(window.location.href)
    const requested = url.searchParams.get('mode')
    if (requested === 'editor' || requested === 'mapping') {
      url.searchParams.delete('mode')
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    }
  }, [])
  const [matchingSource, setMatchingSource] = useState<string | null>(null)
  const [lastMatchId, setLastMatchId] = useState<string | null>(null)
  const [workspace, setWorkspace] = useState<Workspace>(sampleWorkspace)
  const [mode, setMode] = useState<WorkMode>(lastWorkMode)
  const [documentPayload, setDocumentPayload] = useState<Payload>(() => ({ system: '', format: 'JSON', content: '' }))
  const [documentDirty, setDocumentDirty] = useState(false)
  const [documentSession, setDocumentSession] = useState(0)
  const [editorSplit, setEditorSplit] = useState(true)
  const [comparing, setComparing] = useState(false)
  const [documentModels, setDocumentModels] = useState<Partial<Record<Side, MonacoEditor.ITextModel>>>({})
  const [secondPayload, setSecondPayload] = useState<Payload>(() => ({ system: '', format: 'JSON', content: '' }))
  const [secondDirty, setSecondDirty] = useState(false)
  const [secondSession, setSecondSession] = useState(0)
  const [theme, setTheme] = useState<'dark' | 'light'>('light')
  const [tab, setTab] = useState<'mapping' | 'notes'>('mapping')
  const [bottomOpen, setBottomOpen] = useState(true)
  const [expanded, setExpanded] = useState<Side | null>(null)
  const [dirty, setDirty] = useState(false)
  const [sample, setSample] = useState(true)
  const [busy, setBusy] = useState<'import' | 'export' | null>(null)
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [help, setHelp] = useState(false)
  const [report, setReport] = useState<Workspace | null>(null)
  const [editorSession, setEditorSession] = useState(0)
  const [navigationRequests, setNavigationRequests] = useState<Partial<Record<Side, FieldNavigationRequest>>>({})
  const navigationId = useRef(0)
  const workspaceRef = useRef(workspace)
  workspaceRef.current = workspace
  const documentRef = useRef(documentPayload)
  documentRef.current = documentPayload
  const secondRef = useRef(secondPayload)
  secondRef.current = secondPayload
  const fileRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDetailsElement>(null)
  const formatRef = useRef<Partial<Record<Side, () => void>>>({})
  const documentFormatRef = useRef<Partial<Record<Side, () => void>>>({})
  const documentDownloadRef = useRef<(() => void) | null>(null)
  const secondDownloadRef = useRef<(() => void) | null>(null)
  const activeDocument = useRef<Side>('source')
  const activeEditor = useRef<Side>('source')
  const busyRef = useRef(false)
  const horizontal = useSplitter('x', 50, 25, 75)
  const documentHorizontal = useSplitter('x', 50, 25, 75)
  const vertical = useSplitter('y', 65, 32, 83)
  const sourceFields = useFieldDiscovery(workspace.source)
  const targetFields = useFieldDiscovery(workspace.target)
  const documentFields = useFieldDiscovery(documentPayload)
  const secondFields = useFieldDiscovery(secondPayload)
  const notify = useCallback((message: string, error = false) => setToast({ message, error }), [])
  const confirm = useCallback((title: string, description: string, action: () => void) => setConfirmation({ title, description, action }), [])
  const change = useCallback((updater: (current: Workspace) => Workspace) => {
    setWorkspace(updater); setDirty(true); setSample(false)
  }, [])
  const changeSource = useCallback((patch: Partial<Payload>) => change(current => ({ ...current, source: { ...current.source, ...patch } })), [change])
  const changeTarget = useCallback((patch: Partial<Payload>) => change(current => ({ ...current, target: { ...current.target, ...patch } })), [change])
  const changeDocument = useCallback((patch: Partial<Payload>) => {
    setDocumentPayload(current => ({ ...current, ...patch })); setDocumentDirty(true)
  }, [])
  const documentDownloaded = useCallback((snapshot: Payload) => {
    if (documentRef.current === snapshot) setDocumentDirty(false)
  }, [])
  const changeSecond = useCallback((patch: Partial<Payload>) => {
    setSecondPayload(current => ({ ...current, ...patch })); setSecondDirty(true)
  }, [])
  const secondDownloaded = useCallback((snapshot: Payload) => {
    if (secondRef.current === snapshot) setSecondDirty(false)
  }, [])
  const focusEditor = useCallback((side: Side) => { activeEditor.current = side }, [])
  const focusDocument = useCallback((side: Side) => { activeDocument.current = side }, [])
  const documentModelReady = useCallback((side: Side, model: MonacoEditor.ITextModel) => {
    setDocumentModels(current => current[side] === model ? current : { ...current, [side]: model })
  }, [])
  const formatDocument = useCallback((side: Side) => { documentFormatRef.current[side]?.() }, [])
  const toggleEditorSplit = () => {
    setComparing(false)
    if (editorSplit) activeDocument.current = 'source'
    setEditorSplit(value => !value)
  }
  const switchMode = (next: WorkMode) => { setMode(next); if (menuRef.current) menuRef.current.open = false }
  const clearDocument = () => {
    if (menuRef.current) menuRef.current.open = false
    const second = editorSplit && activeDocument.current === 'target'
    const action = () => {
      if (second) {
        setSecondPayload({ system: '', format: 'JSON', content: '' }); setSecondSession(value => value + 1); setSecondDirty(false)
      } else {
        setDocumentPayload({ system: '', format: 'JSON', content: '' }); setDocumentSession(value => value + 1); setDocumentDirty(false)
      }
      notify('New document is ready.')
    }
    if ((second ? secondRef : documentRef).current.content) confirm('Start a new document?', 'The active document will be removed. Download it first to keep a copy.', action)
    else action()
  }
  const changeMappings = useCallback((mappings: Workspace['mappings']) => change(current => ({ ...current, mappings })), [change])
  useEffect(() => { setMatchingSource(null); setLastMatchId(null) }, [workspace.source.content, workspace.source.format, workspace.target.content, workspace.target.format, editorSession, mode])
  const matchField = (side: Side, path: string) => {
    if (side === 'source') { setMatchingSource(path); setLastMatchId(null); setExpanded(null); return }
    if (matchingSource === null) return
    try {
      const next = matchDiscoveredFieldPairs(workspace.mappings, { source: sourceFields, target: targetFields }, [{ source: matchingSource, target: path, constant: matchingSource === '' }])
      if (next === workspace.mappings) { notify('This match already exists or a field is no longer available.', true); return }
      changeMappings(next)
      setLastMatchId(next[next.length - 1].id)
      setMatchingSource(null); setBottomOpen(true); setExpanded(null); setTab('mapping')
    } catch (error) { notify(error instanceof Error ? error.message : 'Unable to add this match.', true) }
  }
  const locateField = useCallback((side: Side, path: string) => {
    setExpanded(null)
    const request = { id: ++navigationId.current, path }
    setNavigationRequests(current => ({ ...current, [side]: request }))
  }, [])
  const resetEditorSession = () => { setEditorSession(value => value + 1); setNavigationRequests({}) }
  const clear = (kind: 'new' | 'clear') => {
    if (menuRef.current) menuRef.current.open = false
    const action = () => { setWorkspace(blankWorkspace()); resetEditorSession(); setDirty(false); setSample(false); setExpanded(null); notify(kind === 'new' ? 'New workspace is ready.' : 'Workspace cleared.') }
    if (hasWork(workspaceRef.current)) confirm(kind === 'new' ? 'Start a new workspace?' : 'Clear workspace?', 'Your current analysis will be removed. Export Excel first if you want to keep a copy.', action); else action()
  }
  const clearSample = () => {
    setWorkspace(blankWorkspace()); resetEditorSession(); setSample(false); setDirty(false)
    notify('Sample data cleared. Your workspace is ready.')
  }
  const doExport = useCallback(async () => {
    if (busyRef.current) return
    busyRef.current = true; setBusy('export')
    const snapshot = workspaceRef.current
    try {
      const buffer = await exportExcel(snapshot)
      const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
      const anchor = document.createElement('a')
      anchor.href = url; anchor.download = excelFilename(snapshot.integrationName)
      document.body.append(anchor); anchor.click(); anchor.remove()
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
      if (workspaceRef.current === snapshot) setDirty(false)
      notify('Excel exported · all four sheets included.')
    } catch (error) { notify(error instanceof Error ? error.message : 'Excel export failed.', true) }
    finally { busyRef.current = false; setBusy(null) }
  }, [notify])
  const doImport = async (file?: File) => {
    if (!file || busyRef.current) return
    if (!file.name.toLowerCase().endsWith('.xlsx')) { notify('Select a MaptelaBridge .xlsx file.', true); return }
    if (file.size > MAX_FILE_BYTES) { notify('Excel file exceeds the 50 MB import limit.', true); return }
    busyRef.current = true; setBusy('import')
    try {
      const loaded = await importExcel(await file.arrayBuffer())
      const apply = () => { setWorkspace(loaded); resetEditorSession(); setDirty(false); setSample(false); setExpanded(null); setBottomOpen(true); notify('Workspace restored from Excel.') }
      if (hasWork(workspaceRef.current)) confirm('Replace current workspace?', `${file.name} is valid and ready. Importing replaces both payloads, mappings, notes, and integration details.`, apply)
      else apply()
    } catch (error) { notify(error instanceof Error ? error.message : 'Excel import failed.', true) }
    finally { busyRef.current = false; setBusy(null) }
  }
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => {
    try { localStorage.setItem(MODE_STORAGE_KEY, mode) } catch { /* Preferences are optional when storage is unavailable. */ }
  }, [mode])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), toast.error ? 9000 : 4500)
    return () => clearTimeout(timer)
  }, [toast])
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => { if (dirty || documentDirty || secondDirty) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [dirty, documentDirty, secondDirty])
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault(); event.stopPropagation()
        if (!document.querySelector('dialog[open]')) {
          if (mode === 'editor') (activeDocument.current === 'target' && editorSplit ? secondDownloadRef : documentDownloadRef).current?.()
          else void doExport()
        }
      }
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !(event.target as HTMLElement)?.closest('.monaco-editor') && !document.querySelector('dialog[open]')) { event.preventDefault(); if (mode === 'editor') documentFormatRef.current[editorSplit ? activeDocument.current : 'source']?.(); else formatRef.current[activeEditor.current]?.() }
      if (event.key === 'Escape' && menuRef.current) menuRef.current.open = false
    }
    window.addEventListener('keydown', keydown, true)
    return () => window.removeEventListener('keydown', keydown, true)
  }, [doExport, mode, editorSplit])
  const editorOnly = mode === 'editor'
  const showBottom = bottomOpen && !expanded
  const currentDirty = editorOnly ? documentDirty || secondDirty : dirty
  return <div className={`app-shell mode-${mode}`}>
    <header className="app-header">
      <a className="brand" href="./" aria-label="MaptelaBridge" onClick={event => event.preventDefault()}><span className="brand-mark"><svg viewBox="0 0 24 24" fill="none"><path d="M4 18V6l8 7 8-7v12M4 12h16" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg></span><h1 className="brand-title">MaptelaBridge<span className="brand-period">.</span></h1></a>
      <span className="header-divider" />
      <nav className="mode-switch" aria-label="Work mode"><button aria-pressed={editorOnly} onClick={() => switchMode('editor')} title="Inspect, format, and edit payloads"><Braces />Editor</button><button aria-pressed={!editorOnly} onClick={() => switchMode('mapping')} title="Map source and target fields and export your analysis"><Rows3 />Mapping</button></nav>
      {editorOnly ? <div className="editor-purpose">Inspect, format & edit</div> : <div className="integration-title"><label htmlFor="integration-name">INTEGRATION WORKSPACE</label><input id="integration-name" placeholder="Untitled integration" value={workspace.integrationName} onChange={event => change(current => ({ ...current, integrationName: event.target.value }))} spellCheck={false} /></div>}
      <span className={`workspace-state ${currentDirty ? 'is-dirty' : ''}`}>{currentDirty ? 'Unsaved changes' : !editorOnly && sample ? 'Sample workspace' : 'In memory'}</span>
      <div className="header-actions">{editorOnly && <button className="button split-view-button" aria-pressed={editorSplit} title="Show two independent documents side by side" onClick={toggleEditorSplit}><Columns2 />Split view</button>}{editorOnly && editorSplit && <button className="button compare-button" disabled={!documentModels.source || !documentModels.target} aria-pressed={comparing} onClick={() => setComparing(value => !value)}><FileDiff />Show differences</button>}{!editorOnly && <><button className="button import-button" disabled={!!busy} onClick={() => fileRef.current?.click()}>{busy === 'import' ? <LoaderCircle className="spin" /> : <Upload />}Import Excel</button><button className="button primary" disabled={!!busy} onClick={() => void doExport()}>{busy === 'export' ? <LoaderCircle className="spin" /> : <Download />}<span>{busy === 'export' ? 'Exporting…' : 'Export Excel'}</span></button></>}<span className="header-divider" /><IconButton label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} onClick={() => setTheme(value => value === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun /> : <Moon />}</IconButton><details className="workspace-menu" ref={menuRef}><summary title="Workspace options" aria-label="Workspace options"><Ellipsis /></summary><div className="dropdown">{editorOnly ? <button onClick={clearDocument}><FilePlus2 />New document</button> : <><button onClick={() => { setReport(workspaceRef.current); if (menuRef.current) menuRef.current.open = false }}><FileText />Analysis report / PDF</button><div className="menu-divider" /><button onClick={() => clear('new')}><FilePlus2 />New workspace</button><button onClick={() => clear('clear')}><Trash2 />Clear workspace</button></>}<div className="menu-divider" /><button onClick={() => { setHelp(true); if (menuRef.current) menuRef.current.open = false }}><Keyboard />Shortcuts & help</button></div></details></div>
      <input type="file" ref={fileRef} data-testid="excel-file" accept=".xlsx" hidden onChange={event => { void doImport(event.target.files?.[0]); event.target.value = '' }} />
    </header>
    <div className="app-body">
      {!editorOnly && <aside className="activity-rail" aria-label="Workspace panels"><div><IconButton label="Payload editors" aria-pressed={!bottomOpen} onClick={() => { setExpanded(null); setBottomOpen(false) }}><Columns2 /></IconButton><IconButton label="Open field mapping" aria-pressed={bottomOpen && tab === 'mapping'} onClick={() => { setTab('mapping'); setBottomOpen(true); setExpanded(null) }}><Rows3 /></IconButton><IconButton label="Open analysis notes" aria-pressed={bottomOpen && tab === 'notes'} onClick={() => { setTab('notes'); setBottomOpen(true); setExpanded(null) }}><StickyNote /></IconButton></div><div><IconButton label="Shortcuts and privacy information" onClick={() => setHelp(true)}><CircleHelp /></IconButton><span className="rail-shield" title="Payload processing stays in your browser"><ShieldCheck /></span></div></aside>}
      <main className="main-workspace">
        <div className="workspace-strip">{editorOnly ? <div className="flow-breadcrumb"><Braces /><span>Payload editor</span><span className="slash">/</span><span className="muted">JSON · XML · IDoc · Text · SQL</span></div> : <div className="flow-breadcrumb"><Braces /><span className="muted">Workspace</span><span className="slash">/</span><span className="source-label">{workspace.source.system || 'Source'}</span><ArrowRight /><span className="target-label">{workspace.target.system || 'Target'}</span></div>}<div className="strip-right">{!editorOnly && sample && <button className="sample-tag" onClick={clearSample} title="Clear sample workspace">Sample data<X /></button>}<span className="local-badge"><ShieldCheck />Local only</span>{!editorOnly && <IconButton label={bottomOpen ? 'Hide bottom panel' : 'Show bottom panel'} onClick={() => { setBottomOpen(value => !value); setExpanded(null) }}>{bottomOpen ? <PanelBottomClose /> : <PanelBottomOpen />}</IconButton>}</div></div>
        <div className={`standalone-workbench ${documentHorizontal.dragging ? 'is-resizing' : ''}`} hidden={!editorOnly || comparing} ref={documentHorizontal.containerRef} style={{ gridTemplateColumns: editorSplit ? `${documentHorizontal.ratio}fr 6px ${100 - documentHorizontal.ratio}fr` : 'minmax(0, 1fr)' }}>
          <div className="editor-slot"><PayloadEditor editorOnly visible={editorOnly && !comparing} onModelReady={documentModelReady} side="source" payload={documentPayload} theme={theme} expanded={false} onChange={changeDocument} onExpand={() => {}} onNotify={notify} onConfirm={confirm} onFocus={focusDocument} formatRef={documentFormatRef} downloadRef={documentDownloadRef} onDownloaded={documentDownloaded} discovery={documentFields} session={documentSession} integrationName="" /></div>
          {editorSplit && <div className="splitter vertical-splitter" aria-label="Resize editor documents" {...documentHorizontal.separatorProps}><span /></div>}
          <div className={`editor-slot ${editorSplit ? '' : 'hidden-slot'}`}><PayloadEditor editorOnly secondary visible={editorOnly && !comparing && editorSplit} onModelReady={documentModelReady} side="target" payload={secondPayload} theme={theme} expanded={false} onChange={changeSecond} onExpand={() => {}} onNotify={notify} onConfirm={confirm} onFocus={focusDocument} formatRef={documentFormatRef} downloadRef={secondDownloadRef} onDownloaded={secondDownloaded} onClose={toggleEditorSplit} discovery={secondFields} session={secondSession} integrationName="" /></div>
        </div>
        {editorOnly && editorSplit && comparing && documentModels.source && documentModels.target && <PayloadDiff left={documentPayload} right={secondPayload} leftModel={documentModels.source} rightModel={documentModels.target} onFormat={formatDocument} theme={theme} onClose={() => setComparing(false)} onFocus={focusDocument} />}
        <div className="mapping-workbench" hidden={editorOnly}>
        <div className={`direct-mapping-guide ${matchingSource !== null ? 'is-matching' : ''}`}>
          <span role="status">{matchingSource !== null ? <>Source selected: <code title={matchingSource || 'Constant mapping'}>{matchingSource || 'No source field · Constant'}</code><ArrowRight aria-hidden="true" /><span>{matchingSource === '' ? 'Click a target field, then 2. Match target. Enter the default value in the table.' : 'Click a target field, then 2. Match target.'}</span></> : lastMatchId && workspace.mappings.some(row => row.id === lastMatchId) ? 'Mapping added.' : 'Click a source field, then 1. Select source. Next, click a target field, then 2. Match target.'}</span>
          {matchingSource !== null && <button className="button small" onClick={() => setMatchingSource(null)}>Cancel match</button>}
          {lastMatchId && workspace.mappings.some(row => row.id === lastMatchId) && <button className="button small" onClick={() => { changeMappings(workspace.mappings.filter(row => row.id !== lastMatchId)); setLastMatchId(null) }}>Undo match</button>}
        </div>
        <div className={`workbench ${horizontal.dragging || vertical.dragging ? 'is-resizing' : ''}`} ref={vertical.containerRef} style={{ gridTemplateRows: showBottom ? `${vertical.ratio}fr 6px ${100 - vertical.ratio}fr` : 'minmax(0, 1fr)' }}>
          <div className={`editor-pair ${expanded ? `expanded-${expanded}` : ''}`} ref={horizontal.containerRef} style={{ gridTemplateColumns: expanded ? 'minmax(0, 1fr)' : `${horizontal.ratio}fr 6px ${100 - horizontal.ratio}fr` }}>
            <div className={`editor-slot ${expanded === 'target' ? 'hidden-slot' : ''}`}><PayloadEditor onMatchField={matchField} matchingSource={matchingSource} side="source" payload={workspace.source} theme={theme} expanded={expanded === 'source'} onChange={changeSource} onExpand={() => setExpanded(value => value === 'source' ? null : 'source')} onNotify={notify} onConfirm={confirm} onFocus={focusEditor} formatRef={formatRef} discovery={sourceFields} navigationRequest={navigationRequests.source} session={editorSession} integrationName={workspace.integrationName} /></div>
            {!expanded && <div className="splitter vertical-splitter" aria-label="Resize source and target editors" {...horizontal.separatorProps}><span /></div>}
            <div className={`editor-slot ${expanded === 'source' ? 'hidden-slot' : ''}`}><PayloadEditor onMatchField={matchField} matchingSource={matchingSource} side="target" payload={workspace.target} theme={theme} expanded={expanded === 'target'} onChange={changeTarget} onExpand={() => setExpanded(value => value === 'target' ? null : 'target')} onNotify={notify} onConfirm={confirm} onFocus={focusEditor} formatRef={formatRef} discovery={targetFields} navigationRequest={navigationRequests.target} session={editorSession} integrationName={workspace.integrationName} /></div>
          </div>
          {showBottom && <><div className="splitter horizontal-splitter" aria-label="Resize editors and analysis panel" {...vertical.separatorProps}><GripHorizontal /></div><section className="bottom-panel" aria-label="Analysis panel"><div className="bottom-tabs"><div role="tablist" aria-label="Analysis tabs"><button role="tab" id="mapping-tab" aria-controls="mapping-panel" aria-selected={tab === 'mapping'} onClick={() => setTab('mapping')}><Rows3 />Field Mapping<span className="count-badge">{workspace.mappings.length}</span></button><button role="tab" id="notes-tab" aria-controls="notes-panel" aria-selected={tab === 'notes'} onClick={() => setTab('notes')}><StickyNote />Analysis Notes{workspace.notes && <span className="note-dot" />}</button></div><div className="bottom-panel-tools"><IconButton label="Minimize analysis panel" onClick={() => setBottomOpen(false)}><ChevronDown /></IconButton></div></div><div className="tab-content" role="tabpanel" id={tab === 'mapping' ? 'mapping-panel' : 'notes-panel'} aria-labelledby={tab === 'mapping' ? 'mapping-tab' : 'notes-tab'}>{tab === 'mapping' ? <MappingTable highlightedId={lastMatchId} rows={workspace.mappings} discoveries={{ source: sourceFields, target: targetFields }} onChange={changeMappings} onLocate={locateField} /> : <AnalysisNotes value={workspace.notes} onChange={notes => change(current => ({ ...current, notes }))} />}</div></section></>}
        </div>
        {(!bottomOpen || expanded) && <button className="restore-panel" onClick={() => { setExpanded(null); setBottomOpen(true) }}><ChevronUp /><Rows3 />Field Mapping<span>{workspace.mappings.length}</span><StickyNote />Analysis Notes<Plus /></button>}
        </div>
      </main>
    </div>
    <footer className="app-status"><div><ShieldCheck /><span>Private by design</span><span className="footer-dot">·</span><span className="muted">Payloads stay local</span><nav className="footer-guides" aria-label="Tool guides"><a className="guides-link" href="./guides/" target="_blank" rel="noopener noreferrer" title="Read English guides in a new tab"><BookOpen aria-hidden="true" />Guides<ExternalLink aria-hidden="true" /></a><a className="guides-link" href="./tr/guides/" target="_blank" rel="noopener noreferrer" lang="tr" title="Türkçe rehberleri yeni sekmede aç">Türkçe rehberler<ExternalLink aria-hidden="true" /></a></nav></div><div>{editorOnly ? <><FileText /><span>Download saves your document</span></> : <><FileSpreadsheet /><span>Excel is your save file</span></>}<span className="footer-dot">·</span><button onClick={() => setHelp(true)}><span className="shortcut-label">{navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'} S</span> {editorOnly ? 'to download' : 'to export'}</button></div></footer>
    {toast && <div className={`toast ${toast.error ? 'toast-error' : ''}`} role={toast.error ? 'alert' : 'status'}>{toast.error ? <CircleHelp /> : <Check />}<span>{toast.message}</span><IconButton label="Dismiss notification" onClick={() => setToast(null)}><X /></IconButton></div>}
    {confirmation && <Modal title={confirmation.title} onClose={() => setConfirmation(null)}><p>{confirmation.description}</p><div className="modal-actions"><button autoFocus className="button" onClick={() => setConfirmation(null)}>Cancel</button><button className="button primary" onClick={() => { const action = confirmation.action; setConfirmation(null); action() }}>Continue</button></div></Modal>}
    {report && <AnalysisReport workspace={report} onClose={() => { setReport(null); menuRef.current?.querySelector('summary')?.focus() }} />}
    {help && <Modal title="Your payload & mapping workbench" className="help-modal" initialFocus="h2" onClose={() => setHelp(false)}>
      <p>{editorOnly ? 'Editor starts with Split view enabled and two blank documents side by side. Turn off Split view to use one full-width document. Each pane has its own file, format, tree, and download. Drag the divider to resize the panes. Closing Split view hides the second document and keeps its content. Workspace options → New document clears the active pane after confirmation. Editor documents are separate from the Mapping workspace.' : 'Review source and target payloads, document field mappings, and record analysis notes. Export Excel saves both payloads, mappings, notes, and integration details; Import Excel restores that workspace after confirmation. The Mapping workspace is separate from the Editor documents and starts with sample payloads and notes, with an empty mapping table. Sample data clears the example.'}</p>
      {editorOnly ? <>
        <p>Use the Log view icon for one read-only code view with messages on separate lines and embedded JSON decoded, indented, and colored. Field names are unrestricted; each pane has its own view. Fold sections, find text, select it, or use Copy view to copy the displayed log. Copy and Download in the payload toolbar keep the original document. Return to Code to edit or format the original. Payload validation messages are hidden in Log view and return in Code. Incomplete input is arranged for reading without filling missing data.</p>
        <p>In Split view, Show differences compares both documents as text in every supported format. Red marks removed content on the left; green marks added content on the right. The summary shows change groups, added lines, and removed lines separately. Two consecutive inserted lines count as one group and two added lines; replacing one line counts as one removed and one added line. Whitespace is included, and line-ending-only differences are identified separately.</p>
        <p>Edit either side directly to update the differences as you type. Previous difference and Next difference navigate groups; the panes scroll together. Close comparison returns to the regular editors with your changes and undo history. Download or Ctrl / ⌘ + S saves only the active document, including while comparing. Download each document separately to keep both.</p>
      </> : <>
        <p>Place the cursor on a source payload field and click 1. Select source beside its path. The button changes to Source selected. Place the cursor on its target field and click 2. Match target to add the mapping directly to the table. Cancel match clears a pending selection; Undo match removes the last direct addition. Editing either payload or switching modes clears the pending selection. Duplicate pairs are blocked.</p>
        <p>For a target with no source counterpart, choose No source field beside the source selection button, then select the target and click 2. Match target. The row has an empty source and the Constant rule; enter its Default value in the table. Use editor find or the payload tree to locate fields. Add mapping creates a manual row for other formats or one-sided documentation.</p>
        <p>Drag the dividers to resize panels. Double-click a divider to reset it, or use arrow keys when focused; Home/End move it to its limits. Double-click a mapping text cell for expanded editing. Download in a payload header saves that file; Export Excel saves the entire mapping workspace.</p>
      </>}
      <div className="help-shortcuts"><span>Format active payload (also in comparison)</span><kbd>Ctrl / ⌘ + Enter</kbd><span>{editorOnly ? 'Download active document' : 'Export mapping workspace'}</span><kbd>Ctrl / ⌘ + S</kbd><span>Find in focused editor</span><kbd>Ctrl / ⌘ + F</kbd><span>Replace (Windows / Linux)</span><kbd>Ctrl + H</kbd><span>Replace (Mac)</span><kbd>⌘ + Option + F</kbd><span>Toggle bookmark (regular editors)</span><kbd>Ctrl / ⌘ + F2</kbd><span>Next / previous bookmark (regular editors)</span><kbd>F2 / Shift + F2</kbd><span>Close top dialog / menu; unsaved matches ask first</span><kbd>Esc</kbd><span>Move between dialog controls</span><kbd>Tab / Shift + Tab</kbd><span>Activate focused button / field group</span><kbd>Enter / Space</kbd></div>
      <p>Save and format shortcuts are paused while a dialog is open.{!editorOnly && ' Use Tab or Shift + Tab to reach the matching buttons and Enter or Space to activate them. Mappings are added to the table immediately and are included in the next Excel export.'}</p>
      <p>In regular editors, copy the field path above the code or use the tree icon to explore valid JSON, XML, and IDoc XML. Click an invalid-payload message to go to the error. {editorOnly ? 'Use Code to return from the tree.' : 'Use a mapping’s crosshair to locate its field in a payload.'} Bookmark buttons and F2 shortcuts work in regular editors; existing bookmark marks remain visible during comparison. Replacing or formatting a whole payload, starting a new document, or opening/clearing a mapping workspace clears the affected temporary bookmarks.</p>
      <p>Format preserves JSON number text, duplicate keys, and string escapes. For XML and IDoc XML, it removes pasted spaces, tabs, and blank lines before an XML declaration and preserves meaningful whitespace, mixed content, CDATA, and xml:space. SQL and plain text remain as entered. Formatting can be undone.</p>
      {!editorOnly && <p>Use Review Status to mark mappings as Draft, Needs clarification, or Completed and filter your review list. Open Workspace options → Analysis report / PDF to preview all mappings, notes, and payloads, then print or save as PDF. Excel keeps the editable workspace, including review states.</p>}
      <p>For step-by-step examples, read the <a href="./guides/" target="_blank" rel="noopener noreferrer">English tool guides</a> or <a href="./tr/guides/" target="_blank" rel="noopener noreferrer" lang="tr">Türkçe rehberler</a>. Guides open in a new tab so your current workspace stays open.</p>
      <p className="privacy-note"><ShieldCheck />Payload editing and analysis run in your browser, without accounts or uploading workspace content. The live site uses Cloudflare Web Analytics for visit, country and page performance statistics; payloads, mappings and notes are not included in analytics. Only your last work mode is remembered in browser storage; documents and analysis stay in memory. Before refreshing or closing the page, download each Editor document and export the Mapping workspace to Excel to keep all your work. Saving one mode does not save the other.</p>
      <div className="help-about"><span>Created by EnginKisin</span><nav aria-label="Project links">
        <a href="https://github.com/EnginKisin/maptelabridge" target="_blank" rel="noopener noreferrer" title="Open GitHub in a new tab"><Github aria-hidden="true" />GitHub<ExternalLink aria-hidden="true" /></a>
        <a href="https://github.com/EnginKisin/maptelabridge/issues/new" target="_blank" rel="noopener noreferrer" title="Open GitHub Issues in a new tab"><MessageSquare aria-hidden="true" />Feedback / Report an issue<ExternalLink aria-hidden="true" /></a>
      </nav></div>
      <div className="modal-actions"><button className="button primary" onClick={() => setHelp(false)}><ArrowDownToLine />Got it</button></div>
    </Modal>}
  </div>
}
