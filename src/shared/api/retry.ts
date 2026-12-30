import { ApiError } from './apiError.ts'

// A 4xx answer is a definitive "no" (not found, conflict, bad input), so only
// transient failures are retried.
export const retryTransient = (failureCount: number, error: Error) =>
  !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 2
