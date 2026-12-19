import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Text } from 'react-native'
import { ChoiceRow } from '../components/ChoiceRow'
import { useAssets } from '../data/AssetsProvider'
import { saveAccount } from '../lib/db'
import {
  ACCOUNT_KINDS,
  DESCRIPTION_MAX,
  KIND_LABEL,
  LOCATION_MAX,
  NAME_MAX,
  UNIT_MAX,
  optionalTextError,
  textError,
  type AccountKind,
} from '../lib/model'
import { Banner, Field, PrimaryButton, Screen, useChrome } from '../ui/chrome'

export default function EditAccountScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { styles } = useChrome()
  const router = useRouter()
  const { accounts, refresh } = useAssets()
  const account = accounts.find((item) => item.id === id)
  const [name, setName] = useState(account?.name ?? '')
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? 'bank')
  const [unit, setUnit] = useState(account?.unit ?? 'INR')
  const [description, setDescription] = useState(account?.description ?? '')
  const [location, setLocation] = useState(account?.location ?? '')
  const [error, setError] = useState<string | null>(account ? null : 'Account not found')
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!id || !account) {
      setError('Account not found')
      return
    }
    const nameInvalid = textError(name, 'An account name', NAME_MAX)
    if (nameInvalid) {
      setError(nameInvalid)
      return
    }
    const unitInvalid = textError(unit, 'A unit', UNIT_MAX)
    if (unitInvalid) {
      setError(unitInvalid)
      return
    }
    const descriptionInvalid = optionalTextError(description, 'A description', DESCRIPTION_MAX)
    if (descriptionInvalid) {
      setError(descriptionInvalid)
      return
    }
    const locationInvalid = optionalTextError(location, 'A location', LOCATION_MAX)
    if (locationInvalid) {
      setError(locationInvalid)
      return
    }
    setSaving(true)
    const message = await saveAccount({
      id,
      name,
      kind,
      unit,
      description,
      location,
    })
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    router.back()
  }

  return (
    <Screen>
      <Banner text={error} />
      {!account ? null : (
        <>
          <Field label="Name" onChangeText={setName} value={name} />
          <Text style={styles.label}>Kind</Text>
          <ChoiceRow labels={KIND_LABEL} onChange={setKind} options={ACCOUNT_KINDS} value={kind} />
          <Field autoCapitalize="characters" label="Unit" onChangeText={setUnit} value={unit} />
          <Field
            label="What it is doing / why it sits there (optional)"
            multiline
            onChangeText={setDescription}
            value={description}
          />
          <Field label="Where (optional)" onChangeText={setLocation} value={location} />
          <PrimaryButton disabled={saving} label="Save" onPress={() => void save()} />
        </>
      )}
    </Screen>
  )
}
