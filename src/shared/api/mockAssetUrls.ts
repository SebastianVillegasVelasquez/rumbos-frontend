// Blob URLs for assets uploaded in mock mode. Kept apart from
// mockCourseMapApi.ts so domains/assets/infrastructure/assetUrls.ts can read it without pulling the whole
// mock into a production bundle.
export const assetObjectUrls = new Map<string, string>()

// The PNG stamp of the demo closing flow: a seeded image asset, served from the bundled files.
export const MOCK_SEED_STAMP_ID = '00000000-0000-4000-8000-0000000000d1'
assetObjectUrls.set(MOCK_SEED_STAMP_ID, `${import.meta.env?.BASE_URL}demo/stamp-a1.png`)

// There's no backend to serve "/assets/{id}" from in mock mode, so
// resolveImageUrl/resolveThumbUrl (domains/assets/infrastructure/assetUrls.ts) look the blob URL up here.
export const getMockAssetObjectUrl = (assetId: string): string | null =>
  assetObjectUrls.get(assetId) ?? null
