---
'@tupik/lint': patch
---

`tupik/no-sql-injection` and `tupik/no-command-injection` follow request data through variables. A `const`/`let` is read through every value it receives, so `sql += ctx.query.x` and `query(sql + x)` with a `const sql` are reported, and so is `cmd = ctx.query.dir` followed by `exec(cmd)`. A variable that only ever holds constant text is still not reported (`let cmd = 'ls'; cmd = 'ls -la'; exec(cmd)`). The initializer of a reassigned variable is no longer treated as its only value, in any rule.
