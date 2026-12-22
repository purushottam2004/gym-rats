import { createElement, type SyntheticEvent } from 'react'
import type { HtmlViewProps } from './HtmlView.types'

/**
 * react-native-webview has no web build. A sandboxed frame without
 * `allow-scripts` renders the note; the app reads link clicks from outside.
 */
export function HtmlView({ document, onLink, backgroundColor }: HtmlViewProps) {
  return createElement('iframe', {
    title: 'Note',
    sandbox: 'allow-same-origin',
    srcDoc: document,
    style: { flex: 1, width: '100%', border: 0, background: backgroundColor },
    onLoad: (loaded: SyntheticEvent<HTMLIFrameElement>) => {
      loaded.currentTarget.contentDocument?.addEventListener('click', (event) => {
        const link = (event.target as Element).closest('a')
        if (!link || link.getAttribute('href')?.startsWith('#')) return
        event.preventDefault()
        onLink(link.getAttribute('href') ?? '')
      })
    },
  })
}
