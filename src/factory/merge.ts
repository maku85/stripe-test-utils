export type DeepPartial<T> = T extends (infer U)[]
  ? DeepPartial<U>[]
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function deepMerge<T>(target: T, override: DeepPartial<T>): T {
  if (!isPlainObject(target) || !isPlainObject(override)) {
    return (override ?? target) as T;
  }

  const result: Record<string, unknown> = { ...target };

  for (const key of Object.keys(override)) {
    const overrideVal = (override as Record<string, unknown>)[key];
    const targetVal = (target as Record<string, unknown>)[key];

    if (isPlainObject(overrideVal) && isPlainObject(targetVal)) {
      result[key] = deepMerge(targetVal, overrideVal as DeepPartial<typeof targetVal>);
    } else {
      result[key] = overrideVal;
    }
  }

  return result as T;
}
