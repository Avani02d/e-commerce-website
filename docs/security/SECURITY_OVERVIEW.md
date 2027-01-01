# Security overview

How Shopwise+ protects accounts, orders and data, as of v4.1.0. To report a problem, see [SECURITY.md](../../SECURITY.md).

## Accounts and roles

- Passwords are stored as bcrypt hashes. Sessions are signed tokens (JWT, HS256) that end after 7 days. Resetting a password ends all earlier sessions.
- There are two roles, `user` and `admin`. **The database decides the role on every protected request, not the token**, so taking the role away works at once.
- Changing a role needs the administrator's own password. One administrator always remains.
- Administrators' changes are written to an activity log. No route can edit or delete entries.
- Reset links work once and for 30 minutes. Only a hash is stored. The answer does not reveal whether an account exists. (Email is switched off on the live shop.)
- Sign-in with Google checks signature, issuer, audience and expiry, never joins an existing password account by itself, and never gives the administrator role. (Not configured on the live shop.)

## Orders, stock and payments

- The server calculates every price, discount and total. Values from the browser are ignored.
- Stock and coupon use change in one conditional database step, so two customers cannot buy the last item. Cancelling returns the stock once.
- A payment is accepted only with a valid Razorpay signature, and the same payment cannot be used twice.
- Online payment is off unless it is switched on, and live keys need a second switch.

## Requests

- Helmet headers and a Content-Security-Policy on answers of the API, a list of allowed origins, a size limit of 1 MB, and removal of database operators from input.
- Spreadsheet exports cannot start formulas. PDF summaries are only for the customer and administrators.
- Uploads accept JPEG, PNG and WebP by content, not by name, with limits for size and dimensions.
- The service worker never stores answers of the API, account pages or order pages.

**Limits** count per visitor in the database, so they hold across all running copies of the function. Per 15 minutes:

| Area | Requests | Area | Requests |
|---|---|---|---|
| API in general | 300 | Orders | 20 |
| Admin area | 1,200 | Payments | 40 |
| Sign-in and registration | 20 | Reviews | 20 |
| Password reset | 10 | Coupons | 40 |
| Role changes | 20 | Assistant | 30 |
| Uploads | 120 | Payment webhook | 120 |

## Checks

- Every pull request: security tests, a search for secrets in the files, `npm audit`.
- One test reads all 50 administrator routes from the code and tries each as visitor, customer, former administrator and administrator.
- At the release of v4.1.0, these 50 routes and 6 account routes refused visitors on the live shop.

## Known gaps

- Pages served by Vercel have no Content-Security-Policy header; only answers of the API do.
- Preview and Production share `JWT_SECRET` and `CRON_SECRET`. Nobody can sign in on a preview while it has no database. [Separate them](../guides/MAINTENANCE.md#separate-secrets-for-previews) before adding one.
- The Atlas network access is open to all addresses, because Vercel's free plan has no fixed ones. The database user can only reach one database.
