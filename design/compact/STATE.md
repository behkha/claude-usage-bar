# STATE: compact view for all modes (design 2026-12-10, build 2026-12-10)
Goal: a compact view of every mode, and a button that toggles between compact and full.
Mockups: claude.ai/artifact/LkdvhhwPm5r8PY3tyT4J1z (page.html here). Research: research.html.

## Approved by the owner (2026-12-10)
1. **Strip**, 37 px, one row, all four meters in the mode's own instrument.
2. **Rail key** toggle: ▂ as the rail's last key in full, ▆ as the row's last key in compact. While Claude FM
   plays, its key is the equalizer over a blank Button.
3. **Fold into the strip**: project leads, update notice before the keys; under 600 px branch and version go.

## Built (worktree, branch claude/beautiful-hawking-065027, not committed)
- card.ts: heights as parameters (`leftEnd`/`rightEnd` `height`, rule `inset`), STRIP_HEIGHT 37, STRIP_ZONE 26.
  RAIL moved here; short/clock/dollars moved to instruments.ts (glass.ts re-exports) to avoid an import cycle.
- strip.ts: meters, lay (context always kept), the frame, folded project, notice lamp, Panel's key caps.
- `<mode>Strip` in each mode file, ported from mockups.ts; reuses VU `edgewise`, Nixie `tube`/`in13`/`lamp`,
  Board `flaps`, LCD `text`/`bar`/`paths`/`backlight`, Panel `DEFS`/colours, Cluster `TONE`/`driveMode`.
- register.tsx: `compact` atom + store key `compact`, `toggleCompact` (onPress only), `pollCompact`;
  `low = compact && !picker open`; strip tree with key row; Classic one-line strip; FM key = equalizer.
- panel.ts `railRows` gains the toggle row (fm + 19.5); the only full-card drawing that changed.
- docs/pictures.ts: `<mode>-compact.png` per card mode; full rails show ▂. README updated.

## Decisions (mine)
- Strip keys are kept at least 26 px wide by a spacer, so the plate knows where they stand.
- Key row raised 2.5 px (5 px spacer below): the zone's middle sits below the card's, as on the full card.
- Toggle row on the full rail = the old equalizer row: existing keys stay at their measured rows.
- Compact colours follow the mockup where it lightened a mode's print (VU dim, Nixie labels, Board heads).
- Classic strip: project first (monogram + app text), then Clawd half size, meters nowrap, resets over 640 px.

## Checks (2026-12-10)
- Full-card drawings diffed byte-for-byte against a pre-change snapshot: identical except Panel's plate.
- tsc (engine types) clean; `claude plugin validate .` passes (icon warning only).
- Picture check (subagent): all nine strips match page.html; full cards changed only in the rail (▂, Panel cap).
- Review fixed: project folds down (branch, name, then monogram) so the context keeps 120 px; toggle glyph
  follows the switch while the picker is open; strip plate alt without drawing the update tab.
- Kept as in the mockup: Tuner's strip has no cost/time/turns; Cluster's drive word outlasts the limits.

## Left / not verified
- Not verified in the app: 37 px height, key row positions/lift, equalizer over Button, toggle row 4th cap.
- No picture of Classic's strip (its meters and Clawd live in register.tsx). LCD strip with a notice: the screen ends ~6 px before the lamp (cosmetic).
- Merging into the main checkout reaches every running session: the owner's call. Nothing committed.
