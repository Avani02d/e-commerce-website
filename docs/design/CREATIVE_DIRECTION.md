# Shopwise+ — Creative Direction & AI Slop Removal

> Superseded by "On the studio table" on `feature/premium-3d-motion-experience`; see [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). Kept as the record of the v3.0 direction.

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
