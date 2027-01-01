import { getSupabaseClient } from './supabase'

/** Written by scripts/build-privacy-pages.mjs. */
export const TERMS_URL = 'https://echo.sakhismritika.space/terms.html'

export const REPORT_REASONS = [
  'Spam or scam',
  'Harassment or bullying',
  'Hate speech',
  'Sexual content',
  'Violence or dangerous acts',
  'Something else',
] as const

export type ReportKind = 'post' | 'comment' | 'user'

export type Report = {
  id: string
  kind: ReportKind
  reason: string
  excerpt: string | null
  image_path: string | null
  reporter_name: string | null
  reported_name: string | null
  created_at: string
}

export type BlockedUser = { user_id: string; display_name: string | null; avatar_path: string | null }

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message)
}

export async function loadTermsAccepted(userId: string): Promise<boolean> {
  const { data, error } = await getSupabaseClient()
    .from('users')
    .select('ugc_terms_accepted_at')
    .eq('id', userId)
    .single()
  fail(error)
  return Boolean((data as { ugc_terms_accepted_at: string | null } | null)?.ugc_terms_accepted_at)
}

export async function acceptTerms(): Promise<void> {
  const { error } = await getSupabaseClient().rpc('accept_ugc_terms')
  fail(error)
}

export async function reportContent(kind: ReportKind, targetId: string, reason: string): Promise<void> {
  const { error } = await getSupabaseClient().rpc('report_content', {
    p_kind: kind,
    p_target: targetId,
    p_reason: reason,
  })
  fail(error)
}

export async function blockUser(userId: string): Promise<void> {
  const { error } = await getSupabaseClient().from('user_blocks').insert({ blocked_id: userId })
  // Already blocked is the wanted result.
  if (error && error.code !== '23505') fail(error)
}

export async function unblockUser(userId: string): Promise<void> {
  const { error } = await getSupabaseClient().from('user_blocks').delete().eq('blocked_id', userId)
  fail(error)
}

export async function loadBlockedUsers(): Promise<BlockedUser[]> {
  const { data, error } = await getSupabaseClient().rpc('list_blocked')
  fail(error)
  return (data ?? []) as BlockedUser[]
}

export async function loadReports(): Promise<Report[]> {
  const { data, error } = await getSupabaseClient().rpc('list_reports')
  fail(error)
  return (data ?? []) as Report[]
}

export async function resolveReport(report: Report, remove: boolean): Promise<void> {
  const client = getSupabaseClient()
  const { error } = await client.rpc('resolve_report', { p_report: report.id, p_remove: remove })
  fail(error)
  if (remove && report.image_path) {
    const removed = await client.storage.from('post-images').remove([report.image_path])
    fail(removed.error)
  }
}
