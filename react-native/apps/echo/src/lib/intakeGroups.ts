import type { Measure } from './measure'

type GroupableIntake = {
  id: string
  amount: number
  logged_on?: string
  food: {
    id?: string
    measure: Measure
    is_other?: boolean
  }
}

export type IntakeGroup<T> = {
  key: string
  first: T
  amount: number
  intakes: T[]
}

export function sumIntakeAmounts(intakes: readonly { amount: number }[]): number {
  if (intakes.length === 1) return intakes[0].amount
  const total = intakes.reduce((sum, intake) => sum + intake.amount, 0)
  // Remove binary floating-point artifacts such as 0.1 + 0.2.
  return Number(total.toPrecision(12))
}

/** Combine catalog food intakes for display, keeping the original intakes and first-seen order. */
export function groupIntakes<T extends GroupableIntake>(intakes: readonly T[]): IntakeGroup<T>[] {
  const groups: IntakeGroup<T>[] = []
  const byKey = new Map<string, IntakeGroup<T>>()

  for (const intake of intakes) {
    // One-off Other foods have their own nutrient details.
    const key =
      intake.food.id && !intake.food.is_other
        ? JSON.stringify(['food', intake.logged_on ?? '', intake.food.id, intake.food.measure])
        : JSON.stringify(['intake', intake.id])
    const existing = byKey.get(key)
    if (existing) {
      existing.intakes.push(intake)
    } else {
      const group = { key, first: intake, amount: intake.amount, intakes: [intake] }
      byKey.set(key, group)
      groups.push(group)
    }
  }

  for (const group of groups) {
    group.amount = sumIntakeAmounts(group.intakes)
  }
  return groups
}

export function intakeDeleteMessage(
  intakes: readonly {
    amount: number
    food: { name: string; measure: Measure }
    source_habit_id: string | null
    source_habit_name: string | null
  }[],
): string {
  const first = intakes[0]
  if (!first) return ''
  const measure = first.food.measure === 'unit' ? 'Unit' : first.food.measure
  const message =
    intakes.length === 1
      ? `Remove ${first.food.name} from this day's log?`
      : `Remove all ${first.food.name} (${sumIntakeAmounts(intakes)} ${measure}) from this day's log?`

  const habits = new Map<string, { name: string; count: number }>()
  for (const intake of intakes) {
    if (!intake.source_habit_name) continue
    const key = intake.source_habit_id ?? intake.source_habit_name
    const habit = habits.get(key)
    if (habit) habit.count += 1
    else habits.set(key, { name: intake.source_habit_name, count: 1 })
  }
  if (habits.size === 0) return message
  const warnings = [...habits.values()].map(
    (habit) => `${habit.name} habit will also be reduced by ${habit.count}`,
  )
  return `${message}\n\n${warnings.join('\n')}`
}
