/** True when Postgres/RPC rejected deleting a food that an intake or a composition still uses. */
export function isFoodInUseError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err)
  return /logged cannot be deleted|part of a composition|foreign key|restrict/i.test(message)
}
