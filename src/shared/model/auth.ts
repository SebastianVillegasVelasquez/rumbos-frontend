// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).

export type AuthRole = 'editor' | 'student'

// POST /auth/launch. The access token is kept in memory only.
export interface LaunchResult {
  accessToken: string
  tokenType: 'Bearer'
  expiresIn: number
  role: AuthRole
  courseId: number
  hostOrigin: string
}

// GET /auth/me. `features` is absent on a backend that predates it: no widgets.
export interface AuthMe {
  role: AuthRole
  courseId: number
  features?: { widgets?: boolean }
}
