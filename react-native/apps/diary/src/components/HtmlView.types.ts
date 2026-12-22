export type HtmlViewProps = {
  /** A full HTML document. */
  document: string
  onLink: (href: string) => void
  backgroundColor: string
}
