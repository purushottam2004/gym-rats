// Prints the unique main/helper combinations used by the lift guides.
import { allLiftGuides, liftViewKey } from '../../apps/echo/src/lib/liftGuide.ts'
const combos = new Map()
for (const [, g] of allLiftGuides()) combos.set(liftViewKey(g), { key: liftViewKey(g), main: g.main, helpers: g.helpers })
console.log(JSON.stringify([...combos.values()]))
