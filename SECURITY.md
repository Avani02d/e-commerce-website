# Security policy

## Supported versions

| Version | Supported |
|---|---|
| 4.1.x | Yes, this is the live version |
| 4.0.x and older | No. Please update |

Fixes are made on `main` and released as a new version. Older releases stay available for reference.

## Reporting a vulnerability

**Please do not describe a vulnerability in a public issue, discussion or pull request.**

1. Open the repository's **Security** tab and choose **Report a vulnerability**. Only the maintainer can read the report.
2. If that button is not there, open an issue that says only that you would like to report a security problem. Leave out every detail. You will be told how to send it privately.

Helpful in a private report:

- what can happen, and which page, route or file is affected
- steps to reproduce it on a local copy
- an idea for a fix, if you have one

This project is maintained by one person in their spare time, so there is no promised response time. Please allow time for a fix before you publish anything.

## When testing

- Use a [local copy](docs/guides/SETUP.md), not the live shop.
- Do not try to read, change or delete other people's data, and do not overload the service.
- Never put passwords, keys, tokens, database addresses or personal data into an issue, a pull request or a screenshot. If a secret was published by mistake, change it first and delete the text afterwards.

## About the live demo

The shop is a demonstration. Orders are cash on delivery, cost nothing and ship nothing. Online payments, email, image uploads, sign-in with Google and OpenAI are switched off. Do not use a password there that you use anywhere else, and do not enter real personal data.

The controls in the code are described in the [security overview](docs/security/SECURITY_OVERVIEW.md).
