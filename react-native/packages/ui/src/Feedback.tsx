import { useEffect, useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'

/** The theme colours the toast and dialog draw with. Every app's palette has them. */
export type FeedbackColors = {
  card: string
  ink: string
  line: string
  muted: string
  button: string
  buttonText: string
  danger: string
}

export type ToastRequest = {
  message: string
  actionLabel?: string
  onAction?: () => void
}

export type ConfirmRequest = {
  title: string
  message: string
  confirmLabel?: string
  /** Null leaves a single button, for a message that only has to be read. */
  cancelLabel?: string | null
}

type Pending = ConfirmRequest & { resolve: (ok: boolean) => void }

let toastListener: ((toast: ToastRequest) => void) | null = null
let confirmListener: ((pending: Pending) => void) | null = null

/** A short line at the bottom of the screen. Does nothing without a `ToastHost`. */
export function showToast(toast: ToastRequest): void {
  toastListener?.(toast)
}

/** Asks in an in-app dialog. Null when no `ConfirmHost` is on screen. */
export function askConfirm(request: ConfirmRequest): Promise<boolean> | null {
  const listener = confirmListener
  if (!listener) return null
  return new Promise((resolve) => listener({ ...request, resolve }))
}

export function ToastHost({ colors, bottom = 96 }: { colors: FeedbackColors; bottom?: number }) {
  const [toast, setToast] = useState<ToastRequest | null>(null)

  useEffect(() => {
    // A new object each time, so repeating a message restarts its timer.
    const listener = (next: ToastRequest) => setToast({ ...next })
    toastListener = listener
    return () => {
      if (toastListener === listener) toastListener = null
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), toast.onAction ? 5000 : 2500)
    return () => clearTimeout(timer)
  }, [toast])

  if (!toast) return null

  return (
    <View pointerEvents="box-none" style={[styles.toastArea, { bottom }]}>
      <View accessibilityLiveRegion="polite" style={[styles.toast, { backgroundColor: colors.button }]}>
        <Text style={[styles.toastText, { color: colors.buttonText }]}>{toast.message}</Text>
        {toast.onAction ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => {
              setToast(null)
              toast.onAction?.()
            }}
          >
            <Text style={[styles.toastAction, { color: colors.buttonText }]}>
              {toast.actionLabel ?? 'Undo'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  )
}

export function ConfirmHost({ colors }: { colors: FeedbackColors }) {
  const [pending, setPending] = useState<Pending | null>(null)

  useEffect(() => {
    const listener = (next: Pending) =>
      setPending((previous) => {
        previous?.resolve(false)
        return next
      })
    confirmListener = listener
    return () => {
      if (confirmListener === listener) confirmListener = null
    }
  }, [])

  if (!pending) return null

  function answer(ok: boolean) {
    pending?.resolve(ok)
    setPending(null)
  }

  const cancelLabel = pending.cancelLabel === undefined ? 'Cancel' : pending.cancelLabel

  return (
    <Modal animationType="fade" onRequestClose={() => answer(false)} transparent visible>
      <View style={styles.backdrop}>
        <View
          accessibilityRole="alert"
          style={[styles.dialog, { backgroundColor: colors.card, borderColor: colors.line }]}
        >
          <Text style={[styles.title, { color: colors.ink }]}>{pending.title}</Text>
          <Text style={[styles.message, { color: colors.muted }]}>{pending.message}</Text>
          <View style={styles.actions}>
            {cancelLabel === null ? null : (
              <Pressable
                accessibilityRole="button"
                onPress={() => answer(false)}
                style={[styles.action, { borderColor: colors.line }]}
              >
                <Text style={[styles.actionText, { color: colors.ink }]}>{cancelLabel}</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => answer(true)}
              style={[styles.action, { borderColor: colors.line }]}
            >
              <Text
                style={[styles.actionText, { color: cancelLabel === null ? colors.ink : colors.danger }]}
              >
                {pending.confirmLabel ?? 'OK'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  toastArea: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    maxWidth: 420,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 12,
    boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
  },
  toastText: { flexShrink: 1, fontSize: 15 },
  toastAction: { fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  dialog: { width: '100%', maxWidth: 360, borderRadius: 16, borderWidth: 1, padding: 20, gap: 8 },
  title: { fontSize: 17, fontWeight: '700' },
  message: { fontSize: 15, lineHeight: 21 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  action: { flex: 1, borderWidth: 1, borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  actionText: { fontSize: 15, fontWeight: '600' },
})
