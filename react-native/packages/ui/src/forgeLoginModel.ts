export const FORGE_BEATS = ['echo', 'threads', 'assets'] as const

export type ForgeBeat = (typeof FORGE_BEATS)[number]

export type ForgeFrame = {
  beat: ForgeBeat
  step: number
}

export const FORGE_PAGE = '#1c1917'

const ECHO_WIDE_HOLDS = [1200, 1800, 2000, 3000]
const THREADS_WIDE_HOLDS = [2000, 2500, 3500]
const ASSETS_WIDE_HOLDS = [2000, 2500, 2500]
const ECHO_COMPACT_HOLDS = [1500, 2000, 2000]
const THREADS_COMPACT_HOLDS = [1500, 2000, 2000]
const ASSETS_COMPACT_HOLDS = [2000, 2500]

const RESTING_LINE: Record<ForgeBeat, string> = {
  echo: 'A day fills in.',
  threads: 'A role turns the work on.',
  assets: 'Money in, money out.',
}

export function beatIndex(beat: ForgeBeat): number {
  return FORGE_BEATS.indexOf(beat)
}

export function beatTitle(beat: ForgeBeat): string {
  if (beat === 'echo') return 'Echo'
  if (beat === 'threads') return 'Threads'
  return 'Assets'
}

export function beatCode(beat: ForgeBeat): string {
  return String(beatIndex(beat) + 1).padStart(2, '0')
}

export function restingLine(beat: ForgeBeat): string {
  return RESTING_LINE[beat]
}

export function stepCount(beat: ForgeBeat, compact: boolean): number {
  if (beat === 'echo') return compact ? ECHO_COMPACT_HOLDS.length : ECHO_WIDE_HOLDS.length
  if (beat === 'threads') return compact ? THREADS_COMPACT_HOLDS.length : THREADS_WIDE_HOLDS.length
  return compact ? ASSETS_COMPACT_HOLDS.length : ASSETS_WIDE_HOLDS.length
}

export function stepHoldMs(beat: ForgeBeat, step: number, compact: boolean): number {
  const holds =
    beat === 'echo'
      ? compact
        ? ECHO_COMPACT_HOLDS
        : ECHO_WIDE_HOLDS
      : beat === 'threads'
        ? compact
          ? THREADS_COMPACT_HOLDS
          : THREADS_WIDE_HOLDS
        : compact
          ? ASSETS_COMPACT_HOLDS
          : ASSETS_WIDE_HOLDS
  const index = Math.max(0, Math.min(step, holds.length - 1))
  return holds[index] ?? holds[holds.length - 1]
}

export function beatDurationMs(beat: ForgeBeat, compact: boolean): number {
  let total = 0
  for (let step = 0; step < stepCount(beat, compact); step += 1) {
    total += stepHoldMs(beat, step, compact)
  }
  return total
}

function clampStep(step: number, last: number): number {
  if (step < 0) return 0
  if (step > last) return last
  return step
}

export type EchoVisual = {
  showSet: boolean
  showProtein: boolean
  walkDone: boolean
  line: string
}

export function echoVisual(step: number, compact: boolean): EchoVisual {
  if (compact) {
    const index = clampStep(step, 2)
    return {
      showSet: index >= 1,
      showProtein: false,
      walkDone: index >= 2,
      line: ['Sunday', 'Bench 80 × 8', 'Walk done'][index] ?? 'Sunday',
    }
  }
  const index = clampStep(step, 3)
  return {
    showSet: index >= 1,
    showProtein: index >= 2,
    walkDone: index >= 3,
    line: ['Sunday', 'Bench 80 × 8', 'Protein 42 g', 'Walk done'][index] ?? 'Sunday',
  }
}

export type ThreadsVisual = {
  makerOn: boolean
  showThread: boolean
  line: string
}

export function threadsVisual(step: number): ThreadsVisual {
  const index = clampStep(step, 2)
  return {
    makerOn: index >= 1,
    showThread: index >= 2,
    line: ['Maker is off', 'Maker is on', 'Revise the login · Doing'][index] ?? 'Maker is off',
  }
}

export type AssetsVisual = {
  balance: number
  showIn: boolean
  showOut: boolean
  inAccent: boolean
  outAccent: boolean
  line: string
}

export function assetsVisual(step: number, compact: boolean): AssetsVisual {
  if (compact) {
    const done = clampStep(step, 1) >= 1
    return {
      balance: done ? 12940 : 12400,
      showIn: false,
      showOut: done,
      inAccent: false,
      outAccent: done,
      line: done ? 'Out 260' : 'Balance 12,400',
    }
  }
  const index = clampStep(step, 2)
  if (index <= 0) {
    return {
      balance: 12400,
      showIn: false,
      showOut: false,
      inAccent: false,
      outAccent: false,
      line: 'Balance 12,400',
    }
  }
  if (index === 1) {
    return {
      balance: 13200,
      showIn: true,
      showOut: false,
      inAccent: true,
      outAccent: false,
      line: 'In 800',
    }
  }
  return {
    balance: 12940,
    showIn: true,
    showOut: true,
    inAccent: false,
    outAccent: true,
    line: 'Out 260',
  }
}

export function activeLine(beat: ForgeBeat, step: number, compact: boolean): string {
  if (beat === 'echo') return echoVisual(step, compact).line
  if (beat === 'threads') return threadsVisual(step).line
  return assetsVisual(step, compact).line
}

export function nextFrame(frame: ForgeFrame, compact: boolean): ForgeFrame {
  const count = stepCount(frame.beat, compact)
  if (frame.step + 1 < count) return { beat: frame.beat, step: frame.step + 1 }
  const next = FORGE_BEATS[(beatIndex(frame.beat) + 1) % FORGE_BEATS.length] ?? 'echo'
  return { beat: next, step: 0 }
}

export function frameForBeat(beat: ForgeBeat, compact: boolean, reduceMotion: boolean): ForgeFrame {
  if (reduceMotion) return { beat, step: stepCount(beat, compact) - 1 }
  return { beat, step: 0 }
}

export function formatAmount(value: number): string {
  const rounded = Math.round(value)
  const sign = rounded < 0 ? '-' : ''
  const digits = Math.abs(rounded).toString()
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}
