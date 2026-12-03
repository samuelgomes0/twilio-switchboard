export const STORAGE_ERROR_EVENT = "switchboard:storage-error"

function reportStorageError(): void {
  if (
    typeof window !== "undefined" &&
    typeof window.dispatchEvent === "function" &&
    typeof CustomEvent !== "undefined"
  ) {
    window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT))
  }
}

function readStorageValueOrError(key: string): string | null | undefined {
  if (typeof window === "undefined") return null
  try {
    return localStorage.getItem(key)
  } catch {
    reportStorageError()
    return undefined
  }
}

export function readStorageValue(key: string): string | null {
  return readStorageValueOrError(key) ?? null
}

export function readStorageJsonResult<T>(
  key: string,
  isValid: (value: unknown) => value is T
): { status: "found"; value: T } | { status: "missing" | "error" } {
  const raw = readStorageValueOrError(key)
  if (raw === undefined) return { status: "error" }
  if (raw === null) return { status: "missing" }
  try {
    const value: unknown = JSON.parse(raw)
    if (isValid(value)) return { status: "found", value }
  } catch {}
  reportStorageError()
  return { status: "error" }
}

export function readStorageJson<T>(
  key: string,
  isValid: (value: unknown) => value is T,
  fallback: T
): T {
  const result = readStorageJsonResult(key, isValid)
  return result.status === "found" ? result.value : fallback
}

export function writeStorageValue(key: string, value: string): boolean {
  if (typeof window === "undefined") return false
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    reportStorageError()
    return false
  }
}

export function writeStorageJson(key: string, value: unknown): boolean {
  try {
    return writeStorageValue(key, JSON.stringify(value))
  } catch {
    reportStorageError()
    return false
  }
}

export function removeStorageValue(key: string): boolean {
  if (typeof window === "undefined") return false
  try {
    localStorage.removeItem(key)
    return true
  } catch {
    reportStorageError()
    return false
  }
}
