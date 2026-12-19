export const ACCOUNT_KINDS = ['bank', 'fund', 'credits', 'device', 'other'] as const
export const ACCOUNT_STATUSES = ['idle', 'reserved', 'in_use', 'yielding'] as const
export const TRANSACTION_CLASSIFICATIONS = [
  'inflow',
  'outflow',
  'yield',
  'transfer',
  'adjustment',
] as const
export const AMOUNT_DIRECTIONS = ['plus', 'minus'] as const

export type AccountKind = (typeof ACCOUNT_KINDS)[number]
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number]
export type TransactionClassification = (typeof TRANSACTION_CLASSIFICATIONS)[number]
export type AmountDirection = (typeof AMOUNT_DIRECTIONS)[number]

export const KIND_LABEL: Record<AccountKind, string> = {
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

export function isAccountKind(value: string): value is AccountKind {
  return (ACCOUNT_KINDS as readonly string[]).includes(value)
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

export function formatQuantity(quantity: string, unit: string): string {
  return `${formatNumber(quantity)} ${unit}`.trim()
}

export function formatSignedAmount(amount: string, unit: string): string {
  const n = Number(amount)
  const body = formatQuantity(amount, unit)
  if (!Number.isFinite(n) || n < 0) return body
  return `+${body}`
}

export function formatLocalDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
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
