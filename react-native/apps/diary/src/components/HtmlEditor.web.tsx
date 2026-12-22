import {
  createElement,
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  type SyntheticEvent,
} from 'react'
import { editorDocument } from '../lib/model'
import type { HtmlEditorHandle, HtmlEditorProps } from './HtmlEditor.types'

/**
 * Web build of the editor. The frame carries no script of its own, and its
 * policy blocks any script in the note; the app drives it from outside.
 * `allow-scripts` is there because Safari otherwise ignores those listeners.
 */
export const HtmlEditor = forwardRef<HtmlEditorHandle, HtmlEditorProps>(function HtmlEditor(
  { initialBody, colors, onChange },
  ref,
) {
  const frame = useRef<Document | null>(null)
  const [html] = useState(() => editorDocument(initialBody, colors, '', ''))

  useImperativeHandle(ref, () => ({
    run(command, value) {
      const page = frame.current
      if (!page) return
      page.body.focus()
      page.execCommand(command, false, value)
      onChange(page.body.innerHTML)
    },
  }))

  return createElement('iframe', {
    title: 'Note editor',
    sandbox: 'allow-same-origin allow-scripts',
    srcDoc: html,
    style: { flex: 1, width: '100%', border: 0, background: colors.page },
    onLoad: (loaded: SyntheticEvent<HTMLIFrameElement>) => {
      const page = loaded.currentTarget.contentDocument
      if (!page) return
      frame.current = page
      page.body.addEventListener('input', () => onChange(page.body.innerHTML))
      page.body.addEventListener('change', (event) => {
        const box = event.target as HTMLInputElement
        if (box.type !== 'checkbox') return
        box.toggleAttribute('checked', box.checked)
        onChange(page.body.innerHTML)
      })
    },
  })
})
