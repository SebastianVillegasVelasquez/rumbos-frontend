import { guardMoodleBackendCall } from './moodleGuard.ts'
import { ApiError, apiRequest, apiUpload, hasAuthHooks } from './client.ts'
import type { Warning } from '../model/api.ts'
import type {
  Asset,
  AssetCreate,
  AssetCreateResult,
  AssetListParams,
  AssetListResult,
  AssetPatch,
} from '../model/assets.ts'
import type { AuthMe, LaunchResult } from '../model/auth.ts'
import type {
  Bubble,
  BubbleCreate,
  BubbleUpdate,
  ReorderBubblesInput,
  ReorderBubblesResult,
} from '../model/bubbles.ts'
import type {
  AppearanceUpdate,
  CourseMapCreate,
  CourseMapDetail,
  CourseMapListParams,
  CourseMapListResult,
  CourseMapPatch,
  CourseMapSummary,
  DraftReplaceResult,
  ReorderCourseMapsInput,
  ReorderCourseMapsResult,
} from '../model/maps.ts'
import type { Activity, ResolvedCourseMap } from '../model/moodle.ts'
import type {
  PublicationListResult,
  PublicationState,
  PublicationSummary,
  PublishInput,
} from '../model/publications.ts'
import type {
  PublishedMapListParams,
  PublishedMapListResult,
  PublishedMapRead,
} from '../model/published.ts'
import type { Skin, SkinCreate, SkinListResult, SkinPatch } from '../model/skins.ts'
import type { Scene3dListResult, View3d } from '../model/view3d.ts'
import type {
  ExportRequest,
  ImportApplyInput,
  ImportApplyResult,
  ImportStaged,
} from '../model/transfer.ts'

// The single seam between components and transport. Components use the query
// hooks in queries.ts, which call this; nothing else talks to the network.
export interface CourseMapApi {
  // Embed mode: exchanges the host's launch assertion for a bearer token. The
  // only call made without one.
  launch(assertion: string): Promise<LaunchResult>
  // Who the token is and which optional backend features it may use.
  getMe(): Promise<AuthMe>
  listCourseMaps(params: CourseMapListParams): Promise<CourseMapListResult>
  createCourseMap(input: CourseMapCreate): Promise<CourseMapSummary>
  getCourseMap(courseMapId: string): Promise<CourseMapDetail>
  // `ifMatch` is the map revision / bubble version the caller last saw; the
  // guarded endpoints answer 428 without it and 412 when it is stale.
  patchCourseMap(
    courseMapId: string,
    input: CourseMapPatch,
    ifMatch: number
  ): Promise<CourseMapDetail>
  deleteCourseMap(courseMapId: string): Promise<void>
  reorderCourseMaps(input: ReorderCourseMapsInput): Promise<ReorderCourseMapsResult>
  updateAppearance(
    courseMapId: string,
    input: AppearanceUpdate,
    ifMatch: number
  ): Promise<CourseMapDetail>
  // null disables the 3D view. Guarded like the appearance write.
  updateView3d(courseMapId: string, input: View3d | null, ifMatch: number): Promise<CourseMapDetail>
  listView3dScenes(): Promise<Scene3dListResult>
  getResolvedCourseMap(courseMapId: string, includeHidden: boolean): Promise<ResolvedCourseMap>
  getActivities(
    courseMapId: string,
    includeHidden: boolean,
    onlySection: boolean
  ): Promise<Activity[]>
  createBubble(courseMapId: string, input: BubbleCreate): Promise<Bubble>
  // A status-only update is live demo data: no If-Match, no version bump.
  updateBubble(
    courseMapId: string,
    bubbleId: string,
    input: BubbleUpdate,
    ifMatch?: number
  ): Promise<Bubble>
  deleteBubble(courseMapId: string, bubbleId: string, ifMatch: number): Promise<void>
  reorderBubbles(courseMapId: string, input: ReorderBubblesInput): Promise<ReorderBubblesResult>
  listSkins(): Promise<SkinListResult>
  createSkin(input: SkinCreate): Promise<Skin>
  patchSkin(skinId: string, input: SkinPatch): Promise<Skin>
  deleteSkin(skinId: string): Promise<void>

  listAssets(params: AssetListParams): Promise<AssetListResult>
  createAsset(input: AssetCreate): Promise<AssetCreateResult>
  patchAsset(assetId: string, input: AssetPatch): Promise<Asset>
  // Audio only: replace (PUT) or remove (DELETE) the track's cover.
  setAssetCover(assetId: string, file: File): Promise<Asset>
  removeAssetCover(assetId: string): Promise<void>
  deleteAsset(assetId: string): Promise<void>

  getPublicationState(courseMapId: string): Promise<PublicationState>
  publish(courseMapId: string, input: PublishInput): Promise<PublicationSummary>
  listPublications(courseMapId: string, limit?: number): Promise<PublicationListResult>
  discardChanges(courseMapId: string, ifMatch: number): Promise<DraftReplaceResult>
  restorePublication(
    courseMapId: string,
    publicationNumber: number,
    ifMatch: number
  ): Promise<DraftReplaceResult>

  listPublishedCourseMaps(params: PublishedMapListParams): Promise<PublishedMapListResult>
  getPublishedCourseMap(courseMapId: string): Promise<PublishedMapRead>
  getPublishedResolvedCourseMap(
    courseMapId: string,
    includeHidden: boolean
  ): Promise<ResolvedCourseMap>

  // Export and import of levels as a `.rumbos` archive. The backend builds,
  // validates and stages the archive; the app never opens it.
  exportMaps(input: ExportRequest): Promise<Blob>
  stageImport(file: File, onProgress?: (fraction: number) => void): Promise<ImportStaged>
  getImport(importId: string): Promise<ImportStaged>
  applyImport(importId: string, input: ImportApplyInput): Promise<ImportApplyResult>
  discardImport(importId: string): Promise<void>
}

const base = (courseMapId: string) => `/course-maps/${encodeURIComponent(courseMapId)}`

const buildQuery = (params: Record<string, string | number | boolean | undefined>) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

// Embedded, Moodle data comes from the host (see moodleGuard.ts). The error is an
// ApiError so callers and the policy see the 501 the backend would have sent.
export const moodleFromBackend = <T>(request: () => Promise<T>): Promise<T> =>
  guardMoodleBackendCall(hasAuthHooks(), request, (error) => {
    if (import.meta.env.DEV) {
      console.error('[rumbos] a Moodle-backed endpoint was called in embed mode (a bug)')
    }
    return new ApiError(error.status, error.body)
  })

export const realCourseMapApi: CourseMapApi = {
  launch: (assertion) =>
    apiRequest('/auth/launch', { method: 'POST', body: { assertion }, auth: false }),

  getMe: () => apiRequest('/auth/me'),

  listCourseMaps: (params) =>
    apiRequest(
      `/course-maps${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    ),

  createCourseMap: (input) => apiRequest('/course-maps', { method: 'POST', body: input }),

  getCourseMap: (courseMapId) => apiRequest(base(courseMapId)),

  patchCourseMap: (courseMapId, input, ifMatch) =>
    apiRequest(base(courseMapId), { method: 'PATCH', body: input, ifMatch }),

  deleteCourseMap: (courseMapId) => apiRequest(base(courseMapId), { method: 'DELETE' }),

  reorderCourseMaps: (input) => apiRequest('/course-maps/order', { method: 'PUT', body: input }),

  updateAppearance: (courseMapId, input, ifMatch) =>
    apiRequest(`${base(courseMapId)}/appearance`, { method: 'PUT', body: input, ifMatch }),

  updateView3d: (courseMapId, input, ifMatch) =>
    apiRequest(`${base(courseMapId)}/view3d`, { method: 'PUT', body: input, ifMatch }),

  listView3dScenes: () => apiRequest('/view3d/scenes'),

  getResolvedCourseMap: (courseMapId, includeHidden) =>
    moodleFromBackend(() =>
      apiRequest(`${base(courseMapId)}/resolved${buildQuery({ includeHidden })}`)
    ),

  getActivities: (courseMapId, includeHidden, onlySection) =>
    moodleFromBackend(() =>
      apiRequest(`${base(courseMapId)}/activities${buildQuery({ includeHidden, onlySection })}`)
    ),

  createBubble: (courseMapId, input) =>
    apiRequest(`${base(courseMapId)}/bubbles`, { method: 'POST', body: input }),

  updateBubble: (courseMapId, bubbleId, input, ifMatch) =>
    apiRequest(`${base(courseMapId)}/bubbles/${encodeURIComponent(bubbleId)}`, {
      method: 'PATCH',
      body: input,
      ifMatch,
    }),

  deleteBubble: (courseMapId, bubbleId, ifMatch) =>
    apiRequest(`${base(courseMapId)}/bubbles/${encodeURIComponent(bubbleId)}`, {
      method: 'DELETE',
      ifMatch,
    }),

  reorderBubbles: (courseMapId, input) =>
    apiRequest(`${base(courseMapId)}/bubbles/order`, { method: 'PUT', body: input }),

  listSkins: () => apiRequest('/skins'),

  createSkin: (input) => apiRequest('/skins', { method: 'POST', body: input }),

  patchSkin: (skinId, input) =>
    apiRequest(`/skins/${encodeURIComponent(skinId)}`, { method: 'PATCH', body: input }),

  deleteSkin: (skinId) => apiRequest(`/skins/${encodeURIComponent(skinId)}`, { method: 'DELETE' }),

  listAssets: (params) =>
    apiRequest(
      `/assets${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    ),

  createAsset: async ({
    file,
    kind,
    title,
    credit,
    license,
    rightsDeclared,
    cover,
    onProgress,
  }) => {
    const form = new FormData()
    form.set('file', file)
    form.set('kind', kind)
    if (title) form.set('title', title)
    if (credit) form.set('credit', credit)
    if (license) form.set('license', license)
    if (rightsDeclared) form.set('rightsDeclared', 'true')
    if (cover) form.set('cover', cover)
    const { data, status } = await apiUpload<Asset & { warnings?: Warning[] }>(
      '/assets',
      form,
      onProgress
    )
    const { warnings, ...asset } = data
    return { asset, created: status !== 200, ...(Array.isArray(warnings) ? { warnings } : {}) }
  },

  setAssetCover: async (assetId, file) => {
    const form = new FormData()
    form.set('file', file)
    const { data } = await apiUpload<Asset>(
      `/assets/${encodeURIComponent(assetId)}/cover`,
      form,
      undefined,
      'PUT'
    )
    return data
  },

  removeAssetCover: (assetId) =>
    apiRequest(`/assets/${encodeURIComponent(assetId)}/cover`, { method: 'DELETE' }),

  patchAsset: (assetId, input) =>
    apiRequest(`/assets/${encodeURIComponent(assetId)}`, { method: 'PATCH', body: input }),

  deleteAsset: (assetId) =>
    apiRequest(`/assets/${encodeURIComponent(assetId)}`, { method: 'DELETE' }),

  getPublicationState: (courseMapId) => apiRequest(`${base(courseMapId)}/publication-state`),

  publish: (courseMapId, input) =>
    apiRequest(`${base(courseMapId)}/publish`, { method: 'POST', body: input }),

  listPublications: (courseMapId, limit) =>
    apiRequest(`${base(courseMapId)}/publications${buildQuery({ limit })}`),

  discardChanges: (courseMapId, ifMatch) =>
    apiRequest(`${base(courseMapId)}/discard-changes`, { method: 'POST', ifMatch }),

  restorePublication: (courseMapId, publicationNumber, ifMatch) =>
    apiRequest(`${base(courseMapId)}/publications/${publicationNumber}/restore`, {
      method: 'POST',
      ifMatch,
    }),

  listPublishedCourseMaps: (params) =>
    apiRequest(
      `/published/course-maps${buildQuery(params as Record<string, string | number | boolean | undefined>)}`
    ),

  getPublishedCourseMap: (courseMapId) =>
    apiRequest(`/published/course-maps/${encodeURIComponent(courseMapId)}`),

  getPublishedResolvedCourseMap: (courseMapId, includeHidden) =>
    moodleFromBackend(() =>
      apiRequest(
        `/published/course-maps/${encodeURIComponent(courseMapId)}/resolved${buildQuery({ includeHidden })}`
      )
    ),

  exportMaps: (input) =>
    apiRequest('/course-maps/export', { method: 'POST', body: input, blob: true }),

  stageImport: async (file, onProgress) => {
    const form = new FormData()
    form.set('file', file)
    const { data } = await apiUpload<ImportStaged>('/course-maps/imports', form, onProgress)
    return data
  },

  getImport: (importId) => apiRequest(`/course-maps/imports/${encodeURIComponent(importId)}`),

  applyImport: (importId, input) =>
    apiRequest(`/course-maps/imports/${encodeURIComponent(importId)}/apply`, {
      method: 'POST',
      body: input,
    }),

  discardImport: (importId) =>
    apiRequest(`/course-maps/imports/${encodeURIComponent(importId)}`, { method: 'DELETE' }),
}
