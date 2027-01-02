import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import {
  APPEARANCE_OPTIONS,
  chromeColors,
  type AccountRow,
  type AccountSwitch,
  type AppearanceValue,
  type ChromeScheme,
} from './chrome'
import { useHostedApp } from './HostedApp'
import { PRIVACY_URL, type ForgeApp } from './legal'

type Props = {
  scheme: ChromeScheme
  preference: AppearanceValue
  onPreference: (value: AppearanceValue) => void
  email?: string | null
  onSignOut: () => void
  app: ForgeApp
  onDeleteAccount: () => void
  rows?: AccountRow[]
  switches?: AccountSwitch[]
}

/** Profile settings block shared by every app. */
export function ProfileAccount({
  scheme,
  preference,
  onPreference,
  email,
  onSignOut,
  app,
  onDeleteAccount,
  rows: ownRows = [],
  switches = [],
}: Props) {
  const host = useHostedApp()
  const rows = host ? [{ key: 'all-apps', label: 'All apps', onPress: host.openAllApps }, ...ownRows] : ownRows
  // Inside Forge the policy to read is Forge's, whichever app's profile this is.
  const privacyUrl = PRIVACY_URL[host ? 'forge' : app]
  const colors = chromeColors(scheme)
  const styles = createStyles(colors, scheme)

  return (
    <View style={styles.block}>
      <Text style={styles.label}>Appearance</Text>
      <View style={styles.card}>
        {APPEARANCE_OPTIONS.map((option, index) => {
          const selected = preference === option.value
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              key={option.value}
              onPress={() => onPreference(option.value)}
              style={({ pressed }) => [
                styles.row,
                index === 0 && styles.rowFirst,
                selected && styles.rowSelected,
                pressed && (selected ? styles.rowSelectedPressed : styles.rowPressed),
              ]}
            >
              <Text style={[styles.rowTitle, selected && styles.rowTitleSelected]}>{option.label}</Text>
              {selected ? <Text style={styles.trail}>Selected</Text> : null}
            </Pressable>
          )
        })}
      </View>
      {switches.length > 0 ? (
        <View style={styles.card}>
          {switches.map((item, index) => (
            <View key={item.key} style={[styles.row, index === 0 && styles.rowFirst]}>
              <Text style={styles.rowTitle}>{item.label}</Text>
              <Switch
                accessibilityLabel={item.label}
                onValueChange={item.onValueChange}
                value={item.value}
              />
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.card}>
        {rows.map((row, index) => (
          <Pressable
            accessibilityRole="button"
            key={row.key}
            onPress={row.onPress}
            style={({ pressed }) => [
              styles.row,
              index === 0 && styles.rowFirst,
              pressed && styles.rowPressed,
            ]}
          >
            <Text style={styles.rowTitle}>{row.label}</Text>
            {row.trail ? <Text style={styles.trail}>{row.trail}</Text> : null}
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={onSignOut}
          style={({ pressed }) => [
            styles.row,
            rows.length === 0 && styles.rowFirst,
            pressed && styles.rowPressed,
          ]}
        >
          <Text style={styles.rowTitle}>Sign out</Text>
        </Pressable>
      </View>
      {email ? <Text style={styles.muted}>{email}</Text> : null}
      <View style={styles.card}>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(privacyUrl)}
          style={({ pressed }) => [styles.row, styles.rowFirst, pressed && styles.rowPressed]}
        >
          <Text style={styles.rowTitle}>Privacy policy</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onDeleteAccount}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        >
          <Text style={[styles.rowTitle, styles.rowTitleDanger]}>Delete account</Text>
        </Pressable>
      </View>
    </View>
  )
}

export function ProfileName({ scheme, children }: { scheme: ChromeScheme; children: string }) {
  const colors = chromeColors(scheme)
  return <Text style={[nameStyle.name, { color: colors.text }]}>{children}</Text>
}

const nameStyle = StyleSheet.create({
  name: { fontSize: 20, fontWeight: '600' },
})

function createStyles(colors: ReturnType<typeof chromeColors>, scheme: ChromeScheme) {
  return StyleSheet.create({
    block: { gap: 12 },
    label: { fontSize: 14, color: colors.textLabel },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      overflow: 'hidden',
    },
    row: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    rowFirst: { borderTopWidth: 0 },
    rowSelected: { backgroundColor: colors.rowSelected },
    rowPressed: { backgroundColor: colors.rowPressed },
    rowSelectedPressed: { backgroundColor: colors.rowSelectedPressed },
    rowTitle: { fontSize: 17, color: colors.text, fontWeight: '600' },
    rowTitleSelected: { color: colors.accentText },
    rowTitleDanger: { color: scheme === 'dark' ? '#f87171' : '#b42318' },
    trail: { color: colors.accent, fontSize: 17, fontWeight: '600' },
    muted: { fontSize: 15, color: colors.textMuted },
  })
}
