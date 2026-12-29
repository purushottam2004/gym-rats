/**
 * Main and helper muscles for the shared lift catalogue.
 * Kept in the app (no schema change) so it can ship by OTA.
 * Pure module: no runtime imports, so node:test can load it.
 */

export const MUSCLE_LABELS = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  triceps: 'Triceps',
  biceps: 'Biceps',
  forearms: 'Forearms',
  abdominals: 'Abs',
  traps: 'Traps',
  lats: 'Lats',
  middle_back: 'Middle back',
  lower_back: 'Lower back',
  glutes: 'Glutes',
  quadriceps: 'Quads',
  hamstrings: 'Hamstrings',
  adductors: 'Inner thighs',
  calves: 'Calves',
} as const

export type MuscleKey = keyof typeof MUSCLE_LABELS

export type LiftGuide = {
  main: readonly MuscleKey[]
  helpers: readonly MuscleKey[]
}

function guide(main: MuscleKey[], helpers: MuscleKey[]): LiftGuide {
  return { main, helpers }
}

const CHEST_PRESS = guide(
  ['chest'],
  ['shoulders', 'triceps'],
)
const PEC_FLY = guide(
  ['chest'],
  ['shoulders'],
)
const TRICEPS = guide(
  ['triceps'],
  [],
)
const CURL = guide(
  ['biceps'],
  ['forearms'],
)
const PULLDOWN = guide(
  ['lats'],
  ['biceps', 'middle_back'],
)
const ROW = guide(
  ['middle_back', 'lats'],
  ['biceps', 'traps'],
)
const OVERHEAD_PRESS = guide(
  ['shoulders'],
  ['triceps', 'traps'],
)
const SIDE_RAISE = guide(
  ['shoulders'],
  ['traps'],
)
const FRONT_RAISE = guide(
  ['shoulders'],
  ['chest'],
)
const REAR_FLY = guide(
  ['shoulders'],
  ['middle_back', 'traps'],
)
const SQUAT = guide(
  ['quadriceps'],
  ['glutes', 'hamstrings', 'lower_back', 'adductors'],
)
const LEG_PUSH = guide(
  ['quadriceps'],
  ['glutes', 'hamstrings', 'adductors'],
)
const LEG_EXTENSION = guide(
  ['quadriceps'],
  [],
)
const HAM_CURL = guide(
  ['hamstrings'],
  ['calves'],
)
const HINGE = guide(
  ['hamstrings'],
  ['glutes', 'lower_back'],
)
const CALF_RAISE = guide(
  ['calves'],
  [],
)

/** Keyed by lift id in the shared catalogue, so renaming a lift keeps its guide. */
export const GUIDES_BY_LIFT_ID: Record<string, LiftGuide> = {
  '264112f2-d085-43e4-af2c-3121c0dcae64': guide(
    ['abdominals'],
    [],
  ),
  '0eadabb0-75f6-4b00-9f71-d37ededc52ed': OVERHEAD_PRESS,
  '51df1689-7156-48db-bdcf-a60ff28062da': guide(
    ['lats'],
    ['biceps', 'middle_back'],
  ),
  '309899d2-d4c5-48e8-b3d8-7859a1932029': guide(
    ['triceps'],
    ['chest', 'shoulders'],
  ),
  '41148d1d-b811-4cc7-aab5-93f7462b91a4': ROW,
  'c71d28e7-3a02-479c-971d-9c41f9a6937a': ROW,
  '30287fbe-714f-44f4-86ef-e3f551153e6c': ROW,
  '83aa3813-ee78-4030-acf1-95710149b6cd': ROW,
  '66bea8c8-7853-4e53-87f0-14440ea3087d': SQUAT,
  '8f3c3508-adfd-45a1-9e02-e2bd645bc6d7': LEG_PUSH,
  '99bc98d5-142f-4ce2-a5ce-a791fd1b5f8d': LEG_PUSH,
  '49625c9e-2bdb-42eb-8ebb-a54a01863b9f': LEG_EXTENSION,
  '8ce0dc74-6910-49a2-b084-73fac066b84b': LEG_EXTENSION,
  'd317a2ae-2a51-47ec-9901-3a6a466f6cd6': CURL,
  '5366ea63-15ac-420d-b6ab-9c748fea1afa': CURL,
  'b1eb4add-ea7f-4ab0-a187-900e222d18bc': CURL,
  '07fa01f3-6f78-48cb-95e6-a550a78b61da': guide(
    ['forearms'],
    [],
  ),
  '6e109aff-8056-40f0-856e-778468c96eca': CALF_RAISE,
  '0d983825-3113-4934-87ae-1165df1bfcce': CALF_RAISE,
  '3317f498-81fa-4959-8c02-b2aec8426fa2': CHEST_PRESS,
  'b0e8ed6f-dddf-4cbc-91d5-398de2379d67': CHEST_PRESS,
  'bd0a86be-a6cf-4e6d-9420-953c72b80be6': CHEST_PRESS,
  '06bf08ed-f190-4572-ac58-abaaac53e5b2': CHEST_PRESS,
  '83185e7f-8d9a-4fb4-8b6b-9165e9e5f50e': CHEST_PRESS,
  'afc2509c-ad27-43ed-8076-dd906523410a': CHEST_PRESS,
  'bdad7260-cd17-4bd7-b099-2cdcd05d0307': CHEST_PRESS,
  '6c05ca94-dfa9-43af-83f6-6d700e49d1a3': PULLDOWN,
  '13179761-18ff-4d34-a364-b4db69c90ed5': PULLDOWN,
  'aad66623-65ab-40bd-b47d-162d16625d9f': HINGE,
  'c28871b4-b945-4cea-9bf2-4d220acdf220': HAM_CURL,
  '2bcf3422-3807-4867-a728-a4d09e741ef6': HAM_CURL,
  'b11b5c8f-0bef-49fb-89fa-16dbaa381fb3': PEC_FLY,
  '8635ede1-71a4-4b5f-a8eb-41f2750e21c8': REAR_FLY,
  '13a6d23f-7fcc-4229-b9a2-547b8e6f550b': REAR_FLY,
  '43bc5187-dd35-4cea-ae3c-464575cb6b62': FRONT_RAISE,
  '81bdfdc2-9145-469a-a8bf-546f6f4cd727': SIDE_RAISE,
  '0ab19308-555c-41ab-a130-be9becf6193a': SIDE_RAISE,
  '8fc915c8-aae3-4efc-b4a3-cb749b53fda2': guide(
    ['traps'],
    ['forearms'],
  ),
  'ef565a98-a2ab-4257-afb1-06680159d500': guide(
    ['quadriceps'],
    ['hamstrings', 'glutes', 'calves'],
  ),
  '15ef2e8f-2bad-44e1-b537-e3d98d13e584': TRICEPS,
  '9b558220-408b-47c2-8ecf-522033bb9df7': TRICEPS,
  '0dbb166b-6d77-45e6-8c11-a4a91c17fd58': TRICEPS,
  '08650e1e-0ca8-4d40-bee8-1d2a4d442c9d': TRICEPS,
  '76bf338b-1cf8-4c16-9e60-0ee7fa20ab2d': TRICEPS,
  '8c1f00a5-76d6-472c-b18f-eafa7874089f': TRICEPS,
}

/** Null for lifts added after this mapping was written. */
export function liftGuide(liftId: string): LiftGuide | null {
  return GUIDES_BY_LIFT_ID[liftId] ?? null
}

/** Name of the rendered rotation strip for one main/helper combination. */
export function liftViewKey(value: Pick<LiftGuide, 'main' | 'helpers'>): string {
  const main = [...value.main].sort().join('-')
  const helpers = [...value.helpers].sort().join('-')
  return helpers ? `${main}--${helpers}` : main
}

export function muscleList(keys: readonly MuscleKey[]): string {
  return keys.map((key) => MUSCLE_LABELS[key]).join(', ')
}

export function allLiftGuides(): [string, LiftGuide][] {
  return Object.entries(GUIDES_BY_LIFT_ID)
}
