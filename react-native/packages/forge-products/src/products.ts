export type ForgeProductId = 'echo' | 'threads' | 'assets' | 'diary'

export type ForgeProduct = {
  id: ForgeProductId
  title: string
}

/** Catalog of the standalone apps Forge hosts in one binary. */
export const FORGE_PRODUCTS: readonly ForgeProduct[] = [
  { id: 'echo', title: 'Echo' },
  { id: 'threads', title: 'Threads' },
  { id: 'assets', title: 'Assets' },
  { id: 'diary', title: 'Diary' },
] as const

export function getForgeProduct(id: string): ForgeProduct | undefined {
  return FORGE_PRODUCTS.find((p) => p.id === id)
}

export function isForgeProductId(id: string): id is ForgeProductId {
  return FORGE_PRODUCTS.some((p) => p.id === id)
}