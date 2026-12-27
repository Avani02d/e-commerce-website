# Shopwise+ design system

**On the studio table.** The shop looks like the set where its photographs were taken: grey table, soft light, graphite and espresso product, one copper seam. Dark mode is the same set with the lights lowered.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#E9E9E6` | `#1B1A19` | Page |
| `--surface` | `#F7F7F5` | `#242220` | Inputs, drawers, dialogs |
| `--surface-subtle` | `#DFDFDB` | `#2D2A27` | Photo backing, chips |
| `--ink` | `#1B1A19` | `#ECECE8` | Text, primary buttons |
| `--muted` | `#55504C` | `#B9B3AC` | Secondary text |
| `--accent` | `#A9472F` | `#DC8466` | Active states only: current page, saved, selected, progress, focus |
| `--pool` | `#FAFAF8` | `#4B433C` | The pool of light behind the 3D product |

Links and buttons are ink. Copper always means "this is active".

## Type

Manrope, self-hosted (`client/src/assets/fonts`). Headings are weight 600, tight (`-0.035em` to `-0.04em`) and large: hero up to `5.5rem`, page titles up to `3.9rem`. Sentence case. No small uppercase labels above headings, no decorative numbering.

## Layout

- Content width `1320px`, page gutter `--gutter`. The home stage is full width.
- Products are a photograph with text beneath it. No card box, border or shadow.
- Borders separate rows of data and outline inputs. They do not decorate.
- "Selected goods" leads with one large photograph; the catalog is an even grid for scanning.

## Files

| File | Holds |
|---|---|
| `client/src/styles.css` | Tokens and components |
| `client/src/styles/home.css` | Home stage, story, home sections |
| `client/src/styles/viewer.css` | 3D viewer |
| `client/src/styles/motion.css` | All shared motion |

Admin pages keep their own layout and use the same tokens.
