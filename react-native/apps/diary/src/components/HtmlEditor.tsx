import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { StyleSheet } from 'react-native'
import { WebView } from 'react-native-webview'
import { EDITOR_SCRIPT } from '../lib/editor'
import { editorDocument } from '../lib/model'
import type { HtmlEditorHandle, HtmlEditorProps } from './HtmlEditor.types'

/** The note itself, editable in place. */
export const HtmlEditor = forwardRef<HtmlEditorHandle, HtmlEditorProps>(function HtmlEditor(
  { initialBody, colors, onChange },
  ref,
) {
  const webView = useRef<WebView<object>>(null)
  const [document] = useState(() =>
    editorDocument(initialBody, colors, EDITOR_SCRIPT, Math.random().toString(36).slice(2)),
  )

  useImperativeHandle(ref, () => ({
    run(command, value) {
      webView.current?.injectJavaScript(
        `window.diaryRun(${JSON.stringify(command)}, ${JSON.stringify(value ?? null)}); true;`,
      )
    },
  }))

  return (
    <WebView
      hideKeyboardAccessoryView
      onMessage={(event) => onChange(event.nativeEvent.data)}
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
