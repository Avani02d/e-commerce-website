# Configuration

Settings are read from `server/.env` and `client/.env` in development, and from the project settings on Vercel. `server/config/env.js` checks them at start: a wrong value stops the server, a missing optional one is reported as a warning.

Never commit a `.env` file. Names that start with `VITE_` end up in the browser, so they must never hold a secret.

## Server

| Name | Default | Live shop | Meaning |
|---|---|---|---|
| `NODE_ENV` | none | `production` | Turns on the production rules, such as refusing mock payments |
| `PORT` | `5000` | not used | Port of the local server |
| `MONGO_URI` | none | secret, Production only | Without it, routes that need data answer 503 |
| `JWT_SECRET` | none | secret | Signs sessions. Required in production, 32 characters or more |
| `CLIENT_URL` | local Vite address | the shop's address | Addresses that may call the API, separated by commas |
| `CRON_SECRET` | none | secret | Protects the daily maintenance run. Without it, that address answers 503 |
| `PAYMENT_MODE` | `disabled` | `disabled` | `disabled`, `mock`, `test` or `live` |
| `ALLOW_LIVE_PAYMENTS` | off | `false` | Second lock: live Razorpay keys are refused unless this is `true` |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | none | not set | Needed for `test` and `live` |
| `EMAIL_MODE` | `disabled` | `disabled` | `disabled`, `preview` (listed in the admin area) or `live` |
| `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME` | none | not set | Needed for `live` |
| `IMAGE_STORAGE_MODE` | `local`, in production `disabled` | `disabled` | `local` (development only), `cloudinary` or `disabled` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | none | not set | Needed for `cloudinary` |
| `GOOGLE_CLIENT_ID` | none | not set | Turns on sign-in with Google |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | none, `gpt-4.1-mini` | not set | Without a key the assistant answers from the catalog |
| `ORDER_RESERVATION_MINUTES` | `30` | `30` | How long an unpaid online order keeps its stock |
| `MAX_ORDER_QTY_PER_ITEM` | `10` | default | Largest quantity per item |
| `MAX_OPEN_COD_ORDERS_PER_USER` | `5` | default | Open cash on delivery orders per customer |

## Client

| Name | Default | Live shop | Meaning |
|---|---|---|---|
| `VITE_API_URL` | same address, `/api` | not set | Only needed when the API runs elsewhere |
| `VITE_ENABLE_PAYMENTS` | off | `false` | Shows the online payment step. Read when the client is built |

## Tests

| Name | Meaning |
|---|---|
| `TEST_MONGO_URI` | Database server for the server tests, for example `mongodb://127.0.0.1:27017` |
| `E2E_MONGO_BASE` | The same for the browser tests |
| `E2E_SAVE_SCREENSHOTS` | `true` or `false`. Pictures go to `e2e/screenshots/`, which Git ignores |
| `CHROME_PATH` | Use this browser instead of the one that was found |

## Integrations that are switched off

The code for these exists, but the live shop does not use them. Try each on a separate copy before production.

| Service | Settings | State |
|---|---|---|
| Razorpay | `PAYMENT_MODE`, `VITE_ENABLE_PAYMENTS`, the three `RAZORPAY_` values | Mock payments are tested. Never used with a real Razorpay account |
| Resend (email) | `EMAIL_MODE=live` and the `EMAIL_` values | Never used with a real account |
| Cloudinary (image uploads) | `IMAGE_STORAGE_MODE=cloudinary` and its three values | Never used with a real account |
| Google sign-in | `GOOGLE_CLIENT_ID` | Tested with a stand-in for Google only |
| OpenAI | `OPENAI_API_KEY` | Costs money per use |
