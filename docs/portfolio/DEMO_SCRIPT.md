# Shopwise+ — Demonstration Scripts

## v4.1.0 walkthrough, two minutes

Short recordings are in [`docs/media/v4.1`](../media/v4.1).

1. **Search:** type "bags for a 16 inch laptop". "It understood the size. The 14-inch sleeve is not shown, because it would not fit."
2. **Compare:** search "sneakers", add both pairs, compare. "It does not name a winner." Choose "Water-resistant". "Now it does, and it says why."
3. **3D:** open the Pocket Wireless Earbuds in 3D, turn them, close and open the case. Then switch the desk lamp off and on.
4. **Homepage:** move the showcase with its arrows. "Nothing moves by itself."
5. **Cart:** change a quantity and watch the total roll. Switch to reduced motion in the footer: same shop, no movement.
6. **Admin area, if asked:** use the [example images](../screenshots/v4.1) or a local copy, so that no customer or email address is shown.
7. **Engineering, if asked:** one list of product families behind search, comparison and import. See questions 116 to 127 in the [interview guide](INTERVIEW_PREPARATION.md).

Say that the products and specifications are fictional. Do not say that every product has a 3D model.

## v4.0.0 walkthrough, two minutes

Use a laptop with a mouse. Load the homepage once beforehand.

1. **Homepage:** reload. "This is the product image. Now it is a 3D model." Move the cursor to show the light and camera.
2. **Scroll story:** scroll slowly through cushion, headband and microphone to the price. "I am only scrolling; the page never takes over." Mention "Skip to products".
3. **Theme:** switch to dark mode. The studio lights dim with the page.
4. **Product page:** open the 3D view, drag, zoom, open a hotspot, then turn it with the arrow keys.
5. **Shopping:** search "headphones for studying under ₹2,000", add to cart, open the cart.
6. **Reduced motion:** use the footer switch. "Same shop, images instead."
7. **Engineering, if asked:** the shader wait, slow-device timing and three-browser tests. See questions 104 to 115 in the [interview guide](INTERVIEW_PREPARATION.md).

Do not say that it was tested on real phones or that payments work on the live site.

The v3.0.0 scripts follow.

## 30-Second Elevator Pitch
"Shopwise+ is a full-stack serverless e-commerce platform built with React 19, Three.js, Express 5, and MongoDB Atlas. Beyond shopping, reviews, coupons, and admin analytics, it features an original procedural 3D headphone hero and interactive 360° viewer, natural-language budget search, atomic inventory and coupon concurrency guards, and distributed MongoDB rate limiting — deployed at `$0/month` on Vercel Hobby (`bom1`) with `100` Desktop and `97` Mobile Lighthouse scores."

## Two-Minute Live Walkthrough
1. **Homepage (`/` — light & dark):** Show the editorial `Manrope` typography, the live 3D **Studio Wireless Headphones** responding smoothly to pointer movement, and toggle **Dark mode** to show copper rim lighting adapting.
2. **Scroll-Driven Storytelling:** Scroll gently through the `Studio Wireless Headphones` showcase — point out how camera angle and specs (`01 / 02 / 03`) update naturally from MongoDB without scroll hijacking.
3. **Interactive 3D Viewer (`/products/:id`):** Click **`3D view`**, drag to rotate, zoom, click **`Pause`**, **`Reset`**, and switch back to **`Images`**. Mention that only verified products expose the 3D tab.
4. **Intelligent Discovery (`/products`, `/compare`, Assistant):** Type *"headphones for studying under ₹2,000"*, open **Compare**, and open the quiet **Assistant** drawer to ask a budget question grounded strictly in the live catalog.
5. **Accessibility & Performance:** Toggle **`Motion: Full / Reduced`** in the footer to demonstrate static image fallback, and highlight `100` Desktop / `97` Mobile / `96` 3D Detail live Vercel Lighthouse scores.

## Five-Minute Technical Deep Dive
- **3D & Performance Architecture:** Explain raw Three.js vs. R3F, procedural PBR geometry (`buildHeadphones.js`), `RoomEnvironment` IBL (zero HDR fetches), decoupled WebP LCP poster outside `React.lazy`, `IntersectionObserver` pause, GPU disposal (`disposeObject`), and mobile `< 768px` static guard cutting `TBT` from `1,000 ms` to `20 ms`.
- **Commerce & Serverless Backend:** Walk through `api/index.js`, cached Mongoose pooling (`server/config/db.js`), atomic TTL `RateLimitCounter`, integer-paise pricing & coupon concurrency, `CRON_SECRET` daily maintenance sweep, and why `PAYMENT_MODE=disabled` on the public demo.
- **Verification Discipline:** Show `128/128` local checks (`npm run check`, `npm test`, `npm run test:server`, 5 isolated Playwright E2E suites) plus live non-destructive QA and `0` vulnerabilities.

## Honest Scope Reminders
- Do **not** claim real payments, email delivery, Cloudinary uploads, Google OAuth, or paid OpenAI responses are active on the public demo.
- Do **not** claim all 6 products have 3D models — only **Studio Wireless Headphones** has the verified procedural model.
- Never show private env files, Atlas URIs, or admin passwords during recording.
