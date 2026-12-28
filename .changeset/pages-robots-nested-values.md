---
"@tupik/pages": patch
---

`robotsFile` and `createPages({ robots })` name the field when a rule holds an object with a BigInt, as in `allow: { a: 7n }`. The error was
the one of `JSON.stringify`. An object in `userAgent`, `allow` or `disallow` is now refused with its place in the rules, such as
`rules[0].allow`, and a Symbol is shown in the message instead of `undefined`. The values a rule accepts are the same.
