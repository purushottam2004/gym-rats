import * as ImagePicker from 'expo-image-picker'

export type PickedImage = { file: Blob | ArrayBuffer; contentType: string }

/** Asks for one photo. Null if the person cancels. */
export async function pickImage(): Promise<PickedImage | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    base64: true,
    quality: 0.7,
  })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null
  if (asset.file) return { file: asset.file, contentType: asset.file.type || 'image/jpeg' }
  if (!asset.base64) throw new Error('Could not read that image')
  // The picker's base64 is always JPEG, whatever was picked.
  const text = atob(asset.base64)
  const bytes = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i)
  return { file: bytes.buffer, contentType: 'image/jpeg' }
}
