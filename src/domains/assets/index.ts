export {
  useAssets,
  useCreateAsset,
  useRemoveAssetCover,
  useSetAssetCover,
} from './application/assetQueries.ts'
export {
  ALLOWED_IMAGE_MIME,
  aspectRatiosDiffer,
  ASSET_LIMITS,
  checkDimensions,
  checkDocumentBasics,
  CREDIT_MAX_LENGTH,
  DOCUMENT_MAX_BYTES,
  DOCUMENT_MIME,
  TITLE_MAX_LENGTH,
} from './domain/assetLimits.ts'
export {
  isAssetPath,
  resolveCoverUrl,
  resolveImageUrl,
  resolveThumbUrl,
} from './infrastructure/assetUrls.ts'
