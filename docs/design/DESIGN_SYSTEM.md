# Shopwise+ v3.0 — Design System

A warm, editorial, high-contrast minimalist design system inspired by modern industrial-design storefronts while preserving Shopwise+'s signature terracotta identity.

---

## 1. Color Tokens (`:root` / `[data-theme="dark"]`)

| Token | Light Theme | Dark Theme | Usage |
|---|---|---|---|
| `--bg` | `#FAF9F6` | `#0D0D0F` | Primary page background |
| `--surface` | `#FFFFFF` | `#18181B` | Cards, drawers, modals, inputs |
| `--surface-subtle` | `#F3F1EC` | `#1E1E22` | Secondary bands, skeletons, subtle chips |
| `--surface-elevated` | `#FFFFFF` | `#222225` | Popovers, floating trays, dropdowns |
| `--ink` | `#171717` | `#F5F5F5` | Primary headings & body text |
| `--muted` | `#525866` | `#A1A1AA` | Secondary text, labels, metadata (WCAG AA+) |
| `--accent` | `#B85C39` | `#E88C65` | Brand accent, active highlights, focus rings |
| `--accent-hover` | `#974728` | `#F0A17E` | Accent hover state |
| `--accent-soft` | `#FBF1EC` | `#2E1F1A` | Soft accent background tint |
| `--border` | `#E7E5E4` | `#303036` | Dividers, card & input borders |
| `--border-strong` | `#D1CEC9` | `#44444C` | Input hover / active outlines |
| `--success` | `#15803D` | `#4ADE80` | Stock available, applied coupons, confirmations |
| `--success-soft` | `#ECFDF3` | `#142B1E` | Success banners & verified badges |
| `--error` | `#B91C1C` | `#F87171` | Validation errors, destructive notices |
| `--error-soft` | `#FEF2F2` | `#2E1818` | Error banners |
| `--warning` | `#B45309` | `#FBBF24` | Low-stock badges & demo disclosures |

## 2. Typography

- **Primary UI & Body:** `Plus Jakarta Sans` (weights `400`, `500`, `600`, `700`) — crisp geometric legibility across navigation, product grids, forms, and analytics.
- **Display Editorial Accent:** `Playfair Display` (italic `600`) — reserved strictly for the signature hero accent word and subtle editorial emphasis.
- **Fluid Scale:**
  - Hero Display: `clamp(2.6rem, 5.2vw, 4.75rem)`, line-height `1.02`, tracking `-0.04em`
  - Page Title (`h1`): `clamp(2.1rem, 4vw, 3.25rem)`, line-height `1.06`, tracking `-0.035em`
  - Section Title (`h2`): `clamp(1.5rem, 2.5vw, 2.1rem)`, line-height `1.15`, tracking `-0.025em`
  - Eyebrow: `0.72rem`, uppercase, tracking `0.14em`, weight `700`
  - Body: `0.95rem` / `1.6` line-height

## 3. Radii, Shadows & Spacing

- **Radii:** `--radius-xs: 6px`, `--radius-sm: 10px`, `--radius-md: 14px`, `--radius-lg: 20px`, `--radius-pill: 999px`
- **Shadows:** `--shadow-sm` (subtle card lift), `--shadow-md` (hover elevation, dropdowns), `--shadow-lg` (modals, cart drawer, AI panel)
- **Container:** `--container-max: 1240px`, horizontal gutter `clamp(1rem, 4vw, 2.5rem)`
- **Header height:** `72px` sticky with subtle backdrop blur on scroll

## 4. Motion Tokens

| Token | Duration | Easing | Usage |
|---|---|---|---|
| `--dur-fast` | `140ms` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Buttons, chips, heart pop, focus |
| `--dur-base` | `240ms` | `cubic-bezier(0.22, 1, 0.36, 1)` | Drawers, dropdowns, image zoom/swap, cards |
| `--dur-slow` | `360ms` | `cubic-bezier(0.22, 1, 0.36, 1)` | Modal entrance, section reveals |

All transitions strictly animate `transform` and `opacity` (zero layout thrashing) and collapse automatically under `@media (prefers-reduced-motion: reduce)`.

## 5. Accessibility Standards

- WCAG 2.2 AA contrast ratios across both light (`#FAF9F6`) and dark (`#0D0D0F`) themes.
- Minimum `38–44px` interactive touch targets on mobile.
- Visible `:focus-visible` accent outlines (`2px solid var(--accent)`, `2px` offset).
- Keyboard-accessible dialogs (`QuickViewModal`, lightbox, mobile drawer) with Escape dismissal and focus return.
- Non-flash initial theme detection script in `client/index.html` respecting stored preference and `prefers-color-scheme`.
