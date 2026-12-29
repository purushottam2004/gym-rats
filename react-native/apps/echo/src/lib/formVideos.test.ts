import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { formVideo } from './formVideos.ts'
import { GUIDES_BY_LIFT_ID } from './liftGuide.ts'

describe('formVideo', () => {
  it('has a video for every lift with a guide', () => {
    for (const id of Object.keys(GUIDES_BY_LIFT_ID)) assert.ok(formVideo(id)?.url.startsWith('https://'), id)
  })

  it('has none for an unknown lift', () => {
    assert.equal(formVideo('nope'), null)
  })
})
