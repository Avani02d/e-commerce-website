# Contributing

Bug fixes, tests and better documentation are welcome. For a larger change, please open an issue first, so that nobody works for nothing.

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md). Report security problems [privately](SECURITY.md).

## How a change is made

1. Fork the repository and follow the [setup guide](docs/guides/SETUP.md).
2. Create a branch from `main`.
3. Make one focused change, with a test if behaviour changes.
4. Run the checks below.
5. Open a pull request into `main` and fill in the template.

### Branch names

`feature/`, `fix/`, `docs/`, `test/` or `chore/`, then a short description: `fix/coupon-rounding`.

### Commit messages

A type, a part of the project if it helps, and what the change does:

```text
fix(cart): keep both changes when two arrive together
docs: explain preview secrets
```

Types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `chore`, `ci`.

## Code

- ES modules everywhere. Match upper and lower case in file names exactly: the shop runs on Linux.
- Client: components in `client/src/components/<area>/`, pages in `client/src/pages/`.
- Server: a route calls a controller, and rules that several places need live in `server/services/`.
- The server decides prices, stock and roles. Never rely on a value from the browser.
- New settings belong in the `.env.example` file and in [Configuration](docs/guides/CONFIGURATION.md).
- Never commit `.env` files, secrets, database exports or build results.

## Checks

| Your change | Run |
|---|---|
| Any | `npm run check` and `npm test` |
| Server | `npm run test:server` |
| Shopping, accounts, orders | `npm run test:e2e:all` |
| Catalog, search, comparison, 3D | `npm run test:e2e:catalog` |
| Admin area | `npm run test:e2e:admin` |
| Animation or layout | `npm run test:e2e:motion` |

[Testing](docs/guides/TESTING.md) explains what each one needs. Use a local database only.

## Pull requests

- GitHub runs all suites for every pull request. They must be green before a merge.
- Visible changes need pictures: desktop and phone, light and dark.
- Say so if a change needs a new setting, an index or a change of data. **Merging into `main` puts it live at once.**
- Pull requests are merged with a merge commit. Do not force-push to branches others use, and never move a release tag.
