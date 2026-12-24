---
'@tupik/middleware': patch
---

`clientIp()` and `rateLimit({ trust })` only return an IP address. A port after the address (`203.0.113.7:51234`,
`[2001:db8::1]:443`), as some proxies write it, is dropped: with it, every connection counted as a new client in
`rateLimit`. An IPv6 zone (`fe80::1%eth0`) is dropped too, and an IPv4-mapped address (`::ffff:198.51.100.1`) gives its
IPv4, so both forms share one key.

An entry that is not an address (`unknown`, a host name) now gives no IP, like a missing header, and `rateLimit` follows
`onMissingKey` for it. With the default `onMissingKey: 'allow'` such a request is **no longer counted**; before, it was
counted under that text. Use `onMissingKey: 'reject'` on login routes.
