# Shopwise+: Creative Direction

## On the studio table (v4.0.0, in review)

The shop looks like the photo set its products were shot in. A product stands on a grey table under soft boxes; the visitor walks around it.

**Idea to page**

| Idea | On the page |
|---|---|
| The product is already on the table | The photograph is there at once. 3D takes over in the same pose, or not at all |
| The visitor moves, the product does not | Scrolling and the cursor move the camera and the light |
| One set, one light | The homepage and the product viewer share one lighting setup |
| Nothing invented | The camera only visits parts visible in the photographs. No exploded views, no made-up specifications |

**Look**

- Studio grey for the page, graphite for text and main buttons, espresso from the cushions for the dark theme.
- Copper, taken from the seam on the headphones, marks what is active or selected. It is not decoration.
- Manrope at a few clear sizes. Sentence case, no labels above headings, no numbered sections.
- Products stand on the page without boxes around them.

**Motion**

- One big moment, the headphones. Everything else is a short answer to something the visitor did.
- Page scrolling is never captured or slowed.
- With reduced motion the homepage shows photographs and changes are instant.

**Copy**

- Say what the thing is: "Headphones for studying and calls."
- Page titles are plain labels without a full stop. Buttons say what happens.
- No engine words for shoppers: "Close to your search", not "Typo-tolerant match".

Values are in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), motion in [MOTION_DESIGN_SYSTEM.md](MOTION_DESIGN_SYSTEM.md).

---

## Earlier direction (v3.0, for reference)

**Branch:** `feature/cinematic-3d-motion-redesign`  
**Direction:** Swiss-inspired editorial commerce with restrained studio 3D product presentation

---

## 1. Visual Principles

- **Product over decoration:** No neon glows, purple/pink gradients, floating geometric blobs, glassmorphism walls, or emoji icons.
- **Restrained color system:**
  - Light: warm ivory `#F5F3EE`, surface `#FFFFFF`, near-black `#141414`, muted stone `#5C5852` (WCAG AA contrast), burnt terracotta `#B85C39`, hairline border `#DEDAD3`.
  - Dark: deep charcoal `#101010`, surface `#191919`, elevated `#242424`, warm white `#F4F1EB`, muted gray `#A3A09B`, copper accent `#D98A63`.
- **Single disciplined typeface:** `Manrope` (`400`, `500`, `600`, `700`) with tight display tracking (`-0.04em` on hero) and tabular numerals for prices and step indices.
- **Architectural rhythm:** Alternates between an asymmetric 3D hero, open hairline-separated product grid, sticky scroll-driven specification showcase, department photography grid, and three-column typographic standards band (`01 / 02 / 03`).

## 2. AI Slop Removed

| Pattern Removed | Replacement |
|---|---|
| Generic hero headline *"Discover Smarter. Shop Better."* & stat pills (`6 / 100% / Server`) | *"Discover something worth keeping."* + direct featured catalog link with live price |
| Floating *"Studio Edit — Soft forms. Everyday utility."* caption overlay | Clean unobstructed 3D studio render matching catalog photography |
| Repetitive uppercase eyebrow labels above every homepage section | Clean Swiss hairline headings (`Selected goods`, `Departments`, `Popular right now`, `Recently viewed`) |
| Identical 3-column icon pillar cards & literal backtick text `` (`under ₹2,000`) `` | Numbered editorial specification band with clean natural copy |
| Glowing sparkle chatbot FAB & *"Shopwise+ AI"* hype wording | Compact architectural `Assistant` control & catalog-grounded demo panel |
| Dead JSX (`{onQuickView && null}`) & 5 unused icon imports in `App.jsx` | Removed cleanly |
| Global `<link rel="preload" href=".../hero-editorial.webp">` hurting non-home mobile LCP | Removed global preload; static poster renders eagerly only on Home |
| Heavy `Playfair Display` + `Plus Jakarta Sans` dual-font load | Single `Manrope` font stylesheet |
