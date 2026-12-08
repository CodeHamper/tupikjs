---
'@tupik/schema': patch
---

Treat a Standard Schema result with an empty `issues` array as a failure. `validateSchema` now reports one generic `is invalid` issue and `validateRoute` fails, instead of returning the raw unvalidated value.

`fromAjv` only accepts a result of exactly `true`. An async Ajv validator (compiled from an `$async` schema) returns a Promise, which used to accept every input; it now throws a clear error.

`compileSerializer` honors `toJSON` on object and array values by handing them to `JSON.stringify`.

`compileSerializer` reads only own enumerable properties, so inherited properties are no longer serialized.

`compileSerializer` no longer emits `null` for a value that does not match its shape (a `null` shape with a defined value, a string under an array or object shape and so on); it falls back to `JSON.stringify` like the scalar shapes.

`toProblemDetails` and `problemResponse` replace a status outside 400 to 599 with 400, so `problemResponse` no longer throws a RangeError or answers a problem with a success code.
