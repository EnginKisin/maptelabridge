import { useEffect, useState } from 'react'
import Editor from '@monaco-editor/react'
import { Code2, Copy, ScrollText } from 'lucide-react'
import LogsWorker from '../../services/logs/logs.worker?worker'
import { LOG_LIMITS } from '../../services/logs/types'
import type { LogPresentation } from '../../services/logs/types'

export function PayloadLogs({ content, label, theme, wrap, onClose, onNotify }: {
  content: string; label: string; theme: 'light' | 'dark'; wrap: boolean
  onClose: () => void; onNotify: (message: string, error?: boolean) => void
}) {
  const [snapshot, setSnapshot] = useState<{ content: string; view: LogPresentation } | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    setUnavailable(false)
    if (!content.trim() || content.length > LOG_LIMITS.characters) return
    let active = true
    let worker: Worker | undefined
    const timer = setTimeout(() => { worker?.terminate(); if (active) setUnavailable(true) }, 10_000)
    try {
      worker = new LogsWorker()
      worker.onmessage = (event: MessageEvent<LogPresentation>) => { if (active) setSnapshot({ content, view: event.data }); clearTimeout(timer); worker?.terminate() }
      worker.onerror = event => { event.preventDefault(); if (active) setUnavailable(true); clearTimeout(timer); worker?.terminate() }
      worker.postMessage(content)
    } catch { setUnavailable(true); clearTimeout(timer); worker?.terminate() }
    return () => { active = false; clearTimeout(timer); worker?.terminate() }
  }, [content])
  const view = snapshot?.content === content ? snapshot.view : null
  const oversized = content.length > LOG_LIMITS.characters
  const ready = !!view || !content.trim() || oversized || unavailable
  const text = view?.text ?? (oversized ? content.slice(0, LOG_LIMITS.characters) : unavailable ? content : '')
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); onNotify('Copied the formatted log view. The original payload is unchanged.') }
    catch { onNotify('Clipboard is unavailable. Select and copy text in Log view.', true) }
  }
  return <section className="payload-logs" aria-label={`${label} log view`} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose() } }}>
    <div className="log-toolbar"><ScrollText /><strong>Log view</strong><span className="log-read-only">Read only</span><div><button className="button small" disabled={!ready || !text} onClick={() => void copy()}><Copy />Copy view</button><button className="button small primary" aria-label={`Edit in Code (${label.toLowerCase()})`} onClick={onClose}><Code2 />Edit in Code</button></div></div>
    <p className="log-edit-hint">This view is read-only. Switch to Code to edit.</p>
    {view?.state === 'partial' && <p className="log-notice" role="status">Incomplete content is formatted as provided. Missing data has not been filled in.</p>}
    {(oversized || view?.state === 'limited' || unavailable) && <p className="log-notice" role="status">{oversized ? 'Log view shows the first 2 million characters. Code and Download keep the full original.' : 'Some content could not be formatted. Code and Download keep the full original.'}</p>}
    <div className="log-code">
      {ready ? <Editor language="maptelabridge-log" value={text} theme={`maptelabridge-${theme}`} loading={<div className="editor-loading">Preparing log view…</div>}
        options={{ ariaLabel: `${label} formatted log`, readOnly: true, domReadOnly: true, fontSize: 12.5, fontFamily: '"SFMono-Regular", Consolas, "Liberation Mono", monospace', lineHeight: 21, minimap: { enabled: false }, automaticLayout: true, scrollBeyondLastLine: false, wordWrap: wrap ? 'on' : 'off', folding: true, foldingStrategy: 'indentation', showFoldingControls: 'mouseover', lineNumbersMinChars: 4, padding: { top: 10, bottom: 10 }, tabSize: 2, renderLineHighlight: 'none', overviewRulerBorder: false, hideCursorInOverviewRuler: true, scrollbar: { verticalScrollbarSize: 9, horizontalScrollbarSize: 9 }, stickyScroll: { enabled: false }, links: false, unicodeHighlight: { ambiguousCharacters: false }, quickSuggestions: false, renderValidationDecorations: 'off' }} /> : <p className="log-loading" role="status">Preparing log view…</p>}
    </div>
  </section>
}
