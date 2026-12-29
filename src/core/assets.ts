export interface AssetEntry { id: string; path: string; kind: string }
export interface AssetManifest { version: number; assets: AssetEntry[] }

export function validateManifest(m: unknown): AssetManifest {
  if (!m || typeof m !== 'object') throw new Error('Asset manifest is not an object');
  const manifest = m as Partial<AssetManifest>;
  if (!Array.isArray(manifest.assets)) throw new Error('Asset manifest has no assets array');
  for (const a of manifest.assets) {
    if (!a || typeof a.id !== 'string' || typeof a.path !== 'string') {
      throw new Error(`Invalid asset entry: ${JSON.stringify(a)}`);
    }
  }
  return manifest as AssetManifest;
}

export async function loadAssets(base: string, onProgress: (done: number, total: number) => void): Promise<AssetManifest> {
  const url = `${base}assets/manifest.json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Asset manifest failed: ${res.status} (${url})`);
  const manifest = validateManifest(await res.json());
  onProgress(manifest.assets.length, manifest.assets.length);
  return manifest;
}
