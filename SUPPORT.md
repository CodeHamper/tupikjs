# Getting support

Tupik is maintained on a best-effort basis. There is no service-level agreement, paid support or guaranteed
response time. Clear, reproducible reports are much easier to answer and get priority.

## Documentation and examples

Start with the documentation and the repository material:

- Documentation and guides: [tupik.org/docs](https://tupik.org/docs/)
- Support and version policy: [tupik.org/docs/support](https://tupik.org/docs/support/)
- Runnable examples: [`examples/`](examples)
- Templates and starter projects: [`templates/`](templates/README.md)
- Package READMEs: [`packages/`](packages)
- For AI coding assistants: [`skills/tupik/SKILL.md`](skills/tupik/SKILL.md) and
  [tupik.org/llms.txt](https://tupik.org/llms.txt)

## Bugs and feature requests

Use the [issue tracker](https://github.com/CodeHamper/tupikjs/issues) with the templates:

- **Bug report:** something does not behave as documented.
- **Feature request:** a new feature, option or middleware. Read "Proposing a new middleware" in
  [CONTRIBUTING.md](CONTRIBUTING.md) first.

The project does not use a separate discussion forum; please keep bug reports, feature requests and usage
questions in issues. Search existing issues first and include enough detail for someone to reproduce the
problem.

## What to include in a report

- Tupik version and affected package(s), for example the output of `npm ls @tupik/core`.
- Runtime and version (Node.js, Bun or another runtime) and TypeScript version when relevant.
- A minimal reproduction: the smallest app, route or request that shows the problem, or a link to a repository.
- What you expected and what actually happened.
- The exact error message or stack trace, and which validation commands you ran, if any.
- For feature requests: the problem you are solving, who needs it, the proposed API and the security impact,
  including how it fails closed.

## Security issues

Do not open a public issue, pull request or discussion for a vulnerability. Report it privately through
[GitHub Security Advisories](https://github.com/CodeHamper/tupikjs/security/advisories/new) and follow
[SECURITY.md](SECURITY.md).

## Supported versions

Supported version lines and the runtime matrix are described in [SECURITY.md](SECURITY.md) and on
[tupik.org/docs/support](https://tupik.org/docs/support/). Security fixes land in the latest minor of each
supported line; upgrade there before reporting an issue.

## Contributions

Pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, validation commands and rules, and
[GOVERNANCE.md](GOVERNANCE.md) for how decisions are made.
