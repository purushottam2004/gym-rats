import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { StyleSheet } from 'react-native'
import { WebView } from 'react-native-webview'
import { EDITOR_SCRIPT, parseEditorMessage } from '../lib/editor'
import { editorDocument } from '../lib/model'
import type { HtmlEditorHandle, HtmlEditorProps } from './HtmlEditor.types'

/** The note itself, editable in place, in the system web view. */
export const HtmlEditor = forwardRef<HtmlEditorHandle, HtmlEditorProps>(function HtmlEditor(
  { page, colors, onMessage },
  ref,
) {
  const webView = useRef<WebView<object>>(null)
  const [focusTitle] = useState(page.focusTitle)
  const [document] = useState(() =>
    editorDocument(page, colors, EDITOR_SCRIPT, Math.random().toString(36).slice(2)),
  )

  useImperativeHandle(ref, () => ({
    call(name, ...args) {
      const values = args.map((arg) => JSON.stringify(arg ?? null)).join(',')
      webView.current?.injectJavaScript(`window.${name} && window.${name}(${values}); true;`)
    },
  }))

  return (
    <WebView
      hideKeyboardAccessoryView
      // A new note opens with the keyboard on its title.
      keyboardDisplayRequiresUserAction={!focusTitle}
      onMessage={(event) => {
        const message = parseEditorMessage(event.nativeEvent.data)
        if (message) onMessage(message)
      }}
      onShouldStartLoadWithRequest={(request) => request.url.startsWith('about:blank')}
      originWhitelist={['*']}
      ref={webView}
      source={{ html: document }}
      style={[styles.view, { backgroundColor: colors.page }]}
    />
  )
})

const styles = StyleSheet.create({
  view: { flex: 1 },
})
