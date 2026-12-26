/**
 * Where the history and the consent live. In a browser that is localStorage.
 * The apps attach a file instead (src/native/device.ts), because phones may
 * clear an embedded page's localStorage when space runs low.
 */
let values: Record<string, string> | null = null;
let persist: (values: Record<string, string>) => unknown = () => {};

export function attachFileStore(
  initial: Record<string, string>,
  write: (values: Record<string, string>) => unknown,
): void {
  values = { ...initial };
  persist = write;
}

export const appStorage = {
  getItem(key: string): string | null {
    return values ? values[key] ?? null : localStorage.getItem(key);
  },
  setItem(key: string, value: string): void {
    if (!values) return localStorage.setItem(key, value);
    values = { ...values, [key]: value };
    persist(values);
  },
  removeItem(key: string): void {
    if (!values) return localStorage.removeItem(key);
    const { [key]: _removed, ...rest } = values;
    values = rest;
    persist(values);
  },
};
