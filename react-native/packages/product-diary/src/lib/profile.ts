import { getSupabaseClient } from '@rn/auth'

export function avatarUrl(path: string | null): string | null {
  if (!path) return null
  return getSupabaseClient().storage.from('avatars').getPublicUrl(path).data.publicUrl
}

export async function loadAccountProfile(
  userId: string,
): Promise<{ displayName: string | null; avatarPath: string | null } | { error: string }> {
  const { data, error } = await getSupabaseClient()
    .from('users')
    .select('display_name, avatar_path')
    .eq('id', userId)
    .maybeSingle()
  if (error) return { error: error.message }
  const row = data as { display_name: string | null; avatar_path: string | null } | null
  return {
    displayName: row?.display_name ?? null,
    avatarPath: row?.avatar_path ?? null,
  }
}
