import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Text } from 'react-native'
import { KindPicker } from '../components/KindPicker'
import { UnitPicker } from '../components/UnitPicker'
import { useAssets } from '../data/AssetsProvider'
import { saveAccount } from '../lib/db'
import {
  DESCRIPTION_MAX,
  LOCATION_MAX,
  NAME_MAX,
  findUnitByName,
  optionalTextError,
  textError,
  type AccountKind,
} from '../lib/model'
import { Banner, Field, PrimaryButton, Screen, useChrome } from '../ui/chrome'

export default function EditAccountScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { styles } = useChrome()
  const router = useRouter()
  const { accounts, kinds, units, refresh } = useAssets()
  const account = accounts.find((item) => item.id === id)
  const [name, setName] = useState(account?.name ?? '')
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? 'bank')
  const [unitId, setUnitId] = useState('')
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
    const unit =
      units.find((item) => item.id === unitId) ??
      (account ? findUnitByName(units, account.unit) : undefined)
    if (!unit) {
      setError('Pick a unit')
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
      unit: unit.name,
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
          <KindPicker kinds={kinds} onChange={setKind} onCreated={refresh} value={kind} />
          <Text style={styles.label}>Unit</Text>
          <UnitPicker
            onChange={setUnitId}
            onCreated={refresh}
            units={units}
            value={unitId || (account ? findUnitByName(units, account.unit)?.id ?? '' : '')}
          />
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
