// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).

export interface Warning {
  code: string
  message: string
}

// Business errors use `detail = { code, message, ...extras }`.
export interface ApiErrorDetail {
  code: string
  message: string
  [extra: string]: unknown
}
