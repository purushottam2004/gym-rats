import * as ImagePicker from 'expo-image-picker'
import { useFocusEffect, useRouter } from 'expo-router'
import { Pencil, UserRound } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'
import { ProfileAccount } from '@rn/ui'
import { useAuth } from '../auth/AuthProvider'
import { TERMS_URL } from '../lib/safety'
import { AppTextInput } from '../components/AppTextInput'
import { Avatar } from '../components/Avatar'
import { BusyOverlay, LoadingBlock } from '../components/BrandLoader'
import { Screen } from '../components/Screen'
import { TabChrome } from '../components/TabChrome'
import { useScreenStyles, useTheme } from '../theme/ThemeProvider'
import { loadCurrentUserIsAdmin, loadProfile, saveAvatarPath, saveDisplayName, uploadImage, type Profile } from '../lib/gym'

export default function ProfileScreen() {
  const screen = useScreenStyles()
  const { colors, preference, setPreference, resolved } = useTheme()
  const { session, signOut } = useAuth()
  const router = useRouter()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editingName, setEditingName] = useState(false)
  const [nameDraft, setNameDraft] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [admin, setAdmin] = useState(false)

  const load = useCallback(async () => {
    const userId = session?.user.id
    if (!userId) return
    try {
      const nextProfile = await loadProfile(userId)
      setProfile(nextProfile)
      setNameDraft(nextProfile.display_name ?? '')
      setError(null)
      setAdmin(await loadCurrentUserIsAdmin().catch(() => false))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load profile')
    } finally {
      setHydrated(true)
    }
  }, [session])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  async function pickPhoto() {
    const userId = session?.user.id
    if (!userId || photoBusy) return
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 })
    if (result.canceled || !result.assets[0]) return
    setPhotoBusy(true)
    setError(null)
    try {
      const path = await uploadImage('avatars', userId, result.assets[0].uri)
      await saveAvatarPath(userId, path)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save photo')
    } finally {
      setPhotoBusy(false)
    }
  }

  async function saveName() {
    const userId = session?.user.id
    if (!userId) return
    try {
      await saveDisplayName(userId, nameDraft)
      setEditingName(false)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save name')
    }
  }

  return (
    <Screen
      header={
        <TabChrome
          icon={UserRound}
          title="Profile"
          featuresTab="profile"
          featuresTitle="Profile features"
        />
      }
    >
      {error ? <Text style={screen.error}>{error}</Text> : null}
      {!hydrated ? (
        <LoadingBlock label="Loading profile" />
      ) : (
        <>
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Pressable
              accessibilityLabel="Update profile photo"
              accessibilityRole="button"
              disabled={photoBusy}
              onPress={() => void pickPhoto()}
              style={photoBusy ? screen.buttonDisabled : undefined}
            >
              <Avatar name={profile?.display_name} path={profile?.avatar_path} size={84} />
            </Pressable>
            {editingName ? (
              <View style={screen.nameEditRow}>
                <AppTextInput
                  autoFocus
                  onChangeText={setNameDraft}
                  onSubmitEditing={() => void saveName()}
                  style={screen.nameEditInput}
                  value={nameDraft}
                />
                <Pressable onPress={() => void saveName()}>
                  <Text style={screen.addText}>Save</Text>
                </Pressable>
              </View>
            ) : (
              <View style={screen.nameEditRow}>
                <Text style={screen.sectionTitle}>{profile?.display_name ?? 'Add a name'}</Text>
                <Pressable
                  accessibilityLabel="Edit name"
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => {
                    setNameDraft(profile?.display_name ?? '')
                    setEditingName(true)
                  }}
                >
                  <Pencil color={colors.accent} size={18} strokeWidth={2.25} />
                </Pressable>
              </View>
            )}
          </View>

          <ProfileAccount
            app="echo"
            onDeleteAccount={() => router.push('/delete-account')}
            email={session?.user.email}
            onPreference={setPreference}
            onSignOut={() => void signOut()}
            preference={preference}
            rows={[
              {
                key: 'nutrient-goals',
                label: 'Nutrient goals',
                trail: 'Edit',
                onPress: () => router.push('/nutrient-goals'),
              },
              {
                key: 'blocked',
                label: 'Blocked users',
                onPress: () => router.push('/blocked-users'),
              },
              {
                key: 'terms',
                label: 'Terms of use',
                onPress: () => void Linking.openURL(TERMS_URL),
              },
              ...(admin
                ? [{ key: 'reports', label: 'Reports', onPress: () => router.push('/reports') }]
                : []),
            ]}
            scheme={resolved}
          />
        </>
      )}
      <BusyOverlay visible={photoBusy} label="Updating photo…" />
    </Screen>
  )
}
