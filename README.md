# usage-bar

A mod for Claude Code that draws a band above the prompt with the numbers of the running session.

![The Glass card: context, session numbers, limits and the control rail](docs/images/glass-card.png)

## What it shows

- **Project:** a tab on the card with the repository, its branch and, in a worktree, a worktree chip, in a colour of the project's own.
- **Context:** how full the context window is, with the tokens in it and the window's size.
- **Session:** tokens written and read, the share of reads served from cache, cost, turns, tool calls and time.
- **Limits:** the 5-hour and weekly windows, and the weekly limit your plan keeps for one model (Fable), each with its pace and reset time.
- **Child sessions:** sessions this one started in the desktop app, with what each is doing and which one is waiting for you.
- **Claude FM:** a button that plays and stops the Claude FM stream.

The band has ten modes. Press the mode button and the card shows their names; press one to switch to it. Press the mode button again, or wait ten seconds, to close the list without switching.

- **◐ Glass:** one black card with the context figure, the session's numbers in columns, and the limits on a plate at the right end.
- **◒ Cluster:** the card as a car's instrument cluster, with a gauge at each end and the drive mode between them.
- **◓ Tuner:** the card as the backlit dial of an old radio, with the context window as its scale.
- **▦ Board:** the card as a split-flap departure board.
- **◑ Classic:** Clawd beside a row of meters.
- **◠ VU:** two backlit needle meters, for the context and the 5-hour limit.
- **◍ Nixie:** the context in glowing nixie tubes, the limits in bar tubes.
- **△ Cockpit:** the card as a flight display, with tapes for the context and the limits.
- **▤ LCD:** the whole card as a backlit dot-matrix screen.
- **◎ Panel:** a light aluminium panel with a knob for each meter and a small black screen.

In a terminal the band is a few lines of text meters.

### Compact

Every mode has a compact view: a strip one row of buttons tall, with all four meters in the mode's own style, then cost, time and turns where there is room. Press **⊖**, the last key of the card's rail, to fold the card into the strip; press **⊕**, the last key of the strip's row, to open it again. The key stands in the same corner in both. The choice holds for every mode and every session.

![The Glass strip at four widths: at rest, hot with Claude FM playing, with the project and the update folded in, and before the first reading](docs/images/glass-compact.png)

- **Narrow panes:** the session's numbers go first, then the limits from the last; the context stays.
- **Keys:** child sessions, the mode, Claude FM and the toggle, in one row at the strip's right end. While Claude FM plays, its key is the moving equalizer.
- **Project and update:** the project tab and the update tab fold into the strip: the project leads it and the update notice stands before the keys. Under about 600 px the branch and the version go.
- **The mode list** opens at full height from the strip, and the strip comes back once you choose. The child-session list opens under it.

### The project tab

With many sessions open across many repositories, the tab says which one this is. It rises from the card's top-left edge in every mode, and stands above Clawd in Classic. In the compact view it folds into the strip's left end.

![Three sessions in three projects: a tab on each card with its name, branch and colour](docs/images/tab.png)

- **Colour:** on the monogram and the worktree chip, worked out from the repository's name, so a project has the same colour in every session. Orange and red are left to the card's heat and warnings. The tab's outline and fill are the card's own, in every mode.
- **Branch:** cut with `…` past 24 characters; `HEAD` and the commit on a detached checkout; `folder` outside a repository.
- **Worktree:** the tab names the main repository and adds a WORKTREE chip.
- **Arrival:** when a session opens or its branch changes, the tab rises out of the card, the monogram pops and a sheen crosses the name. While Claude works, a light runs along the tab's top edge. Reduced motion keeps it still.

In a terminal it is the band's first line: the name in bold after a bar in the project's colour, then the branch.

### Glass

Context is the heavy figure over a dial. A heat glow rises from the card's bottom edge as the window fills.

![Close-up of the context figure and the first columns](docs/images/context.png)

The limits plate, with the rail of buttons at its right end: child sessions, the mode switch, and Claude FM playing.

![Close-up of the limits plate and the control rail](docs/images/limits.png)

### Cluster

![The Cluster card: a gauge at each end, the drive mode list between them, the session's numbers beside it](docs/images/cluster.png)

The left gauge is context, with the tokens in the window under the figure. Cost, time and turns stand beside it.

![Close-up of the context gauge and the session's numbers](docs/images/cluster-context.png)

The right gauge reads two limits side by side: the weekly limit and the one your plan keeps for one model (Fable). Its bar is the weekly limit, the strip beside the bar is the model's, and the white notch outside the bar is the weekly pace: the share of the week gone by. The 5-hour limit, its reset time and the tokens written stand beside it.

![Close-up of the weekly gauge, the 5-hour limit and the control rail](docs/images/cluster-limits.png)

The drive mode is how hard the session pushes, and the whole card takes its colour:

- **Eco**, teal: every limit runs 10 points or more under its pace.
- **Normal**, gold.
- **Sport**, red: a limit runs more than 10 points ahead of its pace or is at 90% or more, or context is at 90% or more. The bars bend at the top.

![The Cluster card in Eco, Normal and Sport](docs/images/cluster-modes.png)

In a narrow pane the numbers beside the list go first, the 5-hour limit with them, then the list; the gauges stay.

The strip keeps the slanted bar cells and the drive mode's colour, with the drive mode as one word between two rules.

![The Cluster strip at four widths and in its states](docs/images/cluster-compact.png)

### Tuner

![The Tuner card: the context figure, the dial with its amber needle, the session's numbers along its foot, and the limits on the plate](docs/images/tuner.png)

The dial is the context window in tokens, and the needle stands where the window is filled. The session's numbers are printed along its foot like station names: cost, time, turns, tokens written and the share of reads served from cache, as many as the pane has room for.

On the plate each limit has a short scale of its own. The amber needle is what is used, and the hollow pointer above the scale is the pace: the share of the window gone by. A needle well past its pointer runs ahead and turns orange; near the limit's end it turns red. The wide plate adds each limit's reset time.

![The Tuner card in a calm, a steady and a pushed session](docs/images/tuner-sessions.png)

In the strip the dial is the whole card: the scale in tokens with the amber needle, and a short scale with its needle and pace pointer for each limit.

![The Tuner strip at four widths and in its states](docs/images/tuner-compact.png)

### Board

![The Board card: the session's numbers in split flaps, and the limits listed like flights](docs/images/board.png)

Each number is a row of flaps under its name, with a line beneath: context and its tokens, cost, time, turns and tool calls, tokens written, and the share of reads served from cache. A narrow pane drops them from the right.

The plate lists the limits like flights: the percent in flaps and, on the wide plate, how the limit runs against its pace. **On time**, **Ahead** in amber, **Final call** in red at 90% or more.

When a figure changes, its flaps turn over one after another. Reduced motion shows the new figure at once.

![The Board card in a calm, a steady and a pushed session](docs/images/board-sessions.png)

In the strip every figure stays on flaps, in one row.

![The Board strip at four widths and in its states](docs/images/board-compact.png)

### VU

![The VU card: the context and 5-hour meters, the session's numbers, and the other limits on the plate](docs/images/vu.png)

The left meter is the context and the right one the 5-hour limit. The last fifth of each scale is red, the blue mark is the pace, and the lamp in the corner lights near the top or when the limit runs ahead of its pace. The session's numbers run along the card. The plate gives the weekly limit and your plan's model limit a small edgewise meter each, with the reset times on the wide plate.

![The VU card in a calm, a steady and a pushed session](docs/images/vu-sessions.png)

In a narrow pane the numbers go first, then the 5-hour meter moves onto the plate as a third row; the context meter stays.

![The VU card in a narrow pane, the 5-hour limit on the plate](docs/images/vu-narrowest.png)

In the strip each meter is an edgewise meter, red in its last fifth with the blue pace mark; the context's has the lamp.

![The VU strip at four widths and in its states](docs/images/vu-compact.png)

### Nixie

![The Nixie card: the context in tubes, the session's numbers, and the limits in bar tubes](docs/images/nixie.png)

The context is in two tubes, with the unlit digits faintly visible behind the lit one. The lamp beside the percent sign lights red at 90%. On the plate each limit is a bar tube: the glowing column is what is used, and the pale mark above it is the pace. Over pace, the column and its percent turn red.

![The Nixie card in a calm, a steady and a pushed session](docs/images/nixie-sessions.png)

In a narrow pane the numbers go from the right; the tubes stay.

In the strip the context stays in tubes and each limit is a bar tube.

![The Nixie strip at four widths and in its states](docs/images/nixie-compact.png)

### Cockpit

![The Cockpit card: the context tape, the 5-hour and weekly tapes, the data block, and the caution box](docs/images/cockpit.png)

The context is a rolling tape with the value boxed. The 5-hour and weekly limits are tapes with a green fill, amber when the limit runs ahead of its pace and red at 90%, and a magenta mark at the pace. The plate has the model's limit and a caution box: **LIMIT** in amber when a limit runs ahead of its pace, **CTX** in red when the context is at 90%.

![The Cockpit card in a calm, a steady and a pushed session](docs/images/cockpit-sessions.png)

In a narrow pane the data block goes first and the tapes shorten; narrower still, the reset times go.

In the strip the context tape lies on its side with its boxed value; the limits keep the range stripe and the magenta pace mark, and the caution box stays.

![The Cockpit strip at four widths and in its states](docs/images/cockpit-compact.png)

### LCD

![The LCD card: the context, each limit as a bar of dots, and the session's numbers on the plate](docs/images/lcd.png)

Every character is a cell of dots, with the unlit dots faintly visible. Each limit is a bar of dots with its percent past the end of the fill and three dots under the bar at the pace. The plate shows cost, time and turns. The screen is green, and turns amber when a limit runs ahead of its pace or the context is at 90%.

![The LCD card in a calm, a steady and a pushed session](docs/images/lcd-sessions.png)

In a narrow pane the reset times go first, then the bars shorten.

The strip is one line of the same characters on the same screen, with a dot bar after the context where cells are spare.

![The LCD strip at four widths and in its states](docs/images/lcd-compact.png)

### Panel

![The Panel card: a knob for the context and each limit, the black screen, and the plate](docs/images/panel.png)

Each knob is one meter: blue for the context, green for the 5-hour limit, white for the week, orange for your plan's model. The ring is lit up to the value and the dot on it is the pace; over pace the ring turns red. The black screen shows the context and the session's numbers. The plate has the reset times on a wide pane, cost, time and turns on a narrow one. The buttons stand on dark keys, and the mode key's rim turns red when a limit runs ahead or the context is at 90%.

![The Panel card in a calm, a steady and a pushed session](docs/images/panel-sessions.png)

In a narrow pane the screen shrinks to the context figure, then goes; the knobs stay.

In the strip the knobs are small caps with their lit rings and pace dots, the black screen holds the session's numbers, and the keys stand on dark caps.

![The Panel strip at four widths and in its states](docs/images/panel-compact.png)

### Classic

![The Classic band: Clawd at a laptop beside the meters](docs/images/classic.png)

Clawd follows what the session does: coding, reading, designing, shipping, leading child sessions, proud of a shipped turn, asleep after a long pause.

Classic's compact view is one line: Clawd at half size, the meters on one row that never wraps, and the same keys as the cards'. The reset times show where they fit.

![Clawd in seven of his poses](docs/images/clawd.png)

The pictures are drawn by the mod's own code with example numbers. They are not screenshots of the app.

## Install

At the prompt of a terminal session:

```
/plugin install usage-bar --marketplace behkha/claude-usage-bar
```

Answer `y` to add the marketplace, then pick a scope.

From a shell:

```
claude plugin install usage-bar --marketplace behkha/claude-usage-bar
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `behkha/claude-usage-bar`, then Add plugin.

## Updating

When a newer version is out, a tab rises from the card's top-right edge with a sky-blue lamp, **Update** and the version, in every mode; in the compact view the same lamp and words stand before the keys. Press it: the mod installs the new version and reloads into it. One session shows a toast the first time a version is found.

![The Glass card's right end with the update tab: a lamp, Update, 0.2.0](docs/images/update.png)

- **Updating:** a spinner in place of the lamp and a light along the tab's top edge.
- **Restart:** in green, where the session cannot reload mods, or where a reload kept the old code (a copy run with `--plugin-dir`). The new version runs from the next session.
- **Retry:** in red, when the update failed. The reason shows once as a toast.

In a terminal it is `● Update 0.2.0` at the right end of the project line, `◌ Updating` while it works. `/usage-bar-update` does the same from the prompt, and reads GitHub first. The mod never updates by itself.

Version 0.1.0 has no updater. Update it once by hand:

```
claude plugin marketplace update claude-usage-bar
claude plugin update usage-bar@claude-usage-bar
```

## What it does on your machine

Read this before installing: the mod does more than draw.

- **Sets a black look** for the app when a session starts.
- **Reads your account's usage report** from `api.anthropic.com` for the per-model limit, with the session's own credential, which stays with the host. It asks once at session start, at most once a minute after a turn, and every 10 minutes while idle. Nothing is sent anywhere else.
- **Reads local session files** under `~/.claude/sessions`, `~/.claude/projects` and the desktop app's own records, to list child sessions. It runs `ps` and `tail` for that.
- **Claude FM** opens the stream in a Google Chrome window through AppleScript and minimizes it; stopping closes that tab. macOS asks for permission the first time you press the button.
- **Reads the repository** the session runs in for the project tab: through Claude Code's own version-control lookup, or on older versions by running `git rev-parse` and `git config --get remote.origin.url` at session start, around each turn and every 30 seconds.
- **Keeps counts** per session in the mod's own store, so a reopened session carries on from where it stood.
- **Reads one file from GitHub** once a day, and each time you run `/usage-bar-update`: `.claude-plugin/plugin.json` on this repository's default branch, for the newest version. No credential is sent; a failed read is tried again after an hour and says nothing.
- **Runs two commands when you press Update**, and only then: `claude plugin marketplace update claude-usage-bar`, then `claude plugin update usage-bar@claude-usage-bar`, against the config folder the mod is installed in, then `/reload-plugins`.

Child sessions and Claude FM work on macOS only. Elsewhere those parts stay hidden.

## Develop

Run the mod from its folder while changing it:

```
claude --plugin-dir /path/to/claude-usage-bar
```

Check it with `claude plugin validate .` and, once the engine has laid its types in `.claude-plugin/types/`, `tsc -p .`.

### Releasing

A release is a `version` bump in `.claude-plugin/plugin.json` pushed to `main`, the default branch the check reads. Every installed copy finds it within a day; a commit without a bump is not offered to anyone. A copy run with `--plugin-dir` is its own source: its Update press only says so.

### Adding a mode

A mode that draws the card is six things:

- **Its drawing:** a file in `hooks/` beside `glass.ts`, `cluster.ts`, `tuner.ts` and the others, which turns the session's numbers into SVG. `hooks/card.ts` has the card's size and corners, and the frame of the card's two ends (`leftEnd`, `rightEnd`). `hooks/instruments.ts` has what VU, Nixie, Cockpit and Panel share.
- **Its line in `CARDS`** in `hooks/register.tsx`, and its name and button glyph among the scenes there (`SCENES`, `SCENE_GLYPH`, `SCENE_NAME`).
- **Its strip:** a `<mode>Strip` drawing in the same file, for the compact view, and its line in `STRIPS` in `hooks/register.tsx`. `hooks/strip.ts` gives it the meters and the session's numbers, lays them out (`row`, `lay`), and draws the frame, the folded project and update notice, and the key row's plate round it.
- **Its look under the project tab** in `TAB_STYLE` in `hooks/tab.ts`: the edge's brightness and colour and the card's ground, so the tab reads as part of the card.
- **Its pictures:** one line in `MODES`, one in `STRIPS`, and its shots in `docs/pictures.ts` (the strips' shot is made for every mode in `STRIPS`). `bun docs/pictures.ts` draws them into `docs/images/` with Google Chrome.
- **Its section** in this file, under "What it shows".

## Credits

The context forecast is adapted from token-weather (anthropics/claude-code-playground, Apache-2.0). Clawd is drawn from Claude Code's own glyph tables.

## License

MIT, see [LICENSE](LICENSE). It covers this mod's own code. `hooks/make-colors.js` and `hooks/make-colors.d.ts` come unchanged from Claude Code's mod-authoring kit, and Clawd is Anthropic's; those stay under their owners' terms.
