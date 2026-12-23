import type { EditorMessage } from '../lib/editor'
import type { EditorPage, PageColors } from '../lib/model'

export type HtmlEditorHandle = {
  /** Calls one of the functions the page's script puts on `window`. */
  call: (name: 'diaryRun' | 'diaryBlur' | 'diarySubpages', ...args: unknown[]) => void
}

export type HtmlEditorProps = {
  /** Read once, when the page is built. Later changes come from the person typing. */
  page: EditorPage
  colors: PageColors
  onMessage: (message: EditorMessage) => void
}
