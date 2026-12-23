export const ACCOUNT_KINDS = ['bank', 'fund', 'credits', 'device', 'other'] as const
export const ACCOUNT_STATUSES = ['idle', 'reserved', 'in_use', 'yielding'] as const
export const KIND_MAX = 40
export const TRANSACTION_CLASSIFICATIONS = [
  'inflow',
  'outflow',
  'yield',
  'transfer',
  'adjustment',
] as const
export const AMOUNT_DIRECTIONS = ['plus', 'minus'] as const

export type BuiltinAccountKind = (typeof ACCOUNT_KINDS)[number]
/** Built-in slug, or the id of a kind this person added. */
export type AccountKind = string
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number]

export type CustomKind = {
  id: string
  name: string
}

export type AssetUnit = {
  id: string
  name: string
}

export type UnitRate = {
  fromUnitId: string
  toUnitId: string
  rate: string
}
export type TransactionClassification = (typeof TRANSACTION_CLASSIFICATIONS)[number]
export type AmountDirection = (typeof AMOUNT_DIRECTIONS)[number]

export const KIND_LABEL: Record<BuiltinAccountKind, string> = {
  bank: 'Bank',
  fund: 'Fund',
  credits: 'Credits',
  device: 'Device',
  other: 'Other',
}

export const STATUS_LABEL: Record<AccountStatus, string> = {
  idle: 'Idle',
  reserved: 'Reserved',
  in_use: 'In use',
  yielding: 'Yielding',
}

export const CLASSIFICATION_LABEL: Record<TransactionClassification, string> = {
  inflow: 'Inflow',
  outflow: 'Outflow',
  yield: 'Yield',
  transfer: 'Transfer',
  adjustment: 'Adjustment',
}

export const DIRECTION_LABEL: Record<AmountDirection, string> = {
  plus: 'Plus',
  minus: 'Minus',
}

export const NAME_MAX = 200
export const UNIT_MAX = 32
export const DESCRIPTION_MAX = 2000
export const LOCATION_MAX = 200
export const TX_DESCRIPTION_MAX = 2000

export type Account = {
  id: string
  name: string
  kind: AccountKind
  unit: string
  quantity: string
  status: AccountStatus
  description: string
  location: string
  updatedAt: string
}

export type AccountTransaction = {
  id: string
  accountId: string
  amount: string
  classification: TransactionClassification
  description: string
  createdAt: string
}

const CUSTOM_KIND_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isBuiltinKind(value: string): value is BuiltinAccountKind {
  return (ACCOUNT_KINDS as readonly string[]).includes(value)
}

export function isAccountKind(value: string): value is AccountKind {
  return isBuiltinKind(value) || CUSTOM_KIND_ID.test(value)
}

export function kindLabel(kind: string, customKinds: CustomKind[]): string {
  if (isBuiltinKind(kind)) return KIND_LABEL[kind]
  return customKinds.find((item) => item.id === kind)?.name ?? 'Kind'
}

export function kindChoices(customKinds: CustomKind[]): {
  options: AccountKind[]
  labels: Record<string, string>
} {
  const options: AccountKind[] = [...ACCOUNT_KINDS, ...customKinds.map((item) => item.id)]
  const labels: Record<string, string> = { ...KIND_LABEL }
  for (const item of customKinds) labels[item.id] = item.name
  return { options, labels }
}

export function kindNameError(value: string, customKinds: CustomKind[]): string | null {
  const invalid = textError(value, 'A kind name', KIND_MAX)
  if (invalid) return invalid
  const lower = value.trim().toLowerCase()
  const taken =
    Object.values(KIND_LABEL).some((label) => label.toLowerCase() === lower) ||
    customKinds.some((item) => item.name.toLowerCase() === lower)
  if (taken) return 'That kind already exists'
  return null
}

export function isAccountStatus(value: string): value is AccountStatus {
  return (ACCOUNT_STATUSES as readonly string[]).includes(value)
}

export function isClassification(value: string): value is TransactionClassification {
  return (TRANSACTION_CLASSIFICATIONS as readonly string[]).includes(value)
}

export function textError(value: string, what: string, max: number): string | null {
  const trimmed = value.trim()
  if (!trimmed) return `${what} must contain text`
  if (trimmed.length > max) return `${what} must be at most ${max} characters`
  return null
}

export function optionalTextError(value: string, what: string, max: number): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed.length > max) return `${what} must be at most ${max} characters`
  return null
}

const QUANTITY_PATTERN = /^[+-]?(\d+(\.\d*)?|\.\d+)$/

export function parseQuantity(raw: string, what = 'Quantity'): string | { error: string } {
  const trimmed = raw.trim().replace(/,/g, '')
  if (!trimmed) return { error: `${what} must be a number` }
  if (!QUANTITY_PATTERN.test(trimmed)) return { error: `${what} must be a number` }
  if (!Number.isFinite(Number(trimmed))) return { error: `${what} must be a number` }
  return trimmed
}

/** The sign a type implies. Null when it can go either way. */
export function fixedDirection(classification: TransactionClassification): AmountDirection | null {
  if (classification === 'inflow' || classification === 'yield') return 'plus'
  if (classification === 'outflow') return 'minus'
  return null
}

export function signedAmount(raw: string, direction: AmountDirection): string | { error: string } {
  const parsed = parseQuantity(raw, 'Amount')
  if (typeof parsed !== 'string') return parsed
  if (Number(parsed) === 0) return { error: 'Amount cannot be zero' }
  const abs = parsed.replace(/^[+-]/, '')
  return direction === 'minus' ? `-${abs}` : abs
}

function formatNumber(raw: string): string {
  const n = Number(raw)
  if (!Number.isFinite(n)) return raw
  return n.toLocaleString('en-IN', { maximumFractionDigits: 8 })
}

/** Rupees with paise only when there are any: ₹80,000 or ₹812.50. */
function formatRupees(n: number): string {
  const paise = Math.round(Math.abs(n) * 100)
  const body = (paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })
  return `${n < 0 && paise > 0 ? '-' : ''}₹${body}`
}

export function formatQuantity(quantity: string, unit: string): string {
  const n = Number(quantity)
  if (isInrUnit(unit) && Number.isFinite(n)) return formatRupees(n)
  return `${formatNumber(quantity)} ${unit}`.trim()
}

export function formatSignedAmount(amount: string, unit: string): string {
  const n = Number(amount)
  const body = formatQuantity(amount, unit)
  if (!Number.isFinite(n) || n < 0) return body
  return `+${body}`
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export type MonthGroup = {
  key: string
  label: string
  transactions: AccountTransaction[]
}

/** Transactions under their local month, in the order given. */
export function transactionsByMonth(transactions: AccountTransaction[]): MonthGroup[] {
  const groups = new Map<string, MonthGroup>()
  for (const item of transactions) {
    const date = new Date(item.createdAt)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    let group = groups.get(key)
    if (!group) {
      const label = date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      group = { key, label, transactions: [] }
      groups.set(key, group)
    }
    group.transactions.push(item)
  }
  return [...groups.values()]
}

function byName(a: Account, b: Account): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
}

export type StatusGroup = {
  status: AccountStatus
  accounts: Account[]
}

export function accountsByStatus(accounts: Account[]): StatusGroup[] {
  return ACCOUNT_STATUSES.map((status) => ({
    status,
    accounts: accounts.filter((account) => account.status === status).sort(byName),
  })).filter((group) => group.accounts.length > 0)
}

export function accountsEmptyMessage(count: number): string {
  if (count > 0) return ''
  return 'Add an account to see what you have and what it is doing.'
}

export function unitNameError(value: string, units: AssetUnit[]): string | null {
  const invalid = textError(value, 'A unit', UNIT_MAX)
  if (invalid) return invalid
  const lower = value.trim().toLowerCase()
  if (units.some((unit) => unit.name.toLowerCase() === lower)) return 'That unit already exists'
  return null
}

export function unitChoices(units: AssetUnit[]): {
  options: string[]
  labels: Record<string, string>
} {
  const options = units.map((unit) => unit.id)
  const labels: Record<string, string> = {}
  for (const unit of units) labels[unit.id] = unit.name
  return { options, labels }
}

export function findUnitByName(units: AssetUnit[], name: string): AssetUnit | undefined {
  const lower = name.trim().toLowerCase()
  return units.find((unit) => unit.name.toLowerCase() === lower)
}

export function isInrUnit(name: string): boolean {
  return name.trim().toLowerCase() === 'inr'
}

function rateNumber(rate: string): number | null {
  const n = Number(rate)
  if (!Number.isFinite(n) || n <= 0) return null
  return n
}

/** How many `to` units equal one `from` unit, following saved rates and their inverses. */
export function conversionFactor(
  fromUnitId: string,
  toUnitId: string,
  rates: UnitRate[],
): number | null {
  if (fromUnitId === toUnitId) return 1
  const edges = new Map<string, { to: string; factor: number }[]>()
  const add = (from: string, to: string, factor: number) => {
    const list = edges.get(from) ?? []
    list.push({ to, factor })
    edges.set(from, list)
  }
  for (const rate of rates) {
    const n = rateNumber(rate.rate)
    if (n === null) continue
    add(rate.fromUnitId, rate.toUnitId, n)
    add(rate.toUnitId, rate.fromUnitId, 1 / n)
  }

  const seen = new Set<string>([fromUnitId])
  const queue: { id: string; factor: number }[] = [{ id: fromUnitId, factor: 1 }]
  while (queue.length > 0) {
    const current = queue.shift()
    if (!current) break
    for (const edge of edges.get(current.id) ?? []) {
      if (seen.has(edge.to)) continue
      const factor = current.factor * edge.factor
      if (edge.to === toUnitId) return factor
      seen.add(edge.to)
      queue.push({ id: edge.to, factor })
    }
  }
  return null
}

export type InrTotal = {
  total: number
  missingUnits: string[]
}

export function totalInInr(accounts: Account[], units: AssetUnit[], rates: UnitRate[]): InrTotal {
  const inr = units.find((unit) => isInrUnit(unit.name))
  let total = 0
  const missing = new Set<string>()

  for (const account of accounts) {
    const quantity = Number(account.quantity)
    if (!Number.isFinite(quantity)) continue
    if (isInrUnit(account.unit)) {
      total += quantity
      continue
    }
    const unit = findUnitByName(units, account.unit)
    if (!unit || !inr) {
      missing.add(account.unit)
      continue
    }
    const factor = conversionFactor(unit.id, inr.id, rates)
    if (factor === null) {
      missing.add(unit.name)
      continue
    }
    total += quantity * factor
  }

  return { total, missingUnits: [...missing].sort((a, b) => a.localeCompare(b)) }
}

export function formatInrTotal(total: number): string {
  return formatQuantity(String(total), 'INR')
}

export function transferCredit(
  amount: string,
  fromUnit: string,
  toUnit: string,
  units: AssetUnit[],
  rates: UnitRate[],
): { credit: string } | { error: string } {
  const parsed = parseQuantity(amount, 'Amount')
  if (typeof parsed !== 'string') return parsed
  const n = Number(parsed)
  if (!(n > 0)) return { error: 'Amount must be greater than zero' }
  if (fromUnit.trim().toLowerCase() === toUnit.trim().toLowerCase()) {
    return { credit: parsed }
  }
  const from = findUnitByName(units, fromUnit)
  const to = findUnitByName(units, toUnit)
  if (!from || !to) return { error: `No rate from ${fromUnit} to ${toUnit}` }
  const factor = conversionFactor(from.id, to.id, rates)
  if (factor === null) return { error: `No rate from ${fromUnit} to ${toUnit}` }
  const credit = n * factor
  if (!Number.isFinite(credit) || credit === 0) return { error: 'Converted amount cannot be zero' }
  return { credit: String(credit) }
}
