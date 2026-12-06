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
 * null inside arrays, matching JSON.stringify semantics.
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
      return (value) => (isOmitted(value) ? undefined : 'null');

    case 'unknown':
      return encodeUnknown;

    case 'array': {
      const encodeItem = compileShape(shape.items);
      return (value) => {
        if (isOmitted(value)) return undefined;
        if (!Array.isArray(value)) return 'null';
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
        if (isOmitted(value)) return undefined;
        if (typeof value !== 'object' || value === null || Array.isArray(value)) return 'null';
        const record = value as Record<string, unknown>;
        let output = '{';
        let first = true;

        for (const entry of entries) {
          const encoded = entry.encode(record[entry.key]);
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

/** Values JSON.stringify leaves out of an object: a property with one is omitted, an array item is `null`. */
function isOmitted(value: unknown): boolean {
  return value === undefined || typeof value === 'function' || typeof value === 'symbol';
}

function encodeUnknown(value: unknown): string | undefined {
  return JSON.stringify(value);
}
