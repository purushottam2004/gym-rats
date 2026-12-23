import { createElement, forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { EDITOR_SCRIPT, parseEditorMessage } from '../lib/editor'
import { editorDocument } from '../lib/model'
import type { HtmlEditorHandle, HtmlEditorProps } from './HtmlEditor.types'

/**
 * react-native-webview has no web build, so a sandboxed frame shows the same
 * page. Its policy runs only the editor's script; anything in the note stays off.
 */
export const HtmlEditor = forwardRef<HtmlEditorHandle, HtmlEditorProps>(function HtmlEditor(
  { page, colors, onMessage },
  ref,
) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [html] = useState(() =>
    editorDocument(page, colors, EDITOR_SCRIPT, Math.random().toString(36).slice(2)),
  )
  const listener = useRef(onMessage)

  useEffect(() => {
    listener.current = onMessage
  })

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow) return
      const message = parseEditorMessage(event.data)
      if (message) listener.current(message)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [])

  useImperativeHandle(ref, () => ({
    call(name, ...args) {
      const target = frame.current?.contentWindow as unknown as
        | Record<string, (...values: unknown[]) => void>
        | undefined
      target?.[name]?.(...args)
    },
  }))

  return createElement('iframe', {
    ref: frame,
    title: 'Note',
    sandbox: 'allow-same-origin allow-scripts',
    srcDoc: html,
    style: { flex: 1, width: '100%', border: 0, background: colors.page },
  })
})
