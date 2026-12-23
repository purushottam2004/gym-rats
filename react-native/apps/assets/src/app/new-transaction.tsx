import { showToast } from '@rn/ui'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Text } from 'react-native'
import { ChoiceRow } from '../components/ChoiceRow'
import { useAssets } from '../data/AssetsProvider'
import { addTransaction } from '../lib/db'
import {
  AMOUNT_DIRECTIONS,
  CLASSIFICATION_LABEL,
  DIRECTION_LABEL,
  TRANSACTION_CLASSIFICATIONS,
  TX_DESCRIPTION_MAX,
  fixedDirection,
  formatQuantity,
  signedAmount,
  textError,
  type AmountDirection,
  type TransactionClassification,
} from '../lib/model'
import { Banner, Field, PrimaryButton, Screen, useChrome } from '../ui/chrome'

export default function NewTransactionScreen() {
  const { accountId } = useLocalSearchParams<{ accountId: string }>()
  const { styles } = useChrome()
  const router = useRouter()
  const { accounts, refresh } = useAssets()
  const account = accounts.find((item) => item.id === accountId)
  const [direction, setDirection] = useState<AmountDirection>('plus')
  const [amount, setAmount] = useState('')
  const [classification, setClassification] = useState<TransactionClassification>('inflow')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(account ? null : 'Account not found')
  const [saving, setSaving] = useState(false)

  const fixed = fixedDirection(classification)

  async function save() {
    if (!accountId || !account) {
      setError('Account not found')
      return
    }
    const signed = signedAmount(amount, fixed ?? direction)
    if (typeof signed !== 'string') {
      setError(signed.error)
      return
    }
    const descriptionInvalid = textError(description, 'A transaction description', TX_DESCRIPTION_MAX)
    if (descriptionInvalid) {
      setError(descriptionInvalid)
      return
    }
    setSaving(true)
    const message = await addTransaction({
      accountId,
      amount: signed,
      classification,
      description,
    })
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    router.back()
    showToast({ message: 'Transaction added' })
  }

  return (
    <Screen>
      <Banner text={error} />
      {account ? (
        <Text style={styles.muted}>
          {account.name} · {formatQuantity(account.quantity, account.unit)}
        </Text>
      ) : null}
      <Text style={styles.label}>Type</Text>
      <ChoiceRow
        labels={CLASSIFICATION_LABEL}
        onChange={setClassification}
        options={TRANSACTION_CLASSIFICATIONS}
        value={classification}
      />
      {fixed ? null : (
        <>
          <Text style={styles.label}>Direction</Text>
          <ChoiceRow
            labels={DIRECTION_LABEL}
            onChange={setDirection}
            options={AMOUNT_DIRECTIONS}
            value={direction}
          />
        </>
      )}
      <Field
        autoFocus
        keyboardType="decimal-pad"
        label={fixed === 'minus' ? 'Amount out' : fixed === 'plus' ? 'Amount in' : 'Amount'}
        onChangeText={setAmount}
        value={amount}
      />
      <Field label="Description" multiline onChangeText={setDescription} value={description} />
      <PrimaryButton disabled={saving || !account} label="Save" onPress={() => void save()} />
    </Screen>
  )
}
