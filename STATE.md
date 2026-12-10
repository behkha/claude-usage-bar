# STATE: live data + issue #4 (2026-12-10)
## Goal
1. The band shows live data: it moves after each model response, not only at a turn's end.
2. behkha/claude-usage-bar#4 (mq-webhead): Context card must measure against the auto-compact window, not the model's.

## Facts (seen 2026-12-10, engine 2.1.335)
- `turn.step` (streaming hook) fires per model request, main and subagents; right after `yield* next(e)`
  `$.session.usage().context.tokens` already holds that response's figure.
- The compaction window is only in `usage({ breakdown: 'summary' }).context.breakdown.rawMaxTokens`
  (`autocompactSource` says who set it). This machine: 1M by `settings`; with
  `CLAUDE_CODE_AUTO_COMPACT_WINDOW=400000` the reading's window is 400000.
- `CLAUDE_CODE_PLUGIN_DIRS` + `CLAUDE_CODE_PLUGIN_DIR_WATCH`: every desktop session on this machine loads the
  mod from this folder and hot-reloads edits. A bug saved here reaches all running sessions at once.
- The terminal CLI's login is expired, and a headless run of the desktop's binary cannot authenticate:
  model turns can only be checked inside desktop sessions.

## Decisions (mine)
- Every state write redraws the band and reloads the card's animated frame (the blink the owner saw when a
  response made five writes). So: live figures (running turns' tokens, cost, main context) are gathered in the
  module and written as ONE field, `ledger.live`, at most once per `LIVE_MS` (2 s), only when a figure changed.
  `refresh` and `session.measure` skip writes that change nothing. Limits are not read per step (engine pushes them).
- `readings` stays one per main turn; the band draws `live.context` as the newest reading only while `turnOpen`.
- A turn's end adds `turn.complete`'s own usage to the ledger and drops the turn from `ledger.live` in the
  same write (review: two writes showed the turn twice, then stepped back).
- `compactWindow` is read at session start and turn start, reused per step (no breakdown per step).
- Percent is not capped: past the compaction window it reads over 100; every dial already clamps 0..100.
- tuner.ts's 1_000_000 fallback is left: it only sets the dial's scale before any reading exists.

## Done (not committed)
- hooks/register.tsx, types/index.d.ts. tsc (`.claude-plugin/types`) clean for hooks/ and types/; validate passes.
- Seen in running desktop sessions (temporary log): one write per change, cost and tokens move during subagent
  steps; 400K window read with `CLAUDE_CODE_AUTO_COMPACT_WINDOW=400000`.

## Left
- [ ] owner's call: version bump (the reporter gets the fix only through one), commit, reply on the issue
- Not verified: the final code on a real model turn (seen: the version before the ledger.live fold, in running
  sessions; the final code only loads and ends a turn cleanly headless). By eye: the blink, and the card
  beside the app's Context popover at 400K (the card divides the status line's tokens, the popover may not).
- Known: while busy with a project tab, tab.ts puts the time in the art's source, so any redraw reloads the frame.
- Known, rare: a `usage()` call that never settles stops live updates for that session.
