import type { PageColors } from '../lib/model'

export type HtmlEditorHandle = {
  run: (command: string, value?: string) => void
}

export type HtmlEditorProps = {
  /** Read once, when editing starts. Later changes come from the person typing. */
  initialBody: string
  colors: PageColors
  onChange: (body: string) => void
}
