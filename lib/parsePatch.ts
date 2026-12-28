import type { z } from 'zod'

/**
 * Parse a PATCH body, keeping ONLY the fields the caller actually sent.
 *
 * `.partial()` makes every key optional but does not stop a field from
 * producing a value when the key is absent: `.default()` still fires, and
 * `nullableId`'s transform still resolves undefined to null. So a plain
 * `PATCH { active: true }` parses into a full object carrying
 * `type: 'income'`, `category: ''`, `clientId: null`… and the routes' merge
 * (`{ ...stored, ...patch }`) writes all of it over real data — flipping an
 * expense to income and unlinking it from its project and client.
 *
 * Filtering against the raw input keys fixes that at the one place it can't be
 * got wrong, and stays correct no matter what validators the shapes grow later.
 */
export function parsePatch<T>(
  schema: { safeParse: (v: unknown) => z.ZodSafeParseResult<T> },
  raw: unknown,
): { success: true; data: Partial<T> } | { success: false; error: z.ZodError } {
  const parsed = schema.safeParse(raw)
  if (!parsed.success) return { success: false, error: parsed.error }
  const sent = raw && typeof raw === 'object' ? new Set(Object.keys(raw)) : new Set<string>()
  const data = Object.fromEntries(
    Object.entries(parsed.data as Record<string, unknown>).filter(([k]) => sent.has(k)),
  ) as Partial<T>
  return { success: true, data }
}
