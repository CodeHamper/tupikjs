---
'@tupik/middleware': patch
---

An IPv6 address with a dotted IPv4 anywhere but at its end, such as `38.6.71.0::`, is no longer read as an address. `isBlockedIpAddress`
blocks it, `ipAllow` refuses it in the list, and `clientIp` treats it as an unknown address. `::ffff:127.0.0.1` and the other valid forms
are read as before.
