import { ContractError, Issues, isRecord, kindOf } from '../../../shared/api/contract.ts'

// GET this, or PUT {this}/{step_key} to keep one more; both answer the whole list.
export const SUITCASE_PATH = '/trainer/closing/suitcase'

export const parseSuitcase = (value: unknown, endpoint = `GET ${SUITCASE_PATH}`): string[] => {
  if (!isRecord(value))
    throw new ContractError(endpoint, [`body: expected an object, got ${kindOf(value)}`])
  const issues = new Issues()
  const keys: string[] = []
  issues.array('items', value.items, (path, item) => {
    if (!isRecord(item)) return issues.add(path, 'an object', item)
    issues.string(`${path}.step_key`, item.step_key)
    issues.string(`${path}.kept_at`, item.kept_at)
    if (typeof item.step_key === 'string') keys.push(item.step_key)
  })
  issues.settle(endpoint)
  return keys
}
