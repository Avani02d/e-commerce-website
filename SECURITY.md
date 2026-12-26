# Security Policy

## Supported Versions

| Version | Supported | Notes |
|---|---|---|
| `v2.1.x` | Yes | Current live production release on Vercel Hobby (`bom1`) |
| `v2.0.x` | No | Superseded by `v2.1.0` |
| `v1.0.x` | No | Legacy initial MVP |

## Reporting a Vulnerability

**Please do not report security vulnerabilities in public GitHub issues, discussions, or pull requests.**

To report a vulnerability privately:

1. Use GitHub's **Private Vulnerability Reporting** (under the repository **Security** tab → **Advisories** → **Report a vulnerability**), if enabled on this repository.
2. Never include real credentials, production tokens, customer personal data, or live exploit payloads in any public message.

When submitting a report, please include:

- A concise description of the issue and potential impact.
- Steps to reproduce using a local isolated environment.
- Any relevant file paths or affected endpoints.
- Suggested remediation, if known.

## Public Demo Limitations

The public deployment at https://shopwise-plus.avanidpoojary.tech is a portfolio demonstration environment:

- Online payments (`PAYMENT_MODE=disabled`), live email delivery (`EMAIL_MODE=disabled`), cloud image uploads (`IMAGE_STORAGE_MODE=disabled`), Google OAuth, and paid OpenAI API calls are intentionally disabled.
- Do **not** enter real payment card details, sensitive personal information, or reused passwords on the public demo.
- Demonstration Cash-on-Delivery (COD) orders do not collect money or ship physical goods.

For a technical summary of implemented controls (JWT/RBAC, NoSQL sanitization, atomic inventory/coupon guards, distributed MongoDB rate limiting, CSP headers, and webhook signature verification), see [`docs/security/V2_SECURITY_REPORT.md`](docs/security/V2_SECURITY_REPORT.md).
