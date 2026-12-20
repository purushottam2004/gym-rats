import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Text } from 'react-native'
import { ChoiceRow } from '../components/ChoiceRow'
import { KindPicker } from '../components/KindPicker'
import { useAssets } from '../data/AssetsProvider'
import { createAccount } from '../lib/db'
import {
  ACCOUNT_STATUSES,
  DESCRIPTION_MAX,
  LOCATION_MAX,
  NAME_MAX,
  STATUS_LABEL,
  UNIT_MAX,
  optionalTextError,
  parseQuantity,
  textError,
  type AccountKind,
  type AccountStatus,
} from '../lib/model'
import { Banner, Field, PrimaryButton, Screen, useChrome } from '../ui/chrome'

export default function NewAccountScreen() {
  const { styles } = useChrome()
  const router = useRouter()
  const { kinds, refresh } = useAssets()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<AccountKind>('bank')
  const [unit, setUnit] = useState('INR')
  const [quantity, setQuantity] = useState('0')
  const [status, setStatus] = useState<AccountStatus>('idle')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function save() {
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
    const parsed = parseQuantity(quantity)
    if (typeof parsed !== 'string') {
      setError(parsed.error)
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
    const result = await createAccount({
      name,
      kind,
      unit,
      quantity: parsed,
      status,
      description,
      location,
    })
    setSaving(false)
    if ('error' in result) {
      setError(result.error)
      return
    }
    await refresh()
    router.replace(`/account/${result.id}`)
  }

  return (
    <Screen>
      <Banner text={error} />
      <Field label="Name" onChangeText={setName} value={name} />
      <Text style={styles.label}>Kind</Text>
      <KindPicker kinds={kinds} onChange={setKind} onCreated={refresh} value={kind} />
      <Field autoCapitalize="characters" label="Unit" onChangeText={setUnit} placeholder="INR" value={unit} />
      <Field
        keyboardType="decimal-pad"
        label="Quantity"
        onChangeText={setQuantity}
        value={quantity}
      />
      <Text style={styles.label}>Doing</Text>
      <ChoiceRow labels={STATUS_LABEL} onChange={setStatus} options={ACCOUNT_STATUSES} value={status} />
      <Field
        label="What it is doing / why it sits there (optional)"
        multiline
        onChangeText={setDescription}
        value={description}
      />
      <Field label="Where (optional)" onChangeText={setLocation} value={location} />
      <PrimaryButton disabled={saving} label="Save" onPress={() => void save()} />
    </Screen>
  )
}
