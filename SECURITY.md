# Security Policy

## Supported versions

Security fixes are provided for the latest released version. Please upgrade to the latest release before reporting an issue.

## Reporting a vulnerability

**Do not report security vulnerabilities through public issues, pull requests or discussions.**

Report them privately using GitHub's [private vulnerability reporting](https://github.com/sovio-id/credebl-verifier-service/security/advisories/new).

Please include:

- A description of the vulnerability and its potential impact.
- Steps to reproduce, or a proof of concept.
- The affected version or commit.
- Any suggested mitigation.

## What to expect

- Acknowledgement of your report within 3 business days.
- An initial assessment and next steps within 10 business days.
- Regular updates until the issue is resolved, and credit in the advisory if you wish.

We ask that you give us a reasonable time to fix the issue before any public disclosure.

## Scope

This policy covers the code in this repository. Vulnerabilities in third-party dependencies or in [CREDEBL](https://credebl.id) itself should be reported to the respective project.

## Deployment guidance

- Never commit `.env` files or secrets such as `BETTER_AUTH_SECRET` and `CREDEBL_CLIENT_SECRET`.
- Run the service behind TLS and restrict `CORS_ORIGIN` to trusted origins.
- Restrict network access to NATS and the webhook endpoint.
