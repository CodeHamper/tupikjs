---
'@tupik/mobile-updates': patch
---

A GitHub Actions run gets the grant of every `trust` rule that matches it, not only of the first. A repository with two apps can now
have a rule for each. With several authenticators in `auth`, a caller has the grants of all of them. One grant still has to cover the
app, the channel and the scope by itself.

An `Authenticator` may answer a list of grants, and the one of `createGitHubOidcAuth` always does: code of yours that calls it
directly has to read a list.
