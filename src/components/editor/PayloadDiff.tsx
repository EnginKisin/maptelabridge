import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react'
import { monaco } from './monaco'
import type { Payload, Side } from '../../models/workspace'
import { IconButton } from '../layout/IconButton'

export function PayloadDiff({ left, right, leftModel, rightModel, theme, onClose, onFocus, onFormat }: {
  left: Payload; right: Payload; theme: 'dark' | 'light'
  leftModel: monaco.editor.ITextModel; rightModel: monaco.editor.ITextModel
  onClose: () => void; onFocus: (side: Side) => void
  onFormat: (side: Side) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<monaco.editor.IStandaloneDiffEditor | null>(null)
  const [changes, setChanges] = useState<monaco.editor.ILineChange[] | null>(null)
  const [current, setCurrent] = useState(0)
  const count = changes?.length || 0
  const lineTotals = changes?.reduce((total, change) => {
    if (right.content && change.modifiedEndLineNumber > 0) total.added += change.modifiedEndLineNumber - change.modifiedStartLineNumber + 1
    if (left.content && change.originalEndLineNumber > 0) total.removed += change.originalEndLineNumber - change.originalStartLineNumber + 1
    return total
  }, { added: 0, removed: 0 })
  const lineEndingsOnly = left.content !== right.content && left.content.replace(/\r\n|\r/g, '\n') === right.content.replace(/\r\n|\r/g, '\n')

  useEffect(() => { monaco.editor.setTheme(`maptelabridge-${theme}`) }, [theme])
  useLayoutEffect(() => {
    if (!containerRef.current) return
    const editor = monaco.editor.createDiffEditor(containerRef.current, {
      readOnly: false, domReadOnly: false, originalEditable: true, renderSideBySide: true,
      useInlineViewWhenSpaceIsLimited: false, enableSplitViewResizing: true,
      ignoreTrimWhitespace: false, diffAlgorithm: 'advanced', diffWordWrap: 'on', wordWrap: 'on',
      renderMarginRevertIcon: false, renderGutterMenu: false, renderOverviewRuler: false,
      overviewRulerLanes: 0, originalAriaLabel: 'Left comparison payload', modifiedAriaLabel: 'Right comparison payload',
      automaticLayout: true, fontSize: 12.5, fontFamily: '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
      lineHeight: 21, minimap: { enabled: false }, scrollBeyondLastLine: false,
      scrollbar: { verticalScrollbarSize: 9, horizontalScrollbarSize: 9 },
      padding: { top: 12, bottom: 12 }, links: false,
      unicodeHighlight: { ambiguousCharacters: false }, stickyScroll: { enabled: false },
    })
    editorRef.current = editor
    // Share the regular editors' models so edits, undo and bookmarks survive both views.
    editor.setModel({ original: leftModel, modified: rightModel })
    editor.getOriginalEditor().updateOptions({ ariaLabel: 'Left comparison payload' })
    editor.getModifiedEditor().updateOptions({ ariaLabel: 'Right comparison payload' })
    const update = () => {
      const result = editor.getLineChanges()
      setChanges(result)
      setCurrent(index => result?.length ? Math.min(index, result.length - 1) : 0)
    }
    const listeners = [
      editor.onDidUpdateDiff(update),
      editor.getOriginalEditor().onDidFocusEditorText(() => onFocus('source')),
      editor.getModifiedEditor().onDidFocusEditorText(() => onFocus('target')),
      leftModel.onDidChangeContent(() => setChanges(null)),
      rightModel.onDidChangeContent(() => setChanges(null)),
      editor.getOriginalEditor().addAction({ id: 'maptelabridge.format', label: 'Format payload', keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter], keybindingContext: 'editorTextFocus', run: () => onFormat('source') }),
      editor.getModifiedEditor().addAction({ id: 'maptelabridge.format', label: 'Format payload', keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter], keybindingContext: 'editorTextFocus', run: () => onFormat('target') }),
    ]
    update()
    void editor.revealFirstDiff()
    return () => {
      listeners.forEach(listener => listener.dispose())
      editor.setModel(null)
      editor.dispose()
      editorRef.current = null
    }
  }, [leftModel, rightModel, onFocus, onFormat])

  const step = (direction: number) => {
    const editor = editorRef.current
    if (!editor || !changes?.length) return
    const index = (current + direction + changes.length) % changes.length
    const change = changes[index]
    const original = editor.getOriginalEditor(), modified = editor.getModifiedEditor()
    const originalLine = Math.max(1, change.originalStartLineNumber)
    const modifiedLine = Math.max(1, change.modifiedStartLineNumber)
    original.setPosition({ lineNumber: originalLine, column: 1 })
    modified.setPosition({ lineNumber: modifiedLine, column: 1 })
    original.revealLineInCenter(originalLine)
    modified.revealLineInCenter(modifiedLine)
    setCurrent(index)
  }

  return <section className="payload-diff" aria-label="Payload text comparison">
    <div className="diff-toolbar">
      <h2>Text comparison</h2>
      <span className="diff-summary" role="status" aria-label="Comparison result" title="Text line counts: replacing a line counts as one added and one removed line.">{changes === null ? 'Comparing…' : count && lineTotals ? <><span>{count} {count === 1 ? 'change group' : 'change groups'}</span>{' · '}<span className="diff-stat-added" aria-label="Added lines">{lineTotals.added} added {lineTotals.added === 1 ? 'line' : 'lines'}</span>{' · '}<span className="diff-stat-removed" aria-label="Removed lines">{lineTotals.removed} removed {lineTotals.removed === 1 ? 'line' : 'lines'}</span></> : lineEndingsOnly ? 'Line endings differ' : 'No differences'}</span>
      <div className="diff-navigation" aria-label="Difference navigation">
        <IconButton label="Previous difference" disabled={!count} onClick={() => step(-1)}><ChevronUp /></IconButton>
        <span aria-label="Current difference">{count ? current + 1 : 0} / {count}</span>
        <IconButton label="Next difference" disabled={!count} onClick={() => step(1)}><ChevronDown /></IconButton>
      </div>
      <button className="button" onClick={onClose}><ArrowLeft />Close comparison</button>
    </div>
    <div className="diff-captions"><span><strong>Left</strong><span>{left.format}</span><span className="diff-removed">− Removed</span></span><span><strong>Right</strong><span>{right.format}</span><span className="diff-added">+ Added</span></span></div>
    <div className="diff-content">
      <div ref={containerRef} className="diff-editor-container" />
    </div>
    <div className="diff-status"><span>Edit either side · Whitespace included</span><span>{lineEndingsOnly ? 'The text matches apart from line endings.' : 'Differences update as you edit the open documents.'}</span></div>
  </section>
}
