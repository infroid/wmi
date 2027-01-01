/** A small JSON Schema subset: enough to describe every action to an AI and to check what it sends back. */

export type Schema =
  | { type: 'string'; description?: string; enum?: readonly string[]; pattern?: string; minLength?: number; maxLength?: number }
  | { type: 'number' | 'integer'; description?: string; minimum?: number; maximum?: number }
  | { type: 'boolean'; description?: string }
  | { type: 'array'; description?: string; items: Schema; minItems?: number; maxItems?: number }
  | ObjectSchema

export type ObjectSchema = {
  type: 'object'
  description?: string
  properties: Record<string, Schema>
  required?: readonly string[]
  additionalProperties?: boolean | Schema
}

/** The first problem with `value`, in words an AI can act on, or null when it fits. */
export function problem(value: unknown, schema: Schema, at = 'input'): string | null {
  switch (schema.type) {
    case 'string': {
      if (typeof value !== 'string') return `${at} must be text.`
      if (schema.enum && !schema.enum.includes(value)) return `${at} must be one of: ${schema.enum.join(', ')}.`
      if (schema.pattern && !new RegExp(schema.pattern).test(value)) return `${at} is not in the expected format (${schema.description ?? schema.pattern}).`
      if (schema.minLength !== undefined && value.length < schema.minLength) return `${at} is too short.`
      if (schema.maxLength !== undefined && value.length > schema.maxLength) return `${at} is longer than ${schema.maxLength} characters.`
      return null
    }
    case 'number':
    case 'integer': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return `${at} must be a number.`
      if (schema.type === 'integer' && !Number.isInteger(value)) return `${at} must be a whole number.`
      if (schema.minimum !== undefined && value < schema.minimum) return `${at} must be at least ${schema.minimum}.`
      if (schema.maximum !== undefined && value > schema.maximum) return `${at} must be at most ${schema.maximum}.`
      return null
    }
    case 'boolean':
      return typeof value === 'boolean' ? null : `${at} must be true or false.`
    case 'array': {
      if (!Array.isArray(value)) return `${at} must be a list.`
      if (schema.minItems !== undefined && value.length < schema.minItems) return `${at} needs at least ${schema.minItems} items.`
      if (schema.maxItems !== undefined && value.length > schema.maxItems) return `${at} takes at most ${schema.maxItems} items.`
      for (const [i, item] of value.entries()) {
        const bad = problem(item, schema.items, `${at}[${i}]`)
        if (bad) return bad
      }
      return null
    }
    case 'object': {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) return `${at} must be an object.`
      const record = value as Record<string, unknown>
      for (const key of schema.required ?? []) {
        if (record[key] === undefined) return `${at}.${key} is required.`
      }
      for (const [key, item] of Object.entries(record)) {
        const child = Object.hasOwn(schema.properties, key) ? schema.properties[key] : undefined
        if (!child) {
          if (typeof schema.additionalProperties === 'object') {
            const bad = problem(item, schema.additionalProperties, `${at}.${key}`)
            if (bad) return bad
            continue
          }
          if (schema.additionalProperties) continue
          return `${at}.${key} is not a field here. Fields: ${Object.keys(schema.properties).join(', ') || 'none'}.`
        }
        if (item === undefined) continue
        const bad = problem(item, child, `${at}.${key}`)
        if (bad) return bad
      }
      return null
    }
  }
}
