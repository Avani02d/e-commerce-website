# Checking v4.1.0 on real devices

The automated tests use Chromium, Firefox and WebKit on a computer. WebKit is the engine of Safari, but not Safari itself. **Nothing here has been done yet.**

**Where:** the preview links in pull requests 14 and 15, signed in to Vercel. Previews have no database, so they show the demo products, and signing in and ordering do not work. Test those (marked *) on the computer's own address: start the shop with `npm run dev -- --host` in `client` and the server beside it, set `CLIENT_URL` to the address that Vite shows, and open that address on a phone in the same Wi-Fi.

**Devices:** an iPhone with Safari, an Android phone with Chrome, and Safari on a Mac or iPad. Write down model and version.

| Check | iPhone | Android | Mac / iPad |
|---|---|---|---|
| **Shop** | | | |
| Homepage: nothing jumps while loading, no sideways scrolling | | | |
| 3D story: scrolls smoothly, the phone does not get hot | | | |
| Product in 3D: turn with one finger, zoom with two, the page still scrolls beside it | | | |
| Leave the 3D view and return five times: no black area, no reload | | | |
| Search field: the page does not zoom in when typing | | | |
| Filters, then the browser's back button: the filters are kept | | | |
| Comparison: the table scrolls sideways, names stay visible | | | |
| Picture gallery: swipe, full screen, close | | | |
| Cart opens and closes, the page behind does not move | | | |
| "Add to cart" bar is not hidden by the browser's bars or the home indicator | | | |
| Dark mode, and turning the phone sideways | | | |
| Reduce Motion switched on in the system: nothing slides or spins | | | |
| **Account** * | | | |
| Register, sign out, sign in; the password manager offers to help | | | |
| Checkout with cash on delivery; keyboard suits each field; no online payment | | | |
| Choose an option; the cart shows it | | | |
| Order summary PDF opens | | | |
| **Admin area** * | | | |
| Menu, tables and dialogs can be used with a thumb | | | |
| Date fields open the system's date picker | | | |
| Change stock, move an order on, cancel it | | | |
| Pick a photo from the phone. HEIC photos are refused with a clear message | | | |
| **Installed app** | | | |
| Add to home screen, open it, switch to flight mode: the offline page appears | | | |

**Stops the release:** cannot buy, cannot sign in, a blank page, text or buttons that cannot be reached. Anything else can be fixed later.
