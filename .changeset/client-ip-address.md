---
'@tupik/middleware': patch
---

`clientIp()` and `rateLimit({ trust })` only return an IP address. A port after the address (`203.0.113.7:51234`,
`[2001:db8::1]:443`), as some proxies write it, is dropped: with it, every connection counted as a new client in
`rateLimit`. An entry that is not an address (`unknown`, a host name) now gives no IP, like a missing header, so
`rateLimit` follows `onMissingKey` for it.
