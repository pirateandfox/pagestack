# Media

## The logo

Three stacked rounded cards: two grey ones behind, fading back, and a blue card in front with two
white lines of "text". A page, stacked: PageStack.

| File | Use |
|---|---|
| `logo.svg` | Follows the viewer's light or dark mode. For places whose background follows it too: the README on GitHub, favicons. |
| `logo-on-light.svg` | Always the light-background colours. Use it on a page that is always light, whatever the viewer's setting. |
| `logo-on-dark.svg` | Always the dark-background colours. |

Drawn on a 64 × 64 grid, all corners 6 (the lines 1.75):

| Part | Rect (x, y, w, h) | On light | On dark |
|---|---|---|---|
| Back card | 6, 30, 40, 26 | `#1e1e1e` at 22% | `#ececea` at 22% |
| Middle card | 12, 20, 40, 26 | `#1e1e1e` at 50% | `#ececea` at 50% |
| Front card | 18, 8, 40, 28 | `#2563eb` | `#4f84f5` |
| Line 1 | 25, 16, 18, 3.5 | white | white |
| Line 2 | 25, 23.5, 26, 3.5 | white at 70% | white at 70% |

The wordmark is "PageStack" in a heavy grotesque (Inter Tight 800 on pagestack.dev), tight
tracking, in the ink colour, beside the mark. Don't recolour or redraw the mark; use one of the
three files.

## Elsewhere here

- `social-preview.png` and `social/`: the GitHub social card (see `social/README.md`).
- `demo.gif`: the README's demo recording.
