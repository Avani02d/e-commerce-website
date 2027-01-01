# Troubleshooting

## In the shop

| What you see | Reason and remedy |
|---|---|
| 503 when signing in, ordering or opening the cart | The database cannot be reached or `MONGO_URI` is missing. Open `/api/health` |
| 503 for online payment | Normal while `PAYMENT_MODE=disabled` |
| "Password reset email delivery is currently disabled" | Normal while `EMAIL_MODE=disabled`. The password cannot be reset |
| 429 | Too many requests within 15 minutes. Wait |
| An image instead of the 3D view | The device has no WebGL, draws too slowly, or asks for reduced motion on the homepage |
| The old version after a deployment | Reload once. Pages come from the network first; only static files are stored |

## When starting the server

| Message | Remedy |
|---|---|
| `PAYMENT_MODE="mock" is not permitted` | Mock payments only work outside production. Use `disabled` |
| `Unsupported PAYMENT_MODE` | Use `disabled`, `mock`, `test` or `live` |
| `Live Razorpay keys (rzp_live_*) are blocked` | Intended. It protects against charging real money by mistake |
| `JWT_SECRET is required in production` | Set it, 32 characters or more |
| The browser reports a CORS error | `CLIENT_URL` must match the address in the browser exactly, without a slash at the end |

## When running tests

| What you see | Remedy |
|---|---|
| The pay button is missing in a browser test | Build the client with `VITE_ENABLE_PAYMENTS=true` |
| Server tests are skipped or cannot connect | Start MongoDB and set `TEST_MONGO_URI` |
| No browser found | `npx playwright-core install chromium`, or set `CHROME_PATH` |
| Several suites fail only when started together | Too much load for the computer. Run them one after another |

## Node.js stops without a message on Windows

Exit code `3221226505` with no error text comes from a fault in Node.js 24.15.0 that only affects Windows. Update to 24.16.0 or newer. The live shop and GitHub's checks run on Linux and are not affected. [How it was found](../archive/general/NODE_CRASH_WINDOWS.md).

## Known, not fixed yet

In WebKit, the engine of Safari, leaving the homepage while its 3D code loads can put a script error into the console. The next page works.
