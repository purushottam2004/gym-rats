import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Image, Pressable, Text, View } from 'react-native'
import { LoadingBlock } from '../components/BrandLoader'
import { Screen } from '../components/Screen'
import { publicImageUrl } from '../lib/gym'
import { formatRelativeTime } from '../lib/relativeTime'
import { loadReports, resolveReport, type Report } from '../lib/safety'
import { useScreenStyles } from '../theme/ThemeProvider'

/** Open reports, for admins. The database refuses everyone else. */
export default function ReportsScreen() {
  const screen = useScreenStyles()
  const router = useRouter()
  const [reports, setReports] = useState<Report[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setReports(await loadReports())
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load reports')
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  async function resolve(report: Report, remove: boolean) {
    if (busy) return
    setBusy(true)
    try {
      await resolveReport(report, remove)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not close that report')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <Text style={screen.title}>Reports</Text>
      {error ? <Text style={screen.error}>{error}</Text> : null}
      {reports === null ? (
        error ? null : <LoadingBlock label="Loading" />
      ) : reports.length === 0 ? (
        <Text style={screen.muted}>No open reports.</Text>
      ) : (
        reports.map((report) => {
          const image = publicImageUrl('post-images', report.image_path)
          return (
            <View key={report.id} style={[screen.card, { padding: 16, gap: 8 }]}>
              <Text style={screen.rowTitle}>
                {report.kind === 'user' ? 'Person' : report.kind === 'post' ? 'Post' : 'Comment'}:{' '}
                {report.reason}
              </Text>
              <Text style={screen.muted}>
                {report.reported_name ?? 'Unnamed'}, reported by {report.reporter_name ?? 'a deleted account'},{' '}
                {formatRelativeTime(report.created_at)}
              </Text>
              {report.excerpt && report.kind !== 'user' ? <Text style={screen.body}>{report.excerpt}</Text> : null}
              {image ? <Image source={{ uri: image }} style={screen.postImage} /> : null}
              {report.kind !== 'user' ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => void resolve(report, true)}
                  style={screen.leave}
                >
                  <Text style={screen.leaveText}>Remove {report.kind}</Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => void resolve(report, false)}
                style={screen.secondaryButton}
              >
                <Text style={screen.secondaryButtonText}>Dismiss</Text>
              </Pressable>
            </View>
          )
        })
      )}
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={screen.secondaryButton}>
        <Text style={screen.secondaryButtonText}>Back</Text>
      </Pressable>
    </Screen>
  )
}
