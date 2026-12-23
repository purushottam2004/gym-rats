import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { ChoiceRow } from '../../components/ChoiceRow'
import { useAssets } from '../../data/AssetsProvider'
import { confirmDelete } from '../../lib/confirm'
import { deleteAccount, loadTransactions, setAccountStatus } from '../../lib/db'
import {
  ACCOUNT_STATUSES,
  CLASSIFICATION_LABEL,
  formatShortDate,
  formatQuantity,
  formatSignedAmount,
  kindLabel,
  STATUS_LABEL,
  transactionsByMonth,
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
  // Spinner only the first time; coming back keeps the list still while it reloads.
  const [loadedId, setLoadedId] = useState<string | null>(null)
  const loadingTx = loadedId !== id

  const load = useCallback(async () => {
    if (!id) return
    await refresh()
    const result = await loadTransactions(id)
    if ('error' in result) setError(result.error)
    else {
      setError(null)
      setTransactions(result.transactions)
    }
    setLoadedId(id)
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

  // The header button calls the latest `remove`, which needs the loaded account.
  const removeRef = useRef(remove)
  useEffect(() => {
    removeRef.current = remove
  })

  useLayoutEffect(() => {
    navigation.setOptions({
      title: account?.name ?? 'Account',
      headerRight: account
        ? () => <DeleteButton color={colors.danger} onPress={() => void removeRef.current()} />
        : undefined,
    })
  }, [navigation, account, colors.danger])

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
      {transactionsByMonth(transactions).map((month) => (
        <View key={month.key} style={list.month}>
          <Text style={styles.label}>{month.label}</Text>
          {month.transactions.map((item) => (
            <Pressable
              accessibilityRole="button"
              key={item.id}
              onPress={() =>
                router.push({
                  pathname: '/edit-transaction',
                  params: { id: item.id, accountId: account.id },
                })
              }
              style={[styles.card, list.row]}
            >
              <View style={list.text}>
                <Text numberOfLines={2} style={{ color: colors.ink }}>
                  {item.description}
                </Text>
                <Text style={styles.muted}>
                  {formatShortDate(item.createdAt)} · {CLASSIFICATION_LABEL[item.classification]}
                </Text>
              </View>
              <Text
                style={[
                  list.amount,
                  { color: Number(item.amount) < 0 ? colors.danger : colors.gain },
                ]}
              >
                {formatSignedAmount(item.amount, account.unit)}
              </Text>
            </Pressable>
          ))}
        </View>
      ))}
      <PrimaryButton
        label="Add transaction"
        onPress={() => router.push({ pathname: '/new-transaction', params: { accountId: account.id } })}
      />
    </Screen>
  )
}

function DeleteButton({ color, onPress }: { color: string; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel="Delete account" accessibilityRole="button" hitSlop={8} onPress={onPress} style={list.header}>
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path
          d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  )
}

const list = {
  month: { gap: 8 },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12 },
  text: { flex: 1, gap: 2 },
  amount: { fontSize: 16, fontWeight: '600' as const, fontVariant: ['tabular-nums' as const] },
  header: { width: 32, height: 32, alignItems: 'center' as const, justifyContent: 'center' as const },
}
