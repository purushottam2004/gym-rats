import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { AccountRow } from '../../components/AccountRow'
import { HeaderAddButton, HeaderTransferButton } from '../../components/HeaderAddButton'
import { ProfileAvatarButton } from '../../components/ProfileAvatarButton'
import { useAssets } from '../../data/AssetsProvider'
import {
  accountsByStatus,
  accountsEmptyMessage,
  formatInrTotal,
  STATUS_LABEL,
  totalInInr,
} from '../../lib/model'
import { useChrome } from '../../ui/chrome'

export default function HomeScreen() {
  const { styles } = useChrome()
  const router = useRouter()
  const { ready, error, accounts, units, rates, refresh } = useAssets()
  const [refreshing, setRefreshing] = useState(false)

  useFocusEffect(
    useCallback(() => {
      void refresh()
    }, [refresh]),
  )

  const groups = accountsByStatus(accounts)
  const empty = accountsEmptyMessage(accounts.length)
  const inr = totalInInr(accounts, units, rates)

  async function pull() {
    setRefreshing(true)
    await refresh()
    setRefreshing(false)
  }

  return (
    <SafeAreaView edges={['top']} style={styles.page}>
      <View style={styles.header}>
        <View style={header.row}>
          <Text style={styles.title}>Accounts</Text>
          <View style={header.trailing}>
            <HeaderTransferButton
              disabled={accounts.length < 2}
              label="Transfer"
              onPress={() => router.push('/transfer')}
            />
            <HeaderAddButton label="Add account" onPress={() => router.push('/new-account')} />
            <ProfileAvatarButton />
          </View>
        </View>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl onRefresh={() => void pull()} refreshing={refreshing} />}
      >
        {!ready ? <Text style={styles.muted}>Loading</Text> : null}
        {ready && error ? <Text style={styles.error}>{error}</Text> : null}
        {ready && !error && empty ? <Text style={styles.muted}>{empty}</Text> : null}
        {ready && !error && accounts.length > 0 ? (
          <View style={header.section}>
            <Text style={styles.label}>Total</Text>
            <Text style={styles.title}>{formatInrTotal(inr.total)}</Text>
            {inr.missingUnits.length > 0 ? (
              <Text style={styles.muted}>
                No rate to INR for {inr.missingUnits.join(', ')}. Those accounts are not in the total.
              </Text>
            ) : null}
          </View>
        ) : null}
        {groups.map((group) => {
          const subtotal = totalInInr(group.accounts, units, rates)
          // Nothing to add up when no account in the group has a way to rupees.
          const known = subtotal.total !== 0 || subtotal.missingUnits.length === 0
          return (
            <View key={group.status} style={header.section}>
              <View style={header.row}>
                <Text style={styles.label}>{STATUS_LABEL[group.status]}</Text>
                {known ? <Text style={styles.label}>{formatInrTotal(subtotal.total)}</Text> : null}
              </View>
              {group.accounts.map((account) => (
                <AccountRow
                  account={account}
                  key={account.id}
                  onPress={() => router.push(`/account/${account.id}`)}
                />
              ))}
            </View>
          )
        })}
      </ScrollView>
    </SafeAreaView>
  )
}

const header = {
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  trailing: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4 },
  section: { gap: 8 },
}
