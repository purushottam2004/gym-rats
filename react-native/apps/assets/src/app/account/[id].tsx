import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useCallback, useLayoutEffect, useState } from 'react'
import { Pressable, Text } from 'react-native'
import { ChoiceRow } from '../../components/ChoiceRow'
import { useAssets } from '../../data/AssetsProvider'
import { confirmDelete } from '../../lib/confirm'
import { deleteAccount, loadTransactions, setAccountStatus } from '../../lib/db'
import {
  ACCOUNT_STATUSES,
  CLASSIFICATION_LABEL,
  formatLocalDateTime,
  formatQuantity,
  formatSignedAmount,
  kindLabel,
  STATUS_LABEL,
  type AccountStatus,
  type AccountTransaction,
} from '../../lib/model'
import { Banner, Loading, PrimaryButton, Screen, SecondaryButton, useChrome } from '../../ui/chrome'

export default function AccountScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { colors, styles } = useChrome()
  const router = useRouter()
  const navigation = useNavigation()
  const { ready, accounts, kinds, refresh } = useAssets()
  const account = accounts.find((item) => item.id === id)
  const [transactions, setTransactions] = useState<AccountTransaction[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loadingTx, setLoadingTx] = useState(true)

  useLayoutEffect(() => {
    navigation.setOptions({ title: account?.name ?? 'Account' })
  }, [navigation, account?.name])

  const load = useCallback(async () => {
    if (!id) return
    setLoadingTx(true)
    await refresh()
    const result = await loadTransactions(id)
    if ('error' in result) setError(result.error)
    else {
      setError(null)
      setTransactions(result.transactions)
    }
    setLoadingTx(false)
  }, [id, refresh])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  async function changeStatus(status: AccountStatus) {
    if (!id || account?.status === status) return
    setError(await setAccountStatus(id, status))
    await load()
  }

  async function remove() {
    if (!id || !account) return
    const ok = await confirmDelete('Delete account', `Delete ${account.name} and its transactions?`)
    if (!ok) return
    const message = await deleteAccount(id)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    router.back()
  }

  if (!ready) {
    return (
      <Screen>
        <Loading />
      </Screen>
    )
  }

  if (!account) {
    return (
      <Screen>
        <Banner text={error ?? 'Account not found'} />
      </Screen>
    )
  }

  const where = account.location.trim()
  const note = account.description.trim()

  return (
    <Screen>
      <Banner text={error} />
      <Text style={styles.title}>{formatQuantity(account.quantity, account.unit)}</Text>
      <Text style={styles.muted}>{kindLabel(account.kind, kinds)}</Text>
      <Text style={styles.label}>Doing</Text>
      <ChoiceRow
        labels={STATUS_LABEL}
        onChange={(status) => void changeStatus(status)}
        options={ACCOUNT_STATUSES}
        value={account.status}
      />
      {note ? <Text style={styles.muted}>{note}</Text> : null}
      {where ? <Text style={styles.muted}>Where: {where}</Text> : null}
      <SecondaryButton
        label="Edit details"
        onPress={() => router.push({ pathname: '/edit-account', params: { id: account.id } })}
      />
      <Text style={styles.label}>Transactions</Text>
      {loadingTx ? <Loading /> : null}
      {!loadingTx && transactions.length === 0 ? (
        <Text style={styles.muted}>No transactions yet. Quantity is the opening number.</Text>
      ) : null}
      {transactions.map((item) => (
        <Pressable
          accessibilityRole="button"
          key={item.id}
          onPress={() =>
            router.push({
              pathname: '/edit-transaction',
              params: { id: item.id, accountId: account.id },
            })
          }
          style={styles.card}
        >
          <Text style={{ color: colors.ink, fontWeight: '600' }}>
            {formatSignedAmount(item.amount, account.unit)} · {CLASSIFICATION_LABEL[item.classification]}
          </Text>
          <Text style={{ color: colors.ink }}>{item.description}</Text>
          <Text style={styles.muted}>{formatLocalDateTime(item.createdAt)}</Text>
        </Pressable>
      ))}
      <PrimaryButton
        label="Add transaction"
        onPress={() => router.push({ pathname: '/new-transaction', params: { accountId: account.id } })}
      />
      <SecondaryButton danger label="Delete account" onPress={() => void remove()} />
    </Screen>
  )
}
