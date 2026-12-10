# STATE: compact view for all modes (design 2026-12-10, build 2026-12-10)
Goal: a compact view of every mode, and a button that toggles between compact and full.
Mockups: claude.ai/artifact/LkdvhhwPm5r8PY3tyT4J1z (page.html), research.html. Merged to main e0ab725.

## Approved by the owner (2026-12-10)
1. **Strip**, one row (37 px designed, 43 px in the app), all four meters in the mode's own instrument.
2. **Rail key** toggle: ⊖ as the rail's last key in full, ⊕ as the row's last key in compact. While Claude FM
   plays, its key is the equalizer over a blank Button.
3. **Fold into the strip**: project leads, update notice before the keys; under 600 px branch and version go.

## Built (branch claude/beautiful-hawking-065027, merged to main)
- card.ts: `leftEnd`/`rightEnd` take `height`, `top`, rule `inset`; STRIP_HEIGHT 43, STRIP_TOP 6, STRIP_ZONE 26.
  RAIL moved here; short/clock/dollars moved to instruments.ts (glass.ts re-exports) to avoid an import cycle.
- strip.ts: meters, lay (context always kept), the frame, folded project, notice lamp, Panel's key caps.
- `<mode>Strip` in each mode file, ported from mockups.ts; reuses VU `edgewise`, Nixie `tube`/`in13`/`lamp`,
  Board `flaps`, LCD `text`/`bar`/`paths`/`backlight`, Panel `DEFS`/colours, Cluster `TONE`/`driveMode`.
- register.tsx: `compact` atom + store key `compact`, `toggleCompact` (onPress only), `pollCompact`;
  `low = compact && !picker open`; strip tree with key row; Classic one-line strip; FM key = equalizer.
- panel.ts `railRows` gains the toggle row (fm + 19.5); the only full-card drawing that changed.
- docs/pictures.ts: `<mode>-compact.png` per card mode; full rails show ⊖. README updated.

## Decisions (mine)
- Strip keys kept at least KEY px wide by a spacer, so the plate knows where they stand.
- Toggle row on the full rail = the old equalizer row: existing keys stay at their measured rows.
- Classic strip: project first (monogram + app text), then Clawd half size, meters nowrap, resets over 640 px.

## Checks (2026-12-10)
- Full cards byte-identical to before except Panel's plate; tsc clean; validate passes (icon warning).
- Picture check (subagent): all nine strips match page.html; full cards changed only in the rail (⊖, Panel cap).
- Review fixed: the project folds down (branch, name, monogram) so the context keeps 120 px; toggle glyph.
- Kept as in the mockup: Tuner's strip has no cost/time/turns; Cluster's drive word outlasts the limits.

## Seen in the app (owner's screenshot, 2026-12-10, Tuner at ~611 px) and fixed
- Keys stood 41 px apart, not 26: KEY = 41. The app's box under a 26 px zone is 44 px tall and the drawing starts
  6 px above it: STRIP_HEIGHT 44, STRIP_TOP 6 (card.ts takes `top`). The plate stood 6 px higher and larger than
  the left end: it now sits in a box as tall as the art's. Key row brought down 2 px (KEY_DROP).

## Left / not verified
- Scroll fix: window is 43 px; drawings ran ~10 px below and scrolled it; 60 px drawings showed 1.14x scaled.
  Now 56 px drawings cropped at the card's bottom (STRIP_WINDOW); keys raised 6 px. Not yet seen in the app.
- No picture of Classic's strip. LCD strip with a notice: the screen ends ~6 px before the lamp (cosmetic).
