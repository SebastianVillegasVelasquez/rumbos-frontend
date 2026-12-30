import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { courseMapApi } from '../../../shared/api/index.ts'
import { retryTransient } from '../../../shared/api/retry.ts'
import type { AssetCreate, AssetListParams, AssetPatch } from '../../../shared/model/assets.ts'

export const assetKeys = {
  all: () => ['assets'] as const,
  list: (params: AssetListParams) => ['assets', 'list', params] as const,
}

export const useAssets = (params: AssetListParams, enabled = true) =>
  useQuery({
    queryKey: assetKeys.list(params),
    queryFn: () => courseMapApi.listAssets(params),
    placeholderData: keepPreviousData,
    enabled,
    retry: retryTransient,
  })

export const useCreateAsset = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: AssetCreate) => courseMapApi.createAsset(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assetKeys.all() })
    },
  })
}

export const usePatchAsset = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ assetId, input }: { assetId: string; input: AssetPatch }) =>
      courseMapApi.patchAsset(assetId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assetKeys.all() })
    },
  })
}

export const useSetAssetCover = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ assetId, file }: { assetId: string; file: File }) =>
      courseMapApi.setAssetCover(assetId, file),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assetKeys.all() })
    },
  })
}

export const useRemoveAssetCover = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (assetId: string) => courseMapApi.removeAssetCover(assetId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assetKeys.all() })
    },
  })
}

export const useDeleteAsset = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (assetId: string) => courseMapApi.deleteAsset(assetId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assetKeys.all() })
    },
  })
}
