# Node.js stopping without a message on Windows

> Archived. Summary in [Troubleshooting](../../guides/TROUBLESHOOTING.md#nodejs-stops-without-a-message-on-windows). `v2-sprint4.test.js` is now `security-integrations.test.js`.

**Cause: a fault in Node.js 24.15.0 itself, not in this project. It only affects Windows.** Fixed in Node.js 24.16.0.

## What happened

Twice in several hundred runs a test stopped with exit code `3221226505` (`0xC0000409`) and no message: once `v2-sprint4.test.js`, once a helper script in the Shopwise suite. Both passed when repeated. The code was recorded only the second time, so the first is assumed to be the same.

It happened again on 31 December 2026, in `admin-operations.e2e.mjs`, with the same code; the repeated run passed 14 / 14. The same day a rehearsal lost its connection to the test server once. The server's exit code was not recorded, so that cause is not proven; three complete repeats passed.

## Findings

Exit code `0xC0000409` means that Windows ended the program because it damaged its own memory. In Node.js 24.15.0, switching on "keep-alive" for a network connection asks Windows for its version with a structure that was not filled in. The MongoDB driver does this for every connection. See [the correction in libuv](https://github.com/libuv/libuv/commit/aabb7651de73ec2f1a74361ca3430eed1a62e402), taken over [by Node.js](https://github.com/nodejs/node/pull/62561) in 24.16.0.

| Test on the same computer, 31 December 2026 | Result |
|---|---|
| 24.15.0, script without a connection | 2,846 starts, no crash |
| 24.15.0, script with a database connection | 171 starts, 1 crash with this code |
| 24.15.0, four programs opening connections one after another | All four crashed, after about 100 to 1,200 connections |
| 24.24.0, the same four programs | About 7,400 connections, no crash |
| 24.22.3 (installed now), four similar programs | 10,000 connections, no crash |

Running out of memory was checked too. It gives another code (`0x80000003`) and a message.

## What it means

- **The live shop is not affected:** Vercel and GitHub Actions run Linux.
- On this computer the local server, tests and the release commands can stop. A stopped command can simply be repeated: the release scripts report first, and running them twice changes nothing more.
- **Done:** this computer now runs Node.js 24.22.3. Every test suite of both branches ran on it without this crash.
