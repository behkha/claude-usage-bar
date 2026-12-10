# STATE: compact view for all modes (design 2026-12-10, build 2026-12-10)
Goal: a compact view of every mode, and a button that toggles between compact and full.
Mockups: claude.ai/artifact/LkdvhhwPm5r8PY3tyT4J1z (page.html), research.html. Merged to main e0ab725.

## Approved by the owner (2026-12-10)
1. **Strip**, one row (37 px designed, 44 px built: the app's floor), all four meters in the mode's own instrument.
2. **Rail key** toggle: ⊖ as the rail's last key in full, ⊕ as the row's last key in compact. While Claude FM
   plays, its key is the equalizer over a blank Button.
3. **Fold into the strip**: project leads, update notice before the keys; under 600 px branch and version go.

## Built (branch claude/beautiful-hawking-065027, merged to main)
- card.ts: `leftEnd`/`rightEnd` take `height` and the rule's `inset`; STRIP_ZONE 34, STRIP_HEIGHT 44, STRIP_WINDOW.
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
- Classic strip: project first (monogram + app text), then Clawd half size, meters nowrap, resets over 640 px.

## Checks (2026-12-10)
- Full cards byte-identical to before except Panel's plate; tsc clean; validate passes (icon warning).
- Picture check (subagent): all nine strips match page.html; full cards changed only in the rail (⊖, Panel cap).
- Review fixed: the project folds down (branch, name, monogram) so the context keeps 120 px; toggle glyph.

## Seen in the app (owner's screenshots, 2026-12-10) and what they showed
- Keys stand 41 px apart at default zoom (KEY). The app never draws a band under 44 px, and that floor does not
  scale with the app's zoom as drawings and Buttons do (a 1.2x window: keys 49 px apart, drawings 1.2x). A lower
  strip was centred in the taller box, missed its edges and scrolled; cropping boxes and odd heights did not cure it.
- Zone 34 gives a 44 px box (measured at 1.2x); the 10 px a drawing keeps below the card hung under it and
  scrolled. So art and plate are cropped at the card's bottom (STRIP_WINDOW = EDGE_TOP + 44) by spacer boxes.

## Left / not verified
- Not seen in the app since the crop at the card's bottom: no scrolling, both edges showing, keys centred, Panel's caps,
  the equalizer on Claude FM's key. No picture of Classic's strip. Main is ahead of GitHub (unpushed).
