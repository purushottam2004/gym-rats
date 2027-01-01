import { useState } from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { blockUser, REPORT_REASONS, reportContent, type ReportKind } from '../lib/safety'
import { useScreenStyles } from '../theme/ThemeProvider'

export type SafetyTarget = {
  /** The post, comment or person that was tapped. */
  kind: ReportKind
  id: string
  userId: string
  userName: string | null
}

type Step =
  | { name: 'menu' }
  | { name: 'report'; kind: ReportKind; id: string }
  | { name: 'block' }
  | { name: 'reported' }

type Props = {
  target: SafetyTarget | null
  onClose: () => void
  onBlocked: (userId: string) => void
}

/** Report and block. Give it a `key` per target so it opens at the first step. */
export function SafetyModal({ target, onClose, onBlocked }: Props) {
  const screen = useScreenStyles()
  const [step, setStep] = useState<Step>({ name: 'menu' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!target) return null
  const who = target.userName ?? 'this person'

  async function run(work: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work. Try again.')
    } finally {
      setBusy(false)
    }
  }

  function option(label: string, onPress: () => void, danger = false) {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        key={label}
        onPress={onPress}
        style={[screen.secondaryButton, busy && screen.buttonDisabled]}
      >
        <Text style={danger ? screen.leaveText : screen.secondaryButtonText}>{label}</Text>
      </Pressable>
    )
  }

  return (
    <Modal animationType="fade" transparent visible onRequestClose={onClose}>
      <View style={screen.modalBackdrop}>
        <View style={screen.modalCard}>
          <ScrollView style={screen.modalScroll} contentContainerStyle={{ gap: 10 }}>
            {step.name === 'menu' ? (
              <>
                <Text style={screen.sectionTitle}>{who}</Text>
                {target.kind !== 'user'
                  ? option(`Report ${target.kind}`, () =>
                      setStep({ name: 'report', kind: target.kind, id: target.id }),
                    )
                  : null}
                {option('Report this person', () =>
                  setStep({ name: 'report', kind: 'user', id: target.userId }),
                )}
                {option('Block this person', () => setStep({ name: 'block' }), true)}
              </>
            ) : null}
            {step.name === 'report' ? (
              <>
                <Text style={screen.sectionTitle}>Why are you reporting this?</Text>
                {REPORT_REASONS.map((reason) =>
                  option(reason, () =>
                    void run(async () => {
                      await reportContent(step.kind, step.id, reason)
                      setStep({ name: 'reported' })
                    }),
                  ),
                )}
              </>
            ) : null}
            {step.name === 'block' ? (
              <>
                <Text style={screen.sectionTitle}>Block {who}?</Text>
                <Text style={screen.body}>
                  You will not see each other’s posts, comments or activity. You can unblock them
                  from your profile.
                </Text>
                {option(
                  'Block',
                  () =>
                    void run(async () => {
                      await blockUser(target.userId)
                      onBlocked(target.userId)
                      onClose()
                    }),
                  true,
                )}
              </>
            ) : null}
            {step.name === 'reported' ? (
              <>
                <Text style={screen.sectionTitle}>Report sent</Text>
                <Text style={screen.body}>Thank you. We review reports and remove what breaks the terms.</Text>
                {option('Block this person too', () => setStep({ name: 'block' }), true)}
              </>
            ) : null}
            {error ? <Text style={screen.error}>{error}</Text> : null}
            {option(step.name === 'reported' ? 'Done' : 'Cancel', onClose)}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}
