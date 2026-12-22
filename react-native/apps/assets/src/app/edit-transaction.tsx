import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Text } from 'react-native'
import { useAssets } from '../data/AssetsProvider'
import { confirmDelete } from '../lib/confirm'
import { deleteTransaction, loadTransactions, saveTransactionDescription } from '../lib/db'
import {
  CLASSIFICATION_LABEL,
  formatSignedAmount,
  textError,
  TX_DESCRIPTION_MAX,
  type AccountTransaction,
} from '../lib/model'
import { Banner, Field, Loading, PrimaryButton, Screen, SecondaryButton, useChrome } from '../ui/chrome'

export default function EditTransactionScreen() {
  const { id, accountId } = useLocalSearchParams<{ id: string; accountId: string }>()
  const { styles } = useChrome()
  const router = useRouter()
  const { accounts, refresh } = useAssets()
  const account = accounts.find((item) => item.id === accountId)
  const [transaction, setTransaction] = useState<AccountTransaction | null>(null)
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(Boolean(accountId && id))
  const [saving, setSaving] = useState(false)
  const missingIds = !accountId || !id

  useEffect(() => {
    if (!accountId || !id) return
    let cancelled = false
    void loadTransactions(accountId).then((result) => {
      if (cancelled) return
      if ('error' in result) {
        setError(result.error)
        setLoading(false)
        return
      }
      const found = result.transactions.find((item) => item.id === id) ?? null
      setTransaction(found)
      setDescription(found?.description ?? '')
      setError(found ? null : 'Transaction not found')
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [accountId, id])

  async function save() {
    if (!id || !transaction) {
      setError('Transaction not found')
      return
    }
    const invalid = textError(description, 'A transaction description', TX_DESCRIPTION_MAX)
    if (invalid) {
      setError(invalid)
      return
    }
    setSaving(true)
    const message = await saveTransactionDescription(id, description)
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    router.back()
  }

  async function remove() {
    if (!id || !transaction || !account) return
    const transfer = transaction.classification === 'transfer'
    const ok = await confirmDelete(
      'Delete transaction',
      transfer
        ? 'Delete this transfer? Both accounts get their quantity back.'
        : `Delete this transaction? ${account.name} gets the quantity back.`,
    )
    if (!ok) return
    setSaving(true)
    const message = await deleteTransaction(id)
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    router.back()
  }

  if (loading) {
    return (
      <Screen>
        <Loading />
      </Screen>
    )
  }

  return (
    <Screen>
      <Banner text={missingIds ? 'Transaction not found' : error} />
      {transaction && account ? (
        <>
          <Text style={styles.muted}>
            {formatSignedAmount(transaction.amount, account.unit)} ·{' '}
            {CLASSIFICATION_LABEL[transaction.classification]}
          </Text>
          <Field label="Description" multiline onChangeText={setDescription} value={description} />
          <PrimaryButton disabled={saving} label="Save" onPress={() => void save()} />
          <SecondaryButton danger label="Delete transaction" onPress={() => void remove()} />
        </>
      ) : null}
    </Screen>
  )
}
