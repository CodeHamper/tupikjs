/**
 * Declarative shape for the compiled JSON serializer.
 *
 * Standard Schema v1 exposes validation only, not structure, so the serializer
 * takes an explicit shape. The compiler specializes property access and key
 * quoting once, avoiding the generic enumeration performed by JSON.stringify.
 */
export type JsonShape =
  | { readonly type: 'string' }
  | { readonly type: 'number' }
  | { readonly type: 'boolean' }
  | { readonly type: 'null' }
  | { readonly type: 'unknown' }
  | { readonly type: 'array'; readonly items: JsonShape }
  | { readonly type: 'object'; readonly properties: Readonly<Record<string, JsonShape>> };

type Encoder = (value: unknown) => string | undefined;

/**
 * Compiles a shape into a serializer. Values that JSON.stringify would omit
 * (undefined, functions, symbols) are omitted from objects and rendered as
 * null inside arrays, matching JSON.stringify semantics. Only own enumerable
 * properties are read. A value that does not match its shape, or that has a
 * `toJSON` method, is handed to JSON.stringify, so no data is dropped silently.
 */
export function compileSerializer(shape: JsonShape): (value: unknown) => string {
  const encode = compileShape(shape);
  return (value) => encode(value) ?? 'null';
}

function compileShape(shape: JsonShape): Encoder {
  switch (shape.type) {
    case 'string':
      return (value) => (typeof value === 'string' ? JSON.stringify(value) : encodeUnknown(value));

    case 'number':
      return (value) => {
        if (typeof value !== 'number') return encodeUnknown(value);
        return Number.isFinite(value) ? String(value) : 'null';
      };

    case 'boolean':
      return (value) =>
        typeof value === 'boolean' ? (value ? 'true' : 'false') : encodeUnknown(value);

    case 'null':
      return (value) => (value === null ? 'null' : encodeUnknown(value));

    case 'unknown':
      return encodeUnknown;

    case 'array': {
      const encodeItem = compileShape(shape.items);
      return (value) => {
        if (!Array.isArray(value) || hasToJSON(value)) return encodeUnknown(value);
        let output = '[';
        for (let index = 0; index < value.length; index += 1) {
          if (index > 0) output += ',';
          output += encodeItem(value[index]) ?? 'null';
        }
        return output + ']';
      };
    }

    case 'object': {
      const entries = Object.entries(shape.properties).map(([key, child]) => ({
        key,
        quotedKey: JSON.stringify(key),
        encode: compileShape(child),
      }));

      return (value) => {
        if (typeof value !== 'object' || value === null || Array.isArray(value) || hasToJSON(value)) {
          return encodeUnknown(value);
        }
        const record = value as Record<string, unknown>;
        let output = '{';
        let first = true;

        for (const entry of entries) {
          const own = propertyIsEnumerable.call(record, entry.key);
          const encoded = entry.encode(own ? record[entry.key] : undefined);
          if (encoded === undefined) continue;
          if (!first) output += ',';
          first = false;
          output += entry.quotedKey + ':' + encoded;
        }

        return output + '}';
      };
    }

    default:
      throw new Error('Unsupported JSON shape');
  }
}

const propertyIsEnumerable = Object.prototype.propertyIsEnumerable;

/** JSON.stringify serializes the result of `toJSON`, not the raw fields. */
function hasToJSON(value: object): boolean {
  return typeof (value as { toJSON?: unknown }).toJSON === 'function';
}

function encodeUnknown(value: unknown): string | undefined {
  return JSON.stringify(value);
}
