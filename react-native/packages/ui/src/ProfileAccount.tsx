import { Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import {
  APPEARANCE_OPTIONS,
  chromeColors,
  type AccountRow,
  type AccountSwitch,
  type AppearanceValue,
  type ChromeScheme,
} from './chrome'

type Props = {
  scheme: ChromeScheme
  preference: AppearanceValue
  onPreference: (value: AppearanceValue) => void
  email?: string | null
  onSignOut: () => void
  rows?: AccountRow[]
  switches?: AccountSwitch[]
}

/** Profile settings block shared by Echo, Threads, and Assets. */
export function ProfileAccount({
  scheme,
  preference,
  onPreference,
  email,
  onSignOut,
  rows = [],
  switches = [],
}: Props) {
  const colors = chromeColors(scheme)
  const styles = createStyles(colors)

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

function createStyles(colors: ReturnType<typeof chromeColors>) {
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
    trail: { color: colors.accent, fontSize: 17, fontWeight: '600' },
    muted: { fontSize: 15, color: colors.textMuted },
  })
}
