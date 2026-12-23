import { showToast } from '@rn/ui'
import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Text } from 'react-native'
import { ChoiceRow } from '../components/ChoiceRow'
import { useAssets } from '../data/AssetsProvider'
import { transferBetweenAccounts } from '../lib/db'
import { formatQuantity, optionalTextError, transferCredit, TX_DESCRIPTION_MAX } from '../lib/model'
import { Banner, Field, PrimaryButton, Screen, useChrome } from '../ui/chrome'

export default function TransferScreen() {
  const { styles } = useChrome()
  const router = useRouter()
  const { accounts, units, rates, refresh } = useAssets()
  const ordered = useMemo(
    () => [...accounts].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
    [accounts],
  )
  const labels = useMemo(() => {
    const next: Record<string, string> = {}
    for (const account of ordered) next[account.id] = account.name
    return next
  }, [ordered])
  const options = ordered.map((account) => account.id)
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const from = ordered.find((account) => account.id === fromId) ?? ordered[0]
  const to =
    ordered.find((account) => account.id === toId && account.id !== from?.id) ??
    ordered.find((account) => account.id !== from?.id)

  const preview =
    from && to && amount.trim()
      ? transferCredit(amount, from.unit, to.unit, units, rates)
      : null
  const overdraw =
    Boolean(from && amount.trim()) &&
    Number(amount.trim().replace(/,/g, '')) > Number(from?.quantity)

  async function save() {
    if (!from || !to) {
      setError('Pick two different accounts')
      return
    }
    const converted = transferCredit(amount, from.unit, to.unit, units, rates)
    if ('error' in converted) {
      setError(converted.error)
      return
    }
    if (Number(amount.trim().replace(/,/g, '')) > Number(from.quantity)) {
      setError('Not enough on that account')
      return
    }
    const noteInvalid = optionalTextError(description, 'A description', TX_DESCRIPTION_MAX)
    if (noteInvalid) {
      setError(noteInvalid)
      return
    }
    setSaving(true)
    const message = await transferBetweenAccounts({
      fromId: from.id,
      toId: to.id,
      amount: amount.trim().replace(/,/g, ''),
      description,
    })
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    router.back()
    showToast({ message: 'Transfer done' })
  }

  return (
    <Screen>
      <Banner text={error} />
      {ordered.length < 2 ? (
        <Text style={styles.muted}>Add another account before you transfer.</Text>
      ) : (
        <>
          <Text style={styles.label}>From</Text>
          <ChoiceRow
            labels={labels}
            onChange={setFromId}
            options={options}
            value={from?.id ?? ''}
          />
          {from ? (
            <Text style={styles.muted}>{formatQuantity(from.quantity, from.unit)}</Text>
          ) : null}
          <Text style={styles.label}>To</Text>
          <ChoiceRow labels={labels} onChange={setToId} options={options} value={to?.id ?? ''} />
          {to ? <Text style={styles.muted}>{formatQuantity(to.quantity, to.unit)}</Text> : null}
          <Field
            keyboardType="decimal-pad"
            label={from ? `Amount in ${from.unit}` : 'Amount'}
            onChangeText={setAmount}
            value={amount}
          />
          {overdraw ? <Text style={styles.error}>Not enough on that account</Text> : null}
          {!overdraw && preview && 'credit' in preview && from && to ? (
            <Text style={styles.muted}>
              {formatQuantity(amount.trim().replace(/,/g, ''), from.unit)} leaves {from.name}.{' '}
              {formatQuantity(preview.credit, to.unit)} arrives in {to.name}.
            </Text>
          ) : null}
          {!overdraw && preview && 'error' in preview ? (
            <Text style={styles.error}>{preview.error}</Text>
          ) : null}
          <Field
            label="Note (optional)"
            multiline
            onChangeText={setDescription}
            value={description}
          />
          <PrimaryButton disabled={saving} label="Transfer" onPress={() => void save()} />
        </>
      )}
    </Screen>
  )
}
