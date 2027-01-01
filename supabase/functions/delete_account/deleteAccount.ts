export type AccountStore = {
  checkPassword(): Promise<boolean>;
  files(): Promise<{ bucket_id: string; name: string }[]>;
  removeFiles(bucket: string, names: string[]): Promise<void>;
  deleteData(): Promise<void>;
};

/**
 * Files go before rows: if a step fails, the account is still there and trying
 * again finishes the job. The other way round would strand files nobody can reach.
 */
export async function deleteAccount(store: AccountStore): Promise<boolean> {
  if (!(await store.checkPassword())) return false;

  const byBucket = new Map<string, string[]>();
  for (const file of await store.files()) {
    byBucket.set(file.bucket_id, [...(byBucket.get(file.bucket_id) ?? []), file.name]);
  }
  for (const [bucket, names] of byBucket) {
    for (let at = 0; at < names.length; at += 100) {
      await store.removeFiles(bucket, names.slice(at, at + 100));
    }
  }

  await store.deleteData();
  return true;
}
