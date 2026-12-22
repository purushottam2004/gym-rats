import { getSupabaseClient } from '@rn/auth'
import {
  isAccountKind,
  isAccountStatus,
  isClassification,
  type Account,
  type AccountKind,
  type AccountStatus,
  type AccountTransaction,
  type AssetUnit,
  type CustomKind,
  type TransactionClassification,
  type UnitRate,
} from './model'

type AccountRow = {
  id: string
  name: string
  kind: string
  unit: string
  quantity: string | number
  status: string
  description: string
  location: string
  updated_at: string
}

type TransactionRow = {
  id: string
  account_id: string
  amount: string | number
  classification: string
  description: string
  created_at: string
}

function asQuantity(value: string | number): string {
  return typeof value === 'number' ? String(value) : value
}

function message(error: { message: string } | null, fallback: string): string | null {
  if (!error) return null
  return error.message || fallback
}

function toAccount(row: AccountRow): Account | null {
  if (!isAccountKind(row.kind) || !isAccountStatus(row.status)) return null
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    unit: row.unit,
    quantity: asQuantity(row.quantity),
    status: row.status,
    description: row.description ?? '',
    location: row.location ?? '',
    updatedAt: row.updated_at,
  }
}

export async function loadKinds(): Promise<{ kinds: CustomKind[] } | { error: string }> {
  const { data, error } = await getSupabaseClient()
    .from('assets_kinds')
    .select('id, name')
    .order('created_at', { ascending: true })
  if (error) return { error: error.message }
  const kinds = ((data ?? []) as { id: string; name: string }[]).flatMap((row) => {
    const name = row.name?.trim()
    if (!row.id || !name) return []
    return [{ id: row.id, name }]
  })
  return { kinds }
}

export async function createKind(name: string): Promise<{ id: string } | { error: string }> {
  const { data, error } = await getSupabaseClient().rpc('assets_create_kind', { p_name: name })
  if (error) return { error: error.message }
  if (typeof data !== 'string') return { error: 'Could not add the kind' }
  return { id: data }
}

export async function ensureUnits(): Promise<string | null> {
  return call('assets_ensure_units', {}, 'Could not load units')
}

export async function loadUnits(): Promise<{ units: AssetUnit[] } | { error: string }> {
  const { data, error } = await getSupabaseClient()
    .from('assets_units')
    .select('id, name')
    .order('created_at', { ascending: true })
  if (error) return { error: error.message }
  const units = ((data ?? []) as { id: string; name: string }[]).flatMap((row) => {
    const name = row.name?.trim()
    if (!row.id || !name) return []
    return [{ id: row.id, name }]
  })
  return { units }
}

export async function createUnit(name: string): Promise<{ id: string } | { error: string }> {
  const { data, error } = await getSupabaseClient().rpc('assets_create_unit', { p_name: name })
  if (error) return { error: error.message }
  if (typeof data !== 'string') return { error: 'Could not add the unit' }
  return { id: data }
}

export async function loadRates(): Promise<{ rates: UnitRate[] } | { error: string }> {
  const { data, error } = await getSupabaseClient()
    .from('assets_unit_rates')
    .select('from_unit_id, to_unit_id, rate')
    .order('updated_at', { ascending: false })
  if (error) return { error: error.message }
  const rates = ((data ?? []) as { from_unit_id: string; to_unit_id: string; rate: string | number }[]).map(
    (row) => ({
      fromUnitId: row.from_unit_id,
      toUnitId: row.to_unit_id,
      rate: asQuantity(row.rate),
    }),
  )
  return { rates }
}

export function saveRate(fromUnitId: string, toUnitId: string, rate: string) {
  return call(
    'assets_save_rate',
    { p_from_unit_id: fromUnitId, p_to_unit_id: toUnitId, p_rate: rate },
    'Could not save the rate',
  )
}

export async function loadAccounts(): Promise<{ accounts: Account[] } | { error: string }> {
  const { data, error } = await getSupabaseClient()
    .from('assets_accounts')
    .select('id, name, kind, unit, quantity, status, description, location, updated_at')
    .order('updated_at', { ascending: false })
  if (error) return { error: error.message }
  const accounts = ((data ?? []) as AccountRow[]).flatMap((row) => {
    const account = toAccount(row)
    return account ? [account] : []
  })
  return { accounts }
}

export async function loadTransactions(
  accountId: string,
): Promise<{ transactions: AccountTransaction[] } | { error: string }> {
  const { data, error } = await getSupabaseClient()
    .from('assets_transactions')
    .select('id, account_id, amount, classification, description, created_at')
    .eq('account_id', accountId)
    .order('created_at', { ascending: false })
  if (error) return { error: error.message }
  const transactions = ((data ?? []) as TransactionRow[]).flatMap((row) => {
    if (!isClassification(row.classification)) return []
    return [
      {
        id: row.id,
        accountId: row.account_id,
        amount: asQuantity(row.amount),
        classification: row.classification,
        description: row.description,
        createdAt: row.created_at,
      },
    ]
  })
  return { transactions }
}

async function call(fn: string, args: Record<string, unknown>, fallback: string): Promise<string | null> {
  const { error } = await getSupabaseClient().rpc(fn, args)
  return message(error, fallback)
}

export async function createAccount(input: {
  name: string
  kind: AccountKind
  unit: string
  quantity: string
  status: AccountStatus
  description: string
  location: string
}): Promise<{ id: string } | { error: string }> {
  const { data, error } = await getSupabaseClient().rpc('assets_create_account', {
    p_name: input.name,
    p_kind: input.kind,
    p_unit: input.unit,
    p_quantity: input.quantity,
    p_status: input.status,
    p_description: input.description,
    p_location: input.location,
  })
  if (error) return { error: error.message }
  if (typeof data !== 'string') return { error: 'Could not add the account' }
  return { id: data }
}

export function saveAccount(input: {
  id: string
  name: string
  kind: AccountKind
  unit: string
  description: string
  location: string
}) {
  return call(
    'assets_save_account',
    {
      p_id: input.id,
      p_name: input.name,
      p_kind: input.kind,
      p_unit: input.unit,
      p_description: input.description,
      p_location: input.location,
    },
    'Could not save the account',
  )
}

export function setAccountStatus(id: string, status: AccountStatus) {
  return call('assets_set_status', { p_id: id, p_status: status }, 'Could not update the status')
}

export async function addTransaction(input: {
  accountId: string
  amount: string
  classification: TransactionClassification
  description: string
}): Promise<string | null> {
  return call(
    'assets_add_transaction',
    {
      p_account_id: input.accountId,
      p_amount: input.amount,
      p_classification: input.classification,
      p_description: input.description,
    },
    'Could not add the transaction',
  )
}

export function deleteAccount(id: string) {
  return call('assets_delete_account', { p_id: id }, 'Could not delete the account')
}

export function saveTransactionDescription(id: string, description: string) {
  return call(
    'assets_save_transaction_description',
    { p_id: id, p_description: description },
    'Could not save the description',
  )
}

export function deleteTransaction(id: string) {
  return call('assets_delete_transaction', { p_id: id }, 'Could not delete the transaction')
}

export function transferBetweenAccounts(input: {
  fromId: string
  toId: string
  amount: string
  description: string
}) {
  return call(
    'assets_transfer',
    {
      p_from_id: input.fromId,
      p_to_id: input.toId,
      p_amount: input.amount,
      p_description: input.description,
    },
    'Could not transfer',
  )
}
