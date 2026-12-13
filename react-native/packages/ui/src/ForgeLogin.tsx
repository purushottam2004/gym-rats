import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import {
  AccessibilityInfo,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native'
import {
  FORGE_BEATS,
  FORGE_PAGE,
  activeLine,
  assetsVisual,
  beatCode,
  beatTitle,
  echoVisual,
  formatAmount,
  frameForBeat,
  nextFrame,
  restingLine,
  stepCount,
  stepHoldMs,
  threadsVisual,
  type ForgeBeat,
  type ForgeFrame,
} from './forgeLoginModel'

const WIDE_MIN = 840
const INK = '#fafaf9'
const MUTED = '#a8a29e'
const QUIET = '#78716c'
const LINE = '#44403c'
const LIFTED = '#292524'
const ACCENT = '#fb923c'
const PAPER = '#f7f4ef'
const PAPER_INK = '#1c1917'
const PAPER_MUTED = '#6b645c'
const PAPER_ACCENT = '#c2410c'
const DONE_BG = '#bbf7d0'
const DONE_TEXT = '#15803d'
const SWITCH_ON = '#34C759'
const DANGER = '#f87171'

type Props = {
  onSignIn: (email: string, password: string) => Promise<string | null>
  /** Sends a Supabase password-reset email. Return an error message or null. */
  onRequestPasswordReset: (email: string) => Promise<string | null>
}

type FormMode = 'signIn' | 'forgot'

export function ForgeLogin({ onSignIn, onRequestPasswordReset }: Props) {
  const { width } = useWindowDimensions()
  const compact = width < WIDE_MIN
  const [reduceMotion, setReduceMotion] = useState(false)
  const [frame, setFrame] = useState<ForgeFrame>({ beat: 'echo', step: 0 })
  const visible = useMemo(() => {
    const step = Math.min(frame.step, stepCount(frame.beat, compact) - 1)
    if (step === frame.step) return frame
    return { beat: frame.beat, step }
  }, [compact, frame])
  const [hovered, setHovered] = useState(false)
  const [fieldFocused, setFieldFocused] = useState(false)
  const [mode, setMode] = useState<FormMode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resetSent, setResetSent] = useState(false)
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null)
  const focusCount = useRef(0)
  const paused = reduceMotion || hovered || fieldFocused

  function focusField() {
    focusCount.current += 1
    setFieldFocused(true)
  }

  function blurField() {
    focusCount.current = Math.max(0, focusCount.current - 1)
    requestAnimationFrame(() => {
      if (focusCount.current === 0) setFieldFocused(false)
    })
  }

  useEffect(() => {
    let active = true
    const apply = (value: boolean) => {
      if (!active) return
      setReduceMotion(value)
      if (value) {
        setFrame((current) => frameForBeat(current.beat, compact, true))
      }
    }
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', apply)
    void AccessibilityInfo.isReduceMotionEnabled().then(apply)
    return () => {
      active = false
      subscription.remove()
    }
  }, [compact])

  useEffect(() => {
    if (paused) return
    const timer = setTimeout(() => {
      setFrame((current) => {
        const step = Math.min(current.step, stepCount(current.beat, compact) - 1)
        return nextFrame({ beat: current.beat, step }, compact)
      })
    }, stepHoldMs(visible.beat, visible.step, compact))
    return () => clearTimeout(timer)
  }, [paused, visible, compact])

  function select(beat: ForgeBeat) {
    setFrame(frameForBeat(beat, compact, reduceMotion))
  }

  function showForgot() {
    setMode('forgot')
    setError(null)
    setResetSent(false)
    setPassword('')
  }

  function showSignIn() {
    setMode('signIn')
    setError(null)
    setResetSent(false)
  }

  async function handleSignIn() {
    setLoading(true)
    setError(null)
    if (!email.trim() || !password) {
      setError('Enter the email and password you were given.')
      setLoading(false)
      return
    }
    try {
      const message = await onSignIn(email.trim(), password)
      if (message) setError(message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.')
    } finally {
      setLoading(false)
    }
  }

  async function handleRequestReset() {
    setLoading(true)
    setError(null)
    setResetSent(false)
    if (!email.trim()) {
      setError('Enter the email for your Forge account.')
      setLoading(false)
      return
    }
    try {
      const message = await onRequestPasswordReset(email.trim())
      if (message) {
        setError(message)
      } else {
        setResetSent(true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.')
    } finally {
      setLoading(false)
    }
  }

  const form = (
    <View style={styles.form}>
      {mode === 'forgot' ? (
        <Text style={styles.formLead}>
          Enter your email and we will send a link to choose a new password.
        </Text>
      ) : null}
      <Text style={styles.label}>Email</Text>
      <TextInput
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        keyboardType="email-address"
        onBlur={blurField}
        onChangeText={setEmail}
        onFocus={focusField}
        onSubmitEditing={() => {
          if (mode === 'forgot') void handleRequestReset()
          else passwordRef.current?.focus()
        }}
        placeholder="you@email.com"
        placeholderTextColor={QUIET}
        returnKeyType={mode === 'forgot' ? 'send' : 'next'}
        style={styles.input}
        textContentType="username"
        value={email}
      />
      {mode === 'signIn' ? (
        <>
          <Text style={styles.label}>Password</Text>
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            onBlur={blurField}
            onChangeText={setPassword}
            onFocus={focusField}
            onSubmitEditing={() => void handleSignIn()}
            placeholder="Password"
            placeholderTextColor={QUIET}
            ref={passwordRef}
            returnKeyType="go"
            secureTextEntry
            style={styles.input}
            textContentType="password"
            value={password}
          />
          <Pressable
            accessibilityRole="button"
            onPress={showForgot}
            style={styles.forgotLink}
          >
            <Text style={styles.forgotLinkText}>Forgot password?</Text>
          </Pressable>
        </>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {resetSent ? (
        <Text style={styles.success}>Check your email for a reset link.</Text>
      ) : null}
      {mode === 'signIn' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: loading }}
          disabled={loading}
          onPress={() => void handleSignIn()}
          style={[styles.button, loading && styles.buttonDisabled]}
        >
          <Text style={styles.buttonText}>{loading ? 'Signing in…' : 'Sign in'}</Text>
        </Pressable>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: loading }}
            disabled={loading}
            onPress={() => void handleRequestReset()}
            style={[styles.button, loading && styles.buttonDisabled]}
          >
            <Text style={styles.buttonText}>
              {loading ? 'Sending…' : resetSent ? 'Send again' : 'Send reset link'}
            </Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={showSignIn} style={styles.secondaryLink}>
            <Text style={styles.forgotLinkText}>Back to sign in</Text>
          </Pressable>
        </>
      )}
    </View>
  )

  const stage = (
    <Pressable
      accessibilityLabel={`${beatTitle(visible.beat)}. ${restingLine(visible.beat)}`}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={compact ? styles.stagePressCompact : styles.stagePress}
    >
      <Stage compact={compact} frame={visible} reduceMotion={reduceMotion} />
    </Pressable>
  )

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.page}
    >
      {compact ? (
        <ScrollView
          contentContainerStyle={styles.narrow}
          keyboardShouldPersistTaps="handled"
          style={styles.page}
        >
          <Text style={styles.mark}>Forge</Text>
          <View style={styles.chips}>
            {FORGE_BEATS.map((beat) => {
              const selected = visible.beat === beat
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={beat}
                  onPress={() => select(beat)}
                  style={styles.chip}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextOn]}>{beatTitle(beat)}</Text>
                  <View style={[styles.chipTick, selected && styles.chipTickOn]} />
                </Pressable>
              )
            })}
          </View>
          {fieldFocused ? null : stage}
          {form}
        </ScrollView>
      ) : (
        <View style={styles.wide}>
          {stage}
          <View style={styles.account}>
            <Text style={styles.mark}>Forge</Text>
            <Text style={styles.lead}>One account for Echo, Threads, and Assets.</Text>
            <View style={styles.rows}>
              {FORGE_BEATS.map((beat) => {
                const selected = visible.beat === beat
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={beat}
                    onPress={() => select(beat)}
                    style={[styles.rowButton, selected && styles.rowButtonOn]}
                  >
                    <Text style={[styles.rowName, selected && styles.rowNameOn]}>{beatTitle(beat)}</Text>
                    <Text numberOfLines={1} style={[styles.rowLine, selected && styles.rowLineOn]}>
                      {selected ? activeLine(beat, visible.step, false) : restingLine(beat)}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
            {form}
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  )
}

function Stage({
  frame,
  compact,
  reduceMotion,
}: {
  frame: ForgeFrame
  compact: boolean
  reduceMotion: boolean
}) {
  return (
    <View style={compact ? styles.stageCompact : styles.stage}>
      <View style={compact ? styles.stageBodyCompact : styles.stageBody}>
      <View style={styles.stageHead}>
        <Text style={styles.stageIndex}>
          <Text style={styles.stageIndexOn}>{beatCode(frame.beat)}</Text>
          <Text style={styles.stageIndexOff}> / 03</Text>
          <Text style={styles.stageTitle}>  {beatTitle(frame.beat)}</Text>
        </Text>
        {compact ? null : (
          <View style={styles.ticks}>
            {FORGE_BEATS.map((beat) => (
              <View key={beat} style={[styles.tick, frame.beat === beat && styles.tickOn]} />
            ))}
          </View>
        )}
      </View>
      <View style={[styles.scene, compact && styles.sceneCompact]}>
        {frame.beat === 'echo' ? (
          <EchoScene compact={compact} reduceMotion={reduceMotion} step={frame.step} />
        ) : null}
        {frame.beat === 'threads' ? (
          <ThreadsScene reduceMotion={reduceMotion} step={frame.step} />
        ) : null}
        {frame.beat === 'assets' ? (
          <AssetsScene compact={compact} reduceMotion={reduceMotion} step={frame.step} />
        ) : null}
      </View>
      <Text style={styles.caption}>{restingLine(frame.beat)}</Text>
      </View>
    </View>
  )
}

function EchoScene({
  step,
  compact,
  reduceMotion,
}: {
  step: number
  compact: boolean
  reduceMotion: boolean
}) {
  const visual = echoVisual(step, compact)
  const [setX] = useState(() => new Animated.Value(visual.showSet ? 0 : 16))
  const [setOpacity] = useState(() => new Animated.Value(visual.showSet ? 1 : 0))
  const [fill] = useState(() => new Animated.Value(visual.showProtein ? 1 : 0))
  const [trackWidth, setTrackWidth] = useState(120)

  useEffect(() => {
    const duration = reduceMotion ? 0 : 420
    Animated.parallel([
      Animated.timing(setX, {
        toValue: visual.showSet ? 0 : 16,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(setOpacity, {
        toValue: visual.showSet ? 1 : 0,
        duration,
        useNativeDriver: true,
      }),
    ]).start()
  }, [reduceMotion, setOpacity, setX, visual.showSet])

  useEffect(() => {
    Animated.timing(fill, {
      toValue: visual.showProtein ? 1 : 0,
      duration: reduceMotion ? 0 : 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
  }, [fill, reduceMotion, visual.showProtein])

  const barWidth = fill.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(trackWidth, 1)] })

  return (
    <View style={styles.echoCard}>
      <Text style={styles.day}>Sunday</Text>
      <View style={styles.echoRow}>
        <Text style={styles.echoLabel}>Bench press</Text>
        <Animated.Text style={[styles.echoValue, styles.accentValue, { opacity: setOpacity, transform: [{ translateX: setX }] }]}>
          80 × 8
        </Animated.Text>
      </View>
      {compact ? null : (
        <View style={styles.echoRow}>
          <Text style={styles.echoLabel}>Protein</Text>
          <View
            onLayout={(event) => {
              const next = Math.round(event.nativeEvent.layout.width)
              setTrackWidth((current) => (current === next ? current : next))
            }}
            style={styles.barTrack}
          >
            <Animated.View style={[styles.barFill, { width: barWidth }]} />
          </View>
          <Text style={[styles.echoAmount, visual.showProtein && styles.accentValue]}>
            {visual.showProtein ? '42 g' : ''}
          </Text>
        </View>
      )}
      <View style={[styles.echoRow, visual.walkDone && styles.walkDone]}>
        <Text style={[styles.echoLabel, visual.walkDone && styles.walkDoneText]}>Walk</Text>
        <Text style={[styles.echoValue, visual.walkDone && styles.walkDoneText]}>
          {visual.walkDone ? 'done' : ''}
        </Text>
      </View>
    </View>
  )
}

function ThreadsScene({ step, reduceMotion }: { step: number; reduceMotion: boolean }) {
  const visual = threadsVisual(step)
  const [knob] = useState(() => new Animated.Value(visual.makerOn ? 1 : 0))
  const [threadY] = useState(() => new Animated.Value(visual.showThread ? 0 : 10))
  const [threadOpacity] = useState(() => new Animated.Value(visual.showThread ? 1 : 0))

  useEffect(() => {
    Animated.timing(knob, {
      toValue: visual.makerOn ? 1 : 0,
      duration: reduceMotion ? 0 : 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start()
  }, [knob, reduceMotion, visual.makerOn])

  useEffect(() => {
    const duration = reduceMotion ? 0 : 420
    Animated.parallel([
      Animated.timing(threadY, {
        toValue: visual.showThread ? 0 : 10,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(threadOpacity, {
        toValue: visual.showThread ? 1 : 0,
        duration,
        useNativeDriver: true,
      }),
    ]).start()
  }, [reduceMotion, threadOpacity, threadY, visual.showThread])

  const knobX = knob.interpolate({ inputRange: [0, 1], outputRange: [0, 14] })

  return (
    <View style={styles.paper}>
      <Text style={styles.kicker}>Roles</Text>
      <View style={styles.roleRow}>
        <Text style={styles.paperLabel}>Editor</Text>
        <Switch on />
      </View>
      <View style={styles.roleRow}>
        <Text style={styles.paperLabel}>Maker</Text>
        <Switch knobX={knobX} on={visual.makerOn} />
      </View>
      <Text style={[styles.kicker, styles.kickerGap]}>Doing</Text>
      <View style={styles.roleRow}>
        <Text style={styles.paperQuiet}>Notes for Friday</Text>
        <Text style={styles.paperQuiet}>Editor</Text>
      </View>
      <Animated.View
        style={{ opacity: threadOpacity, transform: [{ translateY: threadY }] }}
        pointerEvents={visual.showThread ? 'auto' : 'none'}
      >
        <View style={styles.roleRow}>
          <Text style={styles.paperLabel}>Revise the login</Text>
          <Text style={styles.doing}>Doing</Text>
        </View>
        <Text style={styles.logLine}>Picked the dark stage.</Text>
      </Animated.View>
    </View>
  )
}

function Switch({
  on,
  knobX,
}: {
  on: boolean
  knobX?: Animated.AnimatedInterpolation<number>
}) {
  return (
    <View style={[styles.switchTrack, on && styles.switchTrackOn]}>
      <Animated.View
        style={[styles.switchKnob, { transform: [{ translateX: knobX ?? (on ? 14 : 0) }] }]}
      />
    </View>
  )
}

function AssetsScene({
  step,
  compact,
  reduceMotion,
}: {
  step: number
  compact: boolean
  reduceMotion: boolean
}) {
  const visual = assetsVisual(step, compact)
  const [shown, setShown] = useState(visual.balance)
  const fromRef = useRef(visual.balance)

  useEffect(() => {
    const target = visual.balance
    if (reduceMotion || fromRef.current === target) {
      fromRef.current = target
      if (reduceMotion) {
        const id = requestAnimationFrame(() => setShown(target))
        return () => cancelAnimationFrame(id)
      }
      return
    }
    const from = fromRef.current
    const start = Date.now()
    let raf = 0
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / 640)
      const eased = 1 - (1 - t) * (1 - t)
      const next = Math.round(from + (visual.balance - from) * eased)
      setShown(next)
      if (t < 1) {
        raf = requestAnimationFrame(tick)
      } else {
        fromRef.current = visual.balance
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reduceMotion, visual.balance])

  return (
    <View style={styles.paper}>
      <Text style={styles.kicker}>Balance</Text>
      <Text style={styles.balance}>{formatAmount(shown)}</Text>
      {visual.showIn ? (
        <Text style={[styles.move, visual.inAccent && styles.moveAccent]}>+ 800</Text>
      ) : null}
      {visual.showOut ? (
        <Text style={[styles.move, visual.outAccent && styles.moveAccent]}>− 260</Text>
      ) : (
        <Text style={styles.move}> </Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: FORGE_PAGE,
  },
  wide: {
    flex: 1,
    flexDirection: 'row',
  },
  narrow: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 24,
  },
  stagePress: {
    flex: 1,
  },
  stagePressCompact: {
    alignSelf: 'stretch',
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 28,
  },
  stageCompact: {
    alignSelf: 'stretch',
    alignItems: 'stretch',
    paddingVertical: 8,
    justifyContent: 'flex-start',
  },
  stageBody: {
    width: '100%',
    maxWidth: 420,
  },
  stageBodyCompact: {
    alignSelf: 'stretch',
  },
  stageHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  stageIndex: {
    color: INK,
    fontSize: 15,
    fontWeight: '600',
  },
  stageIndexOn: {
    color: INK,
  },
  stageIndexOff: {
    color: QUIET,
    fontWeight: '500',
  },
  stageTitle: {
    color: INK,
    fontWeight: '600',
  },
  ticks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tick: {
    width: 16,
    height: 3,
    borderRadius: 2,
    backgroundColor: LINE,
  },
  tickOn: {
    width: 28,
    backgroundColor: ACCENT,
  },
  scene: {
    minHeight: 196,
    justifyContent: 'center',
  },
  sceneCompact: {
    minHeight: 148,
  },
  caption: {
    marginTop: 18,
    color: MUTED,
    fontSize: 15,
  },
  account: {
    width: 400,
    borderLeftWidth: 1,
    borderLeftColor: LINE,
    paddingHorizontal: 32,
    paddingVertical: 36,
    justifyContent: 'center',
  },
  mark: {
    color: INK,
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  lead: {
    marginTop: 8,
    color: MUTED,
    fontSize: 15,
    lineHeight: 21,
  },
  rows: {
    marginTop: 28,
    gap: 4,
  },
  rowButton: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  rowButtonOn: {
    backgroundColor: LIFTED,
  },
  rowName: {
    color: MUTED,
    fontSize: 15,
    fontWeight: '600',
  },
  rowNameOn: {
    color: INK,
  },
  rowLine: {
    color: QUIET,
    fontSize: 14,
  },
  rowLineOn: {
    color: ACCENT,
  },
  chips: {
    flexDirection: 'row',
    gap: 18,
    marginTop: 18,
    marginBottom: 8,
  },
  chip: {
    paddingBottom: 2,
  },
  chipText: {
    color: MUTED,
    fontSize: 15,
    fontWeight: '600',
  },
  chipTextOn: {
    color: INK,
  },
  chipTick: {
    marginTop: 6,
    height: 3,
    borderRadius: 2,
    backgroundColor: LINE,
  },
  chipTickOn: {
    backgroundColor: ACCENT,
  },
  form: {
    marginTop: 28,
  },
  formLead: {
    marginBottom: 12,
    color: MUTED,
    fontSize: 15,
    lineHeight: 21,
  },
  label: {
    marginTop: 4,
    color: MUTED,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    marginTop: 6,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: LIFTED,
    borderWidth: 1,
    borderColor: LINE,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 17,
    color: INK,
  },
  forgotLink: {
    alignSelf: 'flex-start',
    marginTop: -4,
    marginBottom: 12,
  },
  secondaryLink: {
    alignSelf: 'center',
    marginTop: 16,
  },
  forgotLinkText: {
    color: ACCENT,
    fontSize: 14,
    fontWeight: '600',
  },
  error: {
    color: DANGER,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  success: {
    color: DONE_TEXT,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  button: {
    marginTop: 4,
    borderRadius: 14,
    backgroundColor: INK,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonText: {
    color: FORGE_PAGE,
    fontSize: 17,
    fontWeight: '600',
  },
  echoCard: {
    backgroundColor: LIFTED,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  day: {
    color: INK,
    fontSize: 18,
    fontWeight: '700',
  },
  echoRow: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 8,
  },
  echoLabel: {
    color: MUTED,
    fontSize: 15,
    width: 108,
  },
  echoValue: {
    color: INK,
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 'auto',
    fontVariant: ['tabular-nums'],
  },
  echoAmount: {
    width: 48,
    textAlign: 'right',
    color: INK,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  accentValue: {
    color: ACCENT,
  },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: LINE,
    overflow: 'hidden',
    marginRight: 12,
  },
  barFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: DONE_BG,
  },
  walkDone: {
    backgroundColor: DONE_BG,
    paddingHorizontal: 8,
    marginHorizontal: -8,
  },
  walkDoneText: {
    color: DONE_TEXT,
  },
  paper: {
    backgroundColor: PAPER,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  kicker: {
    color: PAPER_MUTED,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  kickerGap: {
    marginTop: 16,
  },
  roleRow: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  paperLabel: {
    color: PAPER_INK,
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  paperQuiet: {
    color: PAPER_MUTED,
    fontSize: 15,
  },
  doing: {
    color: DONE_TEXT,
    fontSize: 13,
    fontWeight: '700',
  },
  logLine: {
    color: PAPER_MUTED,
    fontSize: 14,
    marginTop: 2,
  },
  switchTrack: {
    width: 36,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#d6d3d1',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  switchTrackOn: {
    backgroundColor: SWITCH_ON,
  },
  switchKnob: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#ffffff',
  },
  balance: {
    color: PAPER_INK,
    fontSize: 36,
    fontWeight: '700',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  move: {
    marginTop: 8,
    color: PAPER_INK,
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  moveAccent: {
    color: PAPER_ACCENT,
  },
})
