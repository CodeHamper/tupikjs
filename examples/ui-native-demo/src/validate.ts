import type { StandardSchemaV1 } from '@tupik/core';

export type FieldErrors = Readonly<Record<string, string>>;

/** Runs any Standard Schema and gives each field its first message, ready for the `error` of the components. */
export async function validate<Output>(
  schema: StandardSchemaV1<unknown, Output>,
  values: unknown,
): Promise<{ value: Output; errors?: undefined } | { value?: undefined; errors: FieldErrors }> {
  const result = await schema['~standard'].validate(values);
  if (result.issues === undefined) return { value: result.value };
  const errors: Record<string, string> = {};
  for (const issue of result.issues) {
    const [first] = issue.path ?? [];
    const field = String(typeof first === 'object' ? first.key : (first ?? ''));
    errors[field] ??= issue.message;
  }
  return { errors };
}
