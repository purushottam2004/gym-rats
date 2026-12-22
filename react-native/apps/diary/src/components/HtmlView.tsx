import { StyleSheet } from 'react-native'
import { WebView } from 'react-native-webview'
import type { HtmlViewProps } from './HtmlView.types'

/** The system web engine inside the app. No browser opens and scripts stay off. */
export function HtmlView({ document, onLink, backgroundColor }: HtmlViewProps) {
  return (
    <WebView
      javaScriptEnabled={false}
      onShouldStartLoadWithRequest={(request) => {
        if (request.url.startsWith('about:blank')) return true
        onLink(request.url)
        return false
      }}
      originWhitelist={['*']}
      source={{ html: document }}
      style={[styles.view, { backgroundColor }]}
    />
  )
}

const styles = StyleSheet.create({
  view: { flex: 1 },
})
