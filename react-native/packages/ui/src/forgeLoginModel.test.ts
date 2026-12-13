import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  activeLine,
  assetsVisual,
  beatDurationMs,
  echoVisual,
  formatAmount,
  frameForBeat,
  nextFrame,
  restingLine,
  threadsVisual,
} from './forgeLoginModel.ts'

describe('Forge login beats', () => {
  it('plays Echo, then Threads, then Assets, then Echo again', () => {
    let frame = { beat: 'echo' as const, step: 0 }
    const seen: string[] = []
    for (let i = 0; i < 12; i += 1) {
      seen.push(`${frame.beat}:${frame.step}`)
      frame = nextFrame(frame, false)
    }
    assert.deepEqual(seen.slice(0, 4), ['echo:0', 'echo:1', 'echo:2', 'echo:3'])
    assert.equal(seen[4], 'threads:0')
    assert.equal(seen[7], 'assets:0')
    assert.equal(seen[10], 'echo:0')
  })

  it('keeps the wide beat lengths', () => {
    assert.equal(beatDurationMs('echo', false), 8000)
    assert.equal(beatDurationMs('threads', false), 8000)
    assert.equal(beatDurationMs('assets', false), 7000)
  })

  it('fills Echo one fact at a time', () => {
    assert.deepEqual(echoVisual(0, false), {
      showSet: false,
      showProtein: false,
      walkDone: false,
      line: 'Sunday',
    })
    assert.equal(echoVisual(1, false).showSet, true)
    assert.equal(echoVisual(1, false).line, 'Bench 80 × 8')
    assert.equal(echoVisual(2, false).showProtein, true)
    assert.equal(echoVisual(2, false).line, 'Protein 42 g')
    assert.equal(echoVisual(3, false).walkDone, true)
    assert.equal(echoVisual(3, false).line, 'Walk done')
  })

  it('drops the protein step on a short screen', () => {
    assert.equal(echoVisual(0, true).line, 'Sunday')
    assert.equal(echoVisual(1, true).showProtein, false)
    assert.equal(echoVisual(1, true).line, 'Bench 80 × 8')
    assert.equal(echoVisual(2, true).walkDone, true)
    assert.equal(nextFrame({ beat: 'echo', step: 2 }, true).beat, 'threads')
  })

  it('turns a Threads role on, then shows the work under it', () => {
    assert.equal(threadsVisual(0).makerOn, false)
    assert.equal(threadsVisual(0).line, 'Maker is off')
    assert.equal(threadsVisual(1).makerOn, true)
    assert.equal(threadsVisual(1).showThread, false)
    assert.equal(threadsVisual(2).showThread, true)
    assert.equal(threadsVisual(2).line, 'Revise the login · Doing')
  })

  it('moves an Assets balance in, then out', () => {
    assert.equal(assetsVisual(0, false).balance, 12400)
    assert.equal(assetsVisual(1, false).balance, 13200)
    assert.equal(assetsVisual(1, false).inAccent, true)
    assert.equal(assetsVisual(1, false).line, 'In 800')
    assert.equal(assetsVisual(2, false).balance, 12940)
    assert.equal(assetsVisual(2, false).outAccent, true)
    assert.equal(assetsVisual(2, false).inAccent, false)
    assert.equal(assetsVisual(2, false).line, 'Out 260')
  })

  it('keeps the short Assets beat to the outgoing amount', () => {
    assert.equal(assetsVisual(0, true).showOut, false)
    assert.equal(assetsVisual(1, true).showIn, false)
    assert.equal(assetsVisual(1, true).showOut, true)
    assert.equal(assetsVisual(1, true).balance, 12940)
    assert.equal(activeLine('assets', 1, true), 'Out 260')
    assert.equal(nextFrame({ beat: 'assets', step: 1 }, true).beat, 'echo')
  })

  it('parks reduced motion on the filled frame of the chosen app', () => {
    assert.deepEqual(frameForBeat('echo', false, true), { beat: 'echo', step: 3 })
    assert.deepEqual(frameForBeat('assets', true, true), { beat: 'assets', step: 1 })
    assert.deepEqual(frameForBeat('threads', false, false), { beat: 'threads', step: 0 })
  })

  it('keeps a quiet line for the apps that are not playing', () => {
    assert.equal(restingLine('echo'), 'A day fills in.')
    assert.equal(restingLine('threads'), 'A role turns the work on.')
    assert.equal(restingLine('assets'), 'Money in, money out.')
  })

  it('formats the balance with thousands separators', () => {
    assert.equal(formatAmount(12400), '12,400')
    assert.equal(formatAmount(13200), '13,200')
    assert.equal(formatAmount(12940), '12,940')
  })
})
