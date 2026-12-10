import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionContextUsage, SessionRateLimit } from 'claude-code'

import type { UsageBarChild, UsageBarFamily, UsageBarFlaps, UsageBarLedger, UsageBarModelLimits, UsageBarMood, UsageBarNotice, UsageBarLive, UsageBarProject, UsageBarReading, UsageBarRunning, UsageBarWindow } from '../types'
import { BLACK_LOOK, BLACK_PROBLEM } from './black'
import { RAIL, glassAlt, glassArt, glassPlate, glassStrip, limitsAlt } from './glass'
import type { GlassInput } from './glass'
import { clusterAlt, clusterArt, clusterCentre, clusterLimitsAlt, clusterPlate, clusterStrip, driveModeAlt } from './cluster'
import type { ClusterInput } from './cluster'
import { tunerAlt, tunerArt, tunerLimitsAlt, tunerPlate, tunerStrip } from './tuner'
import type { TunerInput } from './tuner'
import { FLIP_MS, boardAlt, boardArt, boardFaces, boardLimitsAlt, boardPlate, boardStrip } from './board'
import type { BoardInput } from './board'
import { lcdAlt, lcdArt, lcdLimitsAlt, lcdPlate, lcdStrip } from './lcd'
import type { LcdInput } from './lcd'
import { pickerArt, pickerPlate } from './picker'
import type { InstrumentInput } from './instruments'
import { vuAlt, vuArt, vuLimitsAlt, vuPlate, vuStrip } from './vu'
import { cockpitAlt, cockpitArt, cockpitLimitsAlt, cockpitPlate, cockpitStrip } from './cockpit'
import { panelAlt, panelArt, panelLimitsAlt, panelPlate, panelStrip } from './panel'
import { nixieAlt, nixieArt, nixieLimitsAlt, nixiePlate, nixieStrip } from './nixie'
import { ART_HEIGHT, EDGE_TOP, SPACER, STRIP_ART, STRIP_WINDOW, STRIP_ZONE, ZONE_HEIGHT } from './card'
import type { Gauge } from './card'
import { branchLabel, detectProject, hexOf, monogram, projectAlt, sameProject } from './project'
import { ARRIVAL_MS, CLASSIC_END, LIFT, TAB_STYLE, classicTop, lift, projectRoom, tabbedArt, updateAlt, updateTab, updateWords } from './tab'
import { checkUpdate, press, runCommand, syncNotice } from './update'
import { textWidth } from './measure'
import { BUTTON_PAD, KEY, KEY_PAD, STRIP_WIDE, stripAlt, stripCard } from './strip'
import type { StripCard, StripDraw, StripInput } from './strip'
import type { TabArt, TabMotion, TabStyle } from './tab'

const windows = atom({ plugin: 'usage-bar', key: 'windows' } as const, [])
const modelLimits = atom({ plugin: 'usage-bar', key: 'modelLimits' } as const, null)
const now = atom({ plugin: 'usage-bar', key: 'now' } as const, 0)
const readings = atom({ plugin: 'usage-bar', key: 'readings' } as const, [])
const family = atom({ plugin: 'usage-bar', key: 'family' } as const, null)
const familyOpen = atom({ plugin: 'usage-bar', key: 'familyOpen' } as const, false)
const mood = atom({ plugin: 'usage-bar', key: 'mood' } as const, null)
const fmOn = atom({ plugin: 'usage-bar', key: 'fmOn' } as const, false)
const scene = atom({ plugin: 'usage-bar', key: 'scene' } as const, 'glass')
const compact = atom({ plugin: 'usage-bar', key: 'compact' } as const, false)
// What the Glass mode counts: tokens and tool calls as the session's events report them, and what the engine totals itself.
// What moves while turns run: drawn on top of the totals and the readings, which count a turn at its end.
const LIVE_START: UsageBarLive = { turns: {}, usd: null, context: null }
const LEDGER_START: UsageBarLedger = { written: 0, read: 0, cacheRead: 0, cacheWritten: 0, tools: 0, usd: null, startedAt: 0, turns: 0, live: LIVE_START }
const ledger = atom({ plugin: 'usage-bar', key: 'ledger' } as const, null)
const ledgerOf = async ($: EngineInterface): Promise<UsageBarLedger> => ((await read($, ledger)) as UsageBarLedger | null) ?? LEDGER_START
const TOKEN_KINDS = [
  ['written', 'output_tokens'],
  ['read', 'input_tokens'],
  ['cacheRead', 'cache_read_input_tokens'],
  ['cacheWritten', 'cache_creation_input_tokens'],
] as const
const NO_TOKENS: UsageBarRunning = { written: 0, read: 0, cacheRead: 0, cacheWritten: 0 }
/** One response's or one turn's usage as the four kinds the ledger keeps; what is not a number counts as 0. */
const tokensOf = (usage: unknown): UsageBarRunning => {
  const u = (usage && typeof usage === 'object' ? usage : {}) as Record<string, unknown>
  const out = { ...NO_TOKENS }
  for (const [kind, field] of TOKEN_KINDS) out[kind] = typeof u[field] === 'number' && Number.isFinite(u[field]) ? (u[field] as number) : 0
  return out
}
const addTokens = <T extends UsageBarRunning>(to: T, more: UsageBarRunning): T => {
  const out = { ...to }
  for (const [kind] of TOKEN_KINDS) out[kind] = to[kind] + more[kind]
  return out
}

// ---------- the project tab ----------
// Which project the session is in, read again at the session's start, around each turn and on the 30 s clock,
// so a branch switched in a shell shows within a turn. A change stamps `projectSince`, and the tab plays its
// arrival for ARRIVAL_MS after, timed from that stamp, so a redraw meanwhile carries on where it stood; a
// redraw once it is over drops the motion.
const project = atom({ plugin: 'usage-bar', key: 'project' } as const, null)
const projectSince = atom({ plugin: 'usage-bar', key: 'projectSince' } as const, 0)
const syncProject = async ($: EngineInterface) => {
  const found = await detectProject($)
  if (!found || sameProject(found, (await read($, project)) as UsageBarProject | null)) return
  await update($, project, () => found)
  await update($, projectSince, () => Date.now())
  $.clock.after(ARRIVAL_MS + 50, () => void update($, now, () => Date.now()))
}
// The update notice (update.ts keeps it): the scan reads state through an atom of this file.
const notice = atom({ plugin: 'usage-bar', key: 'notice' } as const, null)
const projectOf = async ($: EngineInterface) => (await read($, project)) as UsageBarProject | null
const motionOf = async ($: EngineInterface, busy: boolean): Promise<TabMotion> => {
  const at = Date.now()
  return { elapsed: at - (await read($, projectSince)), now: at, busy }
}
/**
 * A transparent drawing that only takes room: the taller zone above a lowered card, the gap that keeps the rail's buttons on it.
 * Every drawing needs an `alt`: the desktop app drops one with an empty `alt`, and the room it held with it.
 */
/** The project's monogram, as the tab draws it, for Classic's strip, where the name and branch are the app's text. */
const monogramSvg = (name: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" rx="4" fill="${hexOf(name)}"/><text x="8" y="11" text-anchor="middle" font-family="-apple-system,system-ui,sans-serif" font-size="8.5" font-weight="800" fill="#000">${esc(monogram(name))}</text></svg>`
const gap = (width: number, height: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="#000" fill-opacity="0"/></svg>`

// ---------- the modes ----------
// The band draws one of the card modes or the classic meters. The mode button
// opens a picker of them, in this order; the choice is shared by every session
// through the store.
const GLASS = 'glass'
const CLUSTER = 'cluster'
const TUNER = 'tuner'
const BOARD = 'board'
const CLASSIC = 'classic'
const VU = 'vu'
const NIXIE = 'nixie'
const COCKPIT = 'cockpit'
const LCD = 'lcd'
const PANEL = 'panel'
const SCENES = [GLASS, CLUSTER, TUNER, BOARD, CLASSIC, VU, NIXIE, COCKPIT, LCD, PANEL] as const
type Scene = (typeof SCENES)[number]
/** The control's face in each mode, a glyph of its own, and the mode's name. */
const SCENE_GLYPH: Record<Scene, string> = { glass: '◐', cluster: '◒', tuner: '◓', board: '▦', classic: '◑', vu: '◠', nixie: '◍', cockpit: '△', lcd: '▤', panel: '◎' }
const SCENE_NAME: Record<Scene, string> = { glass: 'Glass', cluster: 'Cluster', tuner: 'Tuner', board: 'Board', classic: 'Classic', vu: 'VU', nixie: 'Nixie', cockpit: 'Cockpit', lcd: 'LCD', panel: 'Panel' }
const SCENE_STORE = 'scene'
const isScene = (v: unknown): v is Scene => SCENES.some(s => s === v)
/** The mode in force: anything else, such as a scene an earlier version stored, reads as Glass. */
const modeOf = (v: unknown): Scene => (isScene(v) ? v : GLASS)

const chooseScene = async ($: EngineInterface, to: Scene) => {
  await update($, scene, () => to)
  await update($, picking, () => 0)
  await $.store.set(SCENE_STORE, to).catch(() => undefined)
}

// The picker: the mode button turns the card into the modes' names, and pressing one switches to it. It closes
// on a choice, on the mode button again, or after a while untouched; Escape never reaches a band. Kept to the
// session where it was opened.
const picking = atom({ plugin: 'usage-bar', key: 'picking' } as const, 0)
const PICK_MS = 10_000
const isPicking = (since: number, at: number) => since > 0 && at - since < PICK_MS
const togglePicker = async ($: EngineInterface) => {
  const at = Date.now()
  const open = !isPicking(await read($, picking), at)
  await update($, picking, () => (open ? at : 0))
  if (open) $.clock.after(PICK_MS + 50, () => void update($, now, () => Date.now()))
}

// What another session chose, picked up here within a poll.
const pollScene = async ($: EngineInterface) => {
  const stored = await $.store.get(SCENE_STORE).catch(() => undefined)
  if (isScene(stored) && stored !== (await read($, scene))) await update($, scene, () => stored)
}

// The compact view: one switch for every mode and every session, kept as the mode is. The toggle key is the rail's
// last in the full card (⊖, to the strip) and the row's last in the strip (⊕, back to the full card): the same
// corner in both. The picker opens at full height from a strip, and the strip comes back once it closes.
const COMPACT_STORE = 'compact'
const toggleCompact = async ($: EngineInterface) => {
  const to = !(await read($, compact))
  await update($, compact, () => to)
  await $.store.set(COMPACT_STORE, to).catch(() => undefined)
}
const pollCompact = async ($: EngineInterface) => {
  const stored = await $.store.get(COMPACT_STORE).catch(() => undefined)
  if (typeof stored === 'boolean' && stored !== (await read($, compact))) await update($, compact, () => stored)
}
/**
 * The px above a strip's key row, from the top of the strip's drawings: the row is laid from there, not centred in
 * the zone, where a row taller than the zone spilled out and scrolled the band. A key's glyph stands about 10 px
 * under its Button's top (the rail's rows are 19.5 px apart), and the strip's middle is STRIP_TOP + 21.5 down.
 */
const KEY_TOP = 18

// The band's width is given in cells of the code font, not in pixels, and the
// font's advance is not known here. So the card is drawn for the widest the
// pane could be and cropped by it, while everything that matters is placed
// within the narrowest it could be. The limits plate is a drawing of its own,
// at its exact size, pinned to the card's right end.
//
// The art is laid behind the band's content and reaches past the card's own
// padding on every side (BLEED, in cells), where the card crops it: the whole
// card is the drawing, with no margin of the app's around it.
const BLEED_X = 2
const BLEED_Y = 1
// Cells from the content's right edge at which the art stops; the plate, at least 128 px wide with its rail, covers that.
const SCENE_STOP = 8
// The rail's width in cells: what stands centred on the card is centred left of the rail.
const RAIL_CELLS = 4
const WIDEST_CELL = 8.8
// Measured in the desktop app: a 767 px card drew the narrow plate, so it was under 96 cells wide and a cell
// over 7.99 px. At 6.8 the card was taken for a fifth narrower than it is, and columns that fit were dropped.
const NARROWEST_CELL = 8
const stripShape = (bodyColumns: number) => {
  const cells = Math.max(20, bodyColumns + 5)
  // The plate carries the reset times once the pane has room for them.
  const wide = cells >= 96
  const plate = (wide ? 160 : 96) + RAIL
  // Drawn for the widest the pane could be, up to 2400 px; placed for the narrowest.
  const cols = clamp(Math.round((cells * WIDEST_CELL + 48) / 2), 150, 1200)
  const layout = clamp(Math.round((cells * NARROWEST_CELL - plate - 16) / 2), 56, cols)
  return { cols, layout, wide, narrow: cells * NARROWEST_CELL }
}

/** A card as the band lays it: the art behind, a plate at the right end and, in a mode that has one, a drawing centred between them. */
type Strip = {
  art: TabArt
  alt: string
  plate: { source: string; width: number; height: number }
  limits: string
  centre: { source: string; width: number; height: number; alt: string } | null
}
const strips = new Map<string, Strip>()
const stripFor = (key: string, draw: () => Strip): Strip => {
  let hit = strips.get(key)
  if (!hit) {
    hit = draw()
    if (strips.size >= 8) strips.delete(strips.keys().next().value as string)
    strips.set(key, hit)
  }
  return hit
}
const glassFor = (input: GlassInput): Strip =>
  stripFor(`${GLASS}${JSON.stringify(input)}`, () => ({ art: glassArt(input), alt: glassAlt(input), plate: glassPlate(input), limits: limitsAlt(input), centre: null }))
const clusterFor = (input: ClusterInput): Strip =>
  stripFor(`${CLUSTER}${JSON.stringify(input)}`, () => {
    const centre = clusterCentre(input)
    return {
      art: clusterArt(input),
      alt: clusterAlt(input),
      plate: clusterPlate(input),
      limits: clusterLimitsAlt(input),
      centre: centre ? { ...centre, alt: driveModeAlt(input) } : null,
    }
  })

const tunerFor = (input: TunerInput): Strip =>
  stripFor(`${TUNER}${JSON.stringify(input)}`, () => ({ art: tunerArt(input), alt: tunerAlt(input), plate: tunerPlate(input), limits: tunerLimitsAlt(input), centre: null }))
const boardFor = (input: BoardInput): Strip => {
  const draw = () => ({ art: boardArt(input), alt: boardAlt(input), plate: boardPlate(input), limits: boardLimitsAlt(input), centre: null })
  // A board that is turning is drawn anew on every redraw, so it is not kept: it would only push out the still ones.
  return input.flip ? draw() : stripFor(`${BOARD}${JSON.stringify(input)}`, draw)
}
/** An instrument mode's drawings, kept like the others': `name` keeps one mode's from another's. */
const instrumentFor = (name: string, input: InstrumentInput, d: { art: (i: InstrumentInput) => TabArt; alt: (i: InstrumentInput) => string; plate: (i: InstrumentInput) => Strip['plate']; limits: (i: InstrumentInput) => string }): Strip =>
  stripFor(`${name}${JSON.stringify(input)}`, () => ({ art: d.art(input), alt: d.alt(input), plate: d.plate(input), limits: d.limits(input), centre: null }))
const instrumentInput = (n: CardNumbers): InstrumentInput => ({
  width: n.shape.cols * 2,
  narrow: n.shape.narrow,
  wide: n.shape.wide,
  five: n.five,
  seven: n.seven,
  model: n.model,
  context: n.context,
  written: n.written,
  cache: n.cache,
  usd: n.usd,
  turns: n.turns,
  minutes: n.minutes,
  family: n.family,
})
const lcdFor = (input: LcdInput): Strip =>
  stripFor(`${LCD}${JSON.stringify(input)}`, () => ({ art: lcdArt(input), alt: lcdAlt(input), plate: lcdPlate(input), limits: lcdLimitsAlt(input), centre: null }))

/** What a card mode draws from: the card's shape, the limits, and the session's numbers. */
type CardNumbers = {
  shape: ReturnType<typeof stripShape>
  five: Gauge | null
  seven: Gauge | null
  model: { name: string; gauge: Gauge } | null
  context: { percent: number; tokens: number; window: number } | null
  written: number
  read: number
  cache: number | null
  usd: number | null
  turns: number
  tools: number
  minutes: number
  busy: boolean
  /** The rail shows the child-sessions button above the mode button. */
  family: boolean
  /** The Board's flaps that are turning over: what they showed before, and the ms since the change. */
  flip: BoardInput['flip']
}
const boardInput = (n: CardNumbers): BoardInput => ({
  width: n.shape.cols * 2,
  narrow: n.shape.narrow,
  wide: n.shape.wide,
  five: n.five,
  seven: n.seven,
  model: n.model,
  context: n.context,
  written: n.written,
  cache: n.cache,
  usd: n.usd,
  turns: n.turns,
  tools: n.tools,
  minutes: n.minutes,
  flip: n.flip,
})
/**
 * What each session's Board last showed, the faces it turned from and when, so a change turns its flaps once.
 * Kept here, not in the plugin's state: the engine refuses a state write while the band draws.
 */
const boards = new Map<string, UsageBarFlaps>()
/**
 * Where the Board's flaps stand: when what they show differs from what was kept, the change is kept with the
 * faces it turns from, and the band draws again once the turn is over, to draw them still. A Board that comes
 * into view starts still; `forgetBoard` drops what was kept when another mode is drawn.
 */
const flipOf = async ($: EngineInterface, n: CardNumbers): Promise<BoardInput['flip']> => {
  const faces = boardFaces(boardInput(n))
  const key = await $.session.id()
  const kept = boards.get(key)
  const same = (a: Record<string, string>) => Object.keys(faces).length === Object.keys(a).length && Object.entries(faces).every(([k, v]) => a[k] === v)
  if (!kept) {
    boards.set(key, { faces, was: faces, since: 0 })
    return null
  }
  if (!same(kept.faces)) {
    boards.set(key, { faces, was: kept.faces, since: Date.now() })
    $.clock.after(FLIP_MS + 50, () => void update($, now, () => Date.now()))
  }
  const state = boards.get(key)!
  const elapsed = Date.now() - state.since
  return elapsed < FLIP_MS ? { was: state.was, elapsed } : null
}
const forgetBoard = async ($: EngineInterface) => {
  if (boards.size) boards.delete(await $.session.id())
}
/**
 * The modes that draw the card, each from the same numbers. A mode with no line here (Classic) draws the band its own way.
 * A new card mode is its drawing file, its line here, its name and glyph among the scenes above, and its look
 * under the project tab in `TAB_STYLE` (tab.ts).
 */
/** Each card mode's compact strip (strip.ts lays it out): a new card mode adds its line here too. */
const STRIPS: Partial<Record<Scene, StripDraw>> = { glass: glassStrip, cluster: clusterStrip, tuner: tunerStrip, board: boardStrip, vu: vuStrip, nixie: nixieStrip, cockpit: cockpitStrip, lcd: lcdStrip, panel: panelStrip }
const stripCards = new Map<string, StripCard>()
const stripOf = (mode: Scene, draw: StripDraw, input: StripInput): StripCard => {
  const key = `${mode}${JSON.stringify(input)}`
  let hit = stripCards.get(key)
  if (!hit) {
    hit = stripCard(draw, input)
    if (stripCards.size >= 8) stripCards.delete(stripCards.keys().next().value as string)
    stripCards.set(key, hit)
  }
  return hit
}
const CARDS: Partial<Record<Scene, (n: CardNumbers) => Strip>> = {
  glass: n =>
    glassFor({
      width: n.shape.cols * 2,
      seen: n.shape.layout * 2,
      wide: n.shape.wide,
      five: n.five,
      seven: n.seven,
      model: n.model,
      context: n.context,
      written: n.written,
      read: n.read,
      cache: n.cache,
      usd: n.usd,
      turns: n.turns,
      tools: n.tools,
      minutes: n.minutes,
      busy: n.busy,
    }),
  cluster: n =>
    clusterFor({ width: n.shape.cols * 2, narrow: n.shape.narrow, five: n.five, seven: n.seven, model: n.model, context: n.context, written: n.written, usd: n.usd, turns: n.turns, minutes: n.minutes }),
  tuner: n =>
    tunerFor({
      width: n.shape.cols * 2,
      narrow: n.shape.narrow,
      wide: n.shape.wide,
      five: n.five,
      seven: n.seven,
      model: n.model,
      context: n.context,
      written: n.written,
      cache: n.cache,
      usd: n.usd,
      turns: n.turns,
      minutes: n.minutes,
    }),
  board: n => boardFor(boardInput(n)),
  vu: n => instrumentFor(VU, instrumentInput(n), { art: vuArt, alt: vuAlt, plate: vuPlate, limits: vuLimitsAlt }),
  nixie: n => instrumentFor(NIXIE, instrumentInput(n), { art: nixieArt, alt: nixieAlt, plate: nixiePlate, limits: nixieLimitsAlt }),
  panel: n => instrumentFor(PANEL, instrumentInput(n), { art: panelArt, alt: panelAlt, plate: panelPlate, limits: panelLimitsAlt }),
  cockpit: n => instrumentFor(COCKPIT, instrumentInput(n), { art: cockpitArt, alt: cockpitAlt, plate: cockpitPlate, limits: cockpitLimitsAlt }),
  lcd: n =>
    lcdFor({ width: n.shape.cols * 2, narrow: n.shape.narrow, wide: n.shape.wide, five: n.five, seven: n.seven, model: n.model, context: n.context, cache: n.cache, usd: n.usd, turns: n.turns, minutes: n.minutes }),
}

const HOUR = 3_600_000
const WINDOW_MS: Record<string, number> = {
  five_hour: 5 * HOUR,
  seven_day: 7 * 24 * HOUR,
  seven_day_opus: 7 * 24 * HOUR,
  seven_day_sonnet: 7 * 24 * HOUR,
}
const ORDER = ['five_hour', 'seven_day', 'seven_day_opus', 'seven_day_sonnet']

// ---------- formatting ----------

const label = (kind: string) =>
  kind === 'five_hour'
    ? '5h'
    : kind === 'seven_day'
      ? '7d'
      : kind.startsWith('seven_day_')
        ? `7d ${kind.slice('seven_day_'.length).replace(/_/g, ' ')}`
        : kind === 'spend_limit'
          ? 'spend'
          : kind.replace(/_/g, ' ')

const fmtLeft = (ms: number) => {
  if (ms <= 0) return 'now'
  const mins = Math.ceil(ms / 60_000)
  const d = Math.floor(mins / 1440)
  const h = Math.floor((mins % 1440) / 60)
  const m = mins % 60
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

type Row = {
  kind: string
  label: string
  percent: number
  /** Share of the window already elapsed, 0..1; null when unknown. */
  pace: number | null
  left: string | null
  level: 'ok' | 'ahead' | 'high'
}

const toRow = (w: UsageBarWindow, at: number): Row => {
  const resetsAt = w.resetsAt ? Date.parse(w.resetsAt) : NaN
  const length = WINDOW_MS[w.kind] ?? (w.kind.startsWith('seven_day') ? WINDOW_MS.seven_day : undefined)
  const hasReset = Number.isFinite(resetsAt)
  const pace = hasReset && length ? clamp(1 - (resetsAt - at) / length, 0, 1) : null
  const level =
    w.percentUsed >= 90 ? 'high' : pace !== null && w.percentUsed > pace * 100 + 10 ? 'ahead' : 'ok'
  return {
    kind: w.kind,
    label: label(w.kind),
    percent: Math.round(w.percentUsed),
    pace,
    left: hasReset ? fmtLeft(resetsAt - at) : null,
    level,
  }
}

const sortWindows = (list: readonly SessionRateLimit[]): UsageBarWindow[] =>
  [...list]
    .map(w => ({ kind: w.kind, percentUsed: w.percentUsed, resetsAt: w.resetsAt }))
    .sort((a, b) => {
      const ia = ORDER.indexOf(a.kind)
      const ib = ORDER.indexOf(b.kind)
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
    })

// ---------- drawing ----------
// Box and Text on the terminal; on the desktop, one Svg per usage figure and
// the app's own Box and Text for the child sessions. Everything stays neutral
// until it needs attention: a limit turns yellow when it runs more than 10
// points ahead of its pace and red at 90%, a child asking you turns amber.

type Seg = { text: string; kind: 'fill' | 'rest' | 'tick' }

const barSegments = (row: Row, cells = 10): Seg[] => {
  const filled = Math.round((clamp(row.percent, 0, 100) / 100) * cells)
  const tickAt = row.pace === null ? -1 : Math.min(cells - 1, Math.floor(row.pace * cells))
  const segs: Seg[] = []
  for (let i = 0; i < cells; i++) {
    const kind = i === tickAt ? 'tick' : i < filled ? 'fill' : 'rest'
    const ch = kind === 'tick' ? '┃' : kind === 'fill' ? '█' : '░'
    const last = segs[segs.length - 1]
    if (last && last.kind === kind) last.text += ch
    else segs.push({ text: ch, kind })
  }
  return segs
}

const fillColor = (row: Row) => (row.level === 'high' ? 'red' : row.level === 'ahead' ? 'yellow' : undefined)

// ---------- context forecast ----------
// Adapted from token-weather (anthropics/claude-code-playground, Apache-2.0):
// the context window's fill as a weather word, with a chart of recent turns.

const HISTORY = 12
const BARS = '▁▂▃▄▅▆▇█'
const FORECAST = [
  { upTo: 25, icon: '☀', word: 'Clear', level: 'ok' },
  { upTo: 50, icon: '☁', word: 'Cloudy', level: 'ok' },
  { upTo: 75, icon: '☂', word: 'Showers', level: 'ok' },
  { upTo: 90, icon: '☇', word: 'Storm', level: 'ahead' },
  { upTo: Infinity, icon: '↯', word: 'Compact soon', level: 'high' },
] as const

const FORECAST_COLOR = { ok: undefined, ahead: 'yellow', high: 'red' } as const

const forecastFor = (percent: number) =>
  FORECAST.find(band => percent < band.upTo) ?? FORECAST[FORECAST.length - 1]!

const short = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`
    : n >= 1_000
      ? `${(n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1)}k`
      : String(n)

// Bars scale to the busiest reading shown, so growth shows at any fill level.
const chart = (list: readonly UsageBarReading[]) => {
  const top = Math.max(...list.map(r => r.tokens), 1)
  return list
    .map(r => BARS[Math.min(BARS.length - 1, Math.floor((r.tokens / top) * (BARS.length - 1)))])
    .join('')
}

const trendWord = (list: readonly UsageBarReading[]) => {
  const last = list[list.length - 1]
  const prev = list[list.length - 2]
  if (!last || !prev) return ''
  const delta = last.tokens - prev.tokens
  return delta > 0 ? `▲ +${short(delta)} last turn` : delta < 0 ? `▼ ${short(-delta)} last turn` : 'steady'
}

// ---------- desktop usage line (one Svg per figure) ----------
// Drawn like the app's own status text under the prompt: no fills, values in
// primary text, the rest muted, short meters. Each figure is its own Svg so
// the band's row wraps between figures; the space after one is drawn inside
// it, transparent. The weather word shows from Storm up; below that the icon
// carries it (and the alt text names it).
//
// Motion: only what is alive moves (the Claude spark while something works),
// and a value that changes moves once (the number rolls, the meter eases, the
// newest turn's bar grows). The host animates an Svg only when it is
// `isInteractive` (its own sandboxed frame), so a figure asks for that only
// while it moves. Reduced motion holds every figure still.

const FONT = '-apple-system, system-ui, "Segoe UI", Roboto, sans-serif'
const FS = 12
const SVG_H = 22
const MID = SVG_H / 2
const ICON = 12
const METER_W = 80
const SPARK_BAR = 2
const SPARK_STEP = 3
const GAP = 5
const GAP_GROUP = 15
const MOTION_MS = 2_500

// The app's colours, light then dark. Light is the claude.ai theme (text-100,
// text-500, border, warning-100, danger-100, clay); dark is sampled from the
// Claude Code window, with warning-000, danger-000 and clay. The desktop app
// sets Chromium's color scheme from its own theme setting, so
// `prefers-color-scheme` inside each Svg follows the app's theme.
const PALETTE = {
  ink: ['#141413', '#e9e9e9'],
  muted: ['#73726c', '#9a9a9a'],
  faint: ['#a3a29b', '#666666'],
  track: ['rgba(31,30,29,.13)', 'rgba(255,255,255,.14)'],
  pace: ['rgba(31,30,29,.2)', 'rgba(255,255,255,.22)'],
  mark: ['#141413', '#f2f2f2'],
  band: ['#f0eee6', '#212121'],
  warn: ['#875a08', '#da9e25'],
  bad: ['#b53333', '#fe8181'],
  clay: ['#c6613f', '#d97757'],
} as const satisfies Record<string, readonly [string, string]>

type Tone = keyof typeof PALETTE

const LEVEL_TONE: Record<Row['level'], Tone | null> = { ok: null, ahead: 'warn', high: 'bad' }

// Keyframes by name, added to a figure that uses them. Reduced motion stops
// them all; each one's resting frame is its final state.
const MOTION: Record<string, string> = {
  roll: '.ro{animation:ro .38s cubic-bezier(.22,.61,.36,1) both}.ri{animation:ri .38s cubic-bezier(.22,.61,.36,1) both}@keyframes ro{to{transform:translateY(-9px);opacity:0}}@keyframes ri{from{transform:translateY(9px);opacity:0}}',
  ease: '.ez{transform-box:fill-box;transform-origin:left center;animation:ez .7s cubic-bezier(.22,.61,.36,1) both}@keyframes ez{from{transform:scaleX(var(--from))}}',
  grow: '.gr{transform-box:fill-box;transform-origin:50% 100%;animation:gr .5s cubic-bezier(.22,.61,.36,1) both}@keyframes gr{from{transform:scaleY(0)}}',
}
const REDUCED = '@media (prefers-reduced-motion: reduce){*{animation:none!important}.ro{display:none}}'

// A figure's stylesheet: the tokens it uses as fill (`f-`) and stroke (`s-`)
// classes, light first, then dark under the media query, then its motion.
const styleFor = (fills: ReadonlySet<Tone>, strokes: ReadonlySet<Tone>, motion: ReadonlySet<string>) => {
  const rules = (i: 0 | 1) =>
    [...[...fills].map(k => `.f-${k}{fill:${PALETTE[k][i]}}`), ...[...strokes].map(k => `.s-${k}{stroke:${PALETTE[k][i]}}`)].join('')
  const moving = motion.size ? `${[...motion].map(m => MOTION[m] ?? '').join('')}${REDUCED}` : ''
  return `<style>${rules(0)}@media (prefers-color-scheme: dark){${rules(1)}}${moving}</style>`
}

const ICONS: Record<string, string> = {
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  Clear:
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  Cloudy: '<path d="M7 19h10a4.5 4.5 0 0 0 .6-8.96A6 6 0 0 0 6.2 10.9 4 4 0 0 0 7 19z"/>',
  Showers:
    '<path d="M7 15h10a4 4 0 0 0 .5-7.96A5.5 5.5 0 0 0 6.6 8.4 3.6 3.6 0 0 0 7 15z"/><path d="M8 18v2M12 18v2M16 18v2"/>',
  Storm: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  'Compact soon':
    '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

type Part =
  | { type: 'icon'; name: string; color: Tone; size?: number }
  | { type: 'text'; text: string; color: Tone; bold?: boolean; from?: string }
  | { type: 'meter'; percent: number; pace: number | null; level: Row['level']; from?: number }
  | { type: 'spark'; values: number[]; color: Tone; grow?: boolean }
  | { type: 'gap'; w: number }

const partWidth = (p: Part) => {
  switch (p.type) {
    case 'icon':
      return p.size ?? ICON
    case 'text':
      return Math.max(textWidth(p.text, p.bold === true), p.from === undefined ? 0 : textWidth(p.from, p.bold === true)) + 1
    case 'meter':
      return METER_W
    case 'spark':
      return Math.max(1, p.values.length) * SPARK_STEP - (SPARK_STEP - SPARK_BAR)
    case 'gap':
      return p.w
  }
}

type Used = { fills: Set<Tone>; strokes: Set<Tone>; motion: Set<string>; clips: string[] }

const newUsed = (): Used => ({ fills: new Set<Tone>(), strokes: new Set<Tone>(), motion: new Set<string>(), clips: [] })

const textAt = (text: string, x: number, color: Tone, bold: boolean | undefined, cls = '') =>
  `<text x="${x.toFixed(1)}" y="${MID}" dominant-baseline="central" class="f-${color}${cls ? ` ${cls}` : ''}"${bold ? ' font-weight="600"' : ''}>${esc(text)}</text>`

const drawPart = (p: Part, x: number, used: Used) => {
  switch (p.type) {
    case 'icon': {
      used.strokes.add(p.color)
      const size = p.size ?? ICON
      return `<g transform="translate(${x.toFixed(1)} ${MID - size / 2}) scale(${size / 24})" fill="none" class="s-${p.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[p.name] ?? ''}</g>`
    }
    case 'text': {
      used.fills.add(p.color)
      if (p.from === undefined || p.from === p.text) return textAt(p.text, x, p.color, p.bold)
      // The old value rolls up and out as the new one rolls in, clipped to the line.
      used.motion.add('roll')
      const id = `c${used.clips.length}`
      used.clips.push(`<clipPath id="${id}"><rect x="${x.toFixed(1)}" y="${MID - 8}" width="${partWidth(p).toFixed(1)}" height="16"/></clipPath>`)
      return `<g clip-path="url(#${id})">${textAt(p.from, x, p.color, p.bold, 'ro')}${textAt(p.text, x, p.color, p.bold, 'ri')}</g>`
    }
    case 'meter': {
      // Time as a shadow: the share of the window already passed is a soft
      // band, the usage a solid bar over it. Usage past the band runs ahead of
      // time, and only that overhang turns amber; at the cap all of it is red.
      // Right of the "now" mark is the time left until the reset.
      used.fills.add('track')
      const y = MID - 3
      const usedW = (clamp(p.percent, 0, 100) / 100) * METER_W
      const paceW = p.pace === null ? METER_W : clamp(p.pace, 0, 1) * METER_W
      const under = Math.min(usedW, paceW)
      const over = Math.max(0, usedW - paceW)
      const high = p.level === 'high'
      let shadow = ''
      if (p.pace !== null && paceW > 0) {
        used.fills.add('pace')
        shadow = `<rect x="${x.toFixed(1)}" y="${y}" width="${paceW.toFixed(1)}" height="6" rx="3" class="f-pace"/>`
      }
      const mainTone: Tone = high ? 'bad' : 'ink'
      used.fills.add(mainTone)
      let bar = under > 0 ? `<rect x="${x.toFixed(1)}" y="${y + 1}" width="${Math.max(under, 2).toFixed(1)}" height="4" rx="2" class="f-${mainTone}"${high ? '' : ' opacity=".85"'}/>` : ''
      if (over > 0) {
        const overTone: Tone = high ? 'bad' : 'warn'
        used.fills.add(overTone)
        const from = Math.max(0, paceW - 2)
        bar += `<rect x="${(x + from).toFixed(1)}" y="${y + 1}" width="${(usedW - from).toFixed(1)}" height="4" rx="2" class="f-${overTone}"/>`
      }
      if (bar && p.from !== undefined && p.from !== p.percent && p.percent > 0) {
        used.motion.add('ease')
        bar = `<g class="ez" style="--from:${(clamp(p.from, 0, 100) / clamp(p.percent, 1, 100)).toFixed(3)}">${bar}</g>`
      }
      // "Now": a slim upright mark where the time passed ends, above the bar and
      // cut out of it in the band's colour, so it reads over ink, amber or red.
      let nowMark = ''
      if (p.pace !== null) {
        used.fills.add('band').add('mark')
        const nx = x + clamp(paceW, 1, METER_W - 1)
        nowMark = `<rect x="${(nx - 1.5).toFixed(1)}" y="${y}" width="3" height="6" class="f-band"/><rect x="${(nx - 0.5).toFixed(1)}" y="${MID - 6}" width="1" height="12" rx=".5" class="f-mark"/>`
      }
      return `<rect x="${x.toFixed(1)}" y="${y}" width="${METER_W}" height="6" rx="3" class="f-track"/>${shadow}${bar}${nowMark}`
    }
    case 'spark': {
      // The latest turn in the figure's tone, the earlier ones as track, all
      // scaled to the busiest turn shown; a new turn's bar grows in.
      used.fills.add('track').add(p.color)
      if (p.grow) used.motion.add('grow')
      const top = Math.max(...p.values, 1)
      return p.values
        .map((v, i) => {
          const h = Math.max(1.5, (v / top) * 10)
          const last = i === p.values.length - 1
          const cls = `f-${last ? p.color : 'track'}${last && p.grow ? ' gr' : ''}`
          return `<rect x="${(x + i * SPARK_STEP).toFixed(1)}" y="${(MID + 5 - h).toFixed(1)}" width="${SPARK_BAR}" height="${h.toFixed(1)}" rx="1" class="${cls}"/>`
        })
        .join('')
    }
    case 'gap':
      return ''
  }
}

type Figure = { source: string; alt: string; width: number; height: number; animated: boolean }

const svgDoc = (width: number, height: number, used: Used, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family='${FONT}' font-size="${FS}" style="font-variant-numeric:tabular-nums">${styleFor(used.fills, used.strokes, used.motion)}${used.clips.length ? `<defs>${used.clips.join('')}</defs>` : ''}${body}</svg>`

const figure = (parts: Part[], alt: string, after: number): Figure => {
  const used = newUsed()
  let x = 0
  const body = parts
    .map(p => {
      const out = drawPart(p, x, used)
      x += partWidth(p)
      return out
    })
    .join('')
  // Text widths carry a pixel of slack each: they are measured, not read from the font here.
  const width = Math.ceil(x + after)
  return { source: svgDoc(width, SVG_H, used, body), alt, width, height: SVG_H, animated: used.motion.size > 0 }
}

// What the band last drew per figure, so a change rolls or eases once: the
// previous value for MOTION_MS after a change, else undefined.
const drawn = new Map<string, { value: string | number; prev?: string | number; at: number }>()
const changeOf = <T extends string | number>(key: string, value: T): T | undefined => {
  const last = drawn.get(key)
  if (!last) {
    drawn.set(key, { value, at: 0 })
    return undefined
  }
  if (last.value !== value) drawn.set(key, { value, prev: last.value, at: Date.now() })
  const cur = drawn.get(key)!
  return cur.prev !== undefined && Date.now() - cur.at < MOTION_MS ? (cur.prev as T) : undefined
}

const windowFigure = (row: Row, after: number) => {
  const tone = LEVEL_TONE[row.level]
  const from = changeOf(`window:${row.kind}`, row.percent)
  const parts: Part[] = [
    { type: 'text', text: row.label, color: tone ?? 'muted' },
    { type: 'gap', w: GAP },
    { type: 'meter', percent: row.percent, pace: row.pace, level: row.level, from },
    { type: 'gap', w: GAP },
    { type: 'text', text: `${row.percent}%`, color: tone ?? 'ink', bold: true, from: from === undefined ? undefined : `${from}%` },
  ]
  if (row.left) {
    parts.push(
      { type: 'gap', w: GAP },
      { type: 'icon', name: 'reset', color: 'muted', size: 11 },
      { type: 'gap', w: 3 },
      { type: 'text', text: row.left, color: 'muted' },
    )
  }
  const alt = `${row.label} ${row.percent}% used${row.left ? `, resets in ${row.left}` : ''}`
  return figure(parts, alt, after)
}

const weatherFigure = (history: readonly UsageBarReading[], after: number): Figure | null => {
  const latest = history[history.length - 1]
  if (!latest) return null
  const f = forecastFor(latest.percent)
  const tone = LEVEL_TONE[f.level]
  const from = changeOf('context', latest.percent)
  const grew = changeOf('context:tokens', latest.tokens) !== undefined
  const parts: Part[] = [
    { type: 'icon', name: f.word, color: tone ?? 'muted' },
    { type: 'gap', w: GAP },
  ]
  if (tone) parts.push({ type: 'text', text: f.word, color: tone }, { type: 'gap', w: GAP })
  parts.push(
    { type: 'spark', values: history.map(r => r.tokens), color: tone ?? 'muted', grow: grew },
    { type: 'gap', w: GAP },
    { type: 'text', text: `${latest.percent}%`, color: tone ?? 'ink', bold: true, from: from === undefined ? undefined : `${from}%` },
    { type: 'gap', w: GAP },
    { type: 'text', text: `${short(latest.tokens)}/${short(latest.window)}`, color: 'muted' },
  )
  const alt = `Context ${f.word}: ${latest.percent}% of the window, ${short(latest.tokens)} of ${short(latest.window)}`
  return figure(parts, alt, 0)
}

const desktopFigures = (rows: Row[], history: readonly UsageBarReading[], resets = true): Figure[] => {
  // Each figure carries the space after it, so the next one follows at the
  // same rhythm, or starts a row flush when it wraps.
  const weather = weatherFigure(history, GAP_GROUP)
  return [...rows.map(r => windowFigure(resets ? r : { ...r, left: null }, GAP_GROUP)), ...(weather ? [weather] : [])]
}

// ---------- marks for the family line and the list ----------
// The Claude spark: the frames the CLI's own spinner turns through while it
// works, forward then back, in the Claude clay colour. A child's mark is the moving spark while it works, an amber dot while it
// asks you, a muted dot while idle, an empty ring once its process ended.

const SPARK_FRAMES = ['·', '✢', '✳︎', '✶', '✻', '✽']
const SPARK_SEQ = [...SPARK_FRAMES, ...[...SPARK_FRAMES].reverse()]
const SPARK_MS = 120
const MARK = 14

type MarkKind = 'working' | 'needs' | 'idle' | 'stopped'

const mark = (kind: MarkKind, alt: string): Figure => {
  const used = newUsed()
  const c = MARK / 2
  const glyph = (ch: string, tone: Tone, cls = '', style = '') => {
    used.fills.add(tone)
    return `<text x="${c}" y="${c + 0.5}" text-anchor="middle" dominant-baseline="central" font-size="13" class="f-${tone}${cls ? ` ${cls}` : ''}"${style ? ` style="${style}"` : ''}>${ch}</text>`
  }
  let body: string
  let animated = false
  if (kind === 'working') {
    // One frame shows per step; reduced motion shows the still ✻ alone.
    const cycle = SPARK_SEQ.length * SPARK_MS
    const step = (100 / SPARK_SEQ.length).toFixed(3)
    body =
      `<style>.sf{opacity:0;animation:sf ${cycle}ms steps(1) infinite}@keyframes sf{0%{opacity:1}${step}%{opacity:0}}.still{opacity:0}@media (prefers-reduced-motion: reduce){.sf{animation:none}.still{opacity:1}}</style>` +
      SPARK_SEQ.map((ch, i) => glyph(ch, 'clay', 'sf', `animation-delay:${i * SPARK_MS}ms`)).join('') +
      glyph('✻', 'clay', 'still')
    animated = true
  } else if (kind === 'stopped') {
    used.strokes.add('faint')
    body = `<circle cx="${c}" cy="${c}" r="2.6" fill="none" class="s-faint" stroke-width="1.2"/>`
  } else {
    const tone: Tone = kind === 'needs' ? 'warn' : 'muted'
    used.fills.add(tone)
    body = `<circle cx="${c}" cy="${c}" r="3" class="f-${tone}"/>`
  }
  return { source: svgDoc(MARK, MARK, used, body), alt, width: MARK, height: MARK, animated }
}

const age = (since: number, at: number) => {
  const mins = Math.max(0, Math.round((at - since) / 60_000))
  return mins < 60 ? `${mins}m` : mins < 1440 ? `${Math.floor(mins / 60)}h` : `${Math.floor(mins / 1440)}d`
}

const liveIn = (c: UsageBarChild): boolean => c.state !== 'stopped' || c.children.some(liveIn)
const sizeOf = (c: UsageBarChild): number => 1 + c.children.reduce((n, k) => n + sizeOf(k), 0)

// Children with nothing live beneath them fold into one "finished" count.
const finishedOf = (list: readonly UsageBarChild[]): number =>
  list.reduce((n, c) => n + (liveIn(c) ? finishedOf(c.children) : sizeOf(c)), 0)

const STATE_WORD: Record<UsageBarChild['state'], string> = { working: 'working', needs: 'needs you', idle: 'idle', stopped: 'finished' }

// ---------- child sessions ----------
// The desktop app keeps one record per session (`spawnedFrom.sessionId` names
// the session that started it, `postTurnSummary` its last turn), and every
// running session writes ~/.claude/sessions/<pid>.json with its live status.
// Neither is a mod API: when they cannot be read, or a field is missing, the
// family line stays hidden rather than showing a wrong state.

type AppRecord = {
  title: string
  parent: string | null
  archived: boolean
  detail: string
  needs: string
  activity: number
  mtime: number
}
type LiveSession = { cli: string; cwd: string; status: string; waitingFor: string; since: number; pid: number }

const POLL_MS = 5_000
const MAX_DEPTH = 6
const RANK: Record<UsageBarChild['state'], number> = { needs: 0, working: 1, idle: 2, stopped: 3 }

// Per process: this session's id in the app, and where the app keeps records.
const known = { home: '', host: '', store: '' }
const records = new Map<string, AppRecord>()
let polling = false

const text = (v: unknown) => (typeof v === 'string' ? v : '')
const parse = (raw: string): Record<string, unknown> | null => {
  try {
    const v: unknown = JSON.parse(raw)
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}
const capital = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s)

const readLive = async ($: EngineInterface) => {
  const dir = `${known.home}/.claude/sessions`
  const out = new Map<string, LiveSession>()
  for (const entry of await $.fs.list(dir)) {
    if (entry.kind !== 'file' || !entry.name.endsWith('.json')) continue
    const j = parse(await $.fs.read(`${dir}/${entry.name}`).catch(() => ''))
    const host = text(j?.hostSessionId)
    if (!j || !host) continue
    out.set(host, {
      cli: text(j.sessionId),
      cwd: text(j.cwd),
      status: text(j.status),
      waitingFor: text(j.waitingFor),
      since: Number(j.statusUpdatedAt) || 0,
      pid: Number(j.pid) || 0,
    })
  }
  return out
}

// The app's records sit two folders down, under its data folder or a profile's.
const findStore = async ($: EngineInterface, host: string) => {
  const base = `${known.home}/Library/Application Support/Claude`
  const roots = [`${base}/claude-code-sessions`]
  for (const e of await $.fs.list(base).catch(() => [])) if (e.kind === 'dir') roots.push(`${base}/${e.name}/claude-code-sessions`)
  for (const root of roots) {
    if (!(await $.fs.exists(root).catch(() => false))) continue
    for (const a of await $.fs.list(root)) {
      if (a.kind !== 'dir') continue
      for (const b of await $.fs.list(`${root}/${a.name}`)) {
        const dir = `${root}/${a.name}/${b.name}`
        if (b.kind === 'dir' && (await $.fs.exists(`${dir}/${host}.json`))) return dir
      }
    }
  }
  return ''
}

// Reads only the records whose file changed since the last poll.
const syncRecords = async ($: EngineInterface) => {
  const seen = new Set<string>()
  for (const e of await $.fs.list(known.store)) {
    if (e.kind !== 'file' || !e.name.startsWith('local_') || !e.name.endsWith('.json')) continue
    const id = e.name.slice(0, -'.json'.length)
    seen.add(id)
    if (records.get(id)?.mtime === e.mtimeMs) continue
    const j = parse(await $.fs.read(`${known.store}/${e.name}`).catch(() => ''))
    if (!j) continue
    const spawned = (j.spawnedFrom ?? {}) as Record<string, unknown>
    const summary = (j.postTurnSummary ?? {}) as Record<string, unknown>
    records.set(id, {
      title: text(j.title) || 'Untitled',
      parent: text(spawned.sessionId) || null,
      archived: j.isArchived === true,
      detail: text(summary.status_detail),
      needs: text(summary.needs_action),
      activity: Number(j.lastActivityAt) || 0,
      mtime: e.mtimeMs,
    })
  }
  for (const id of records.keys()) if (!seen.has(id)) records.delete(id)
}

// A session file can outlive a crashed process; `ps` names the live ones.
const alivePids = async ($: EngineInterface, pids: number[]) => {
  if (!pids.length) return new Set<number>()
  const { stdout } = await $.process.run(['ps', '-o', 'pid=', '-p', pids.join(',')])
  return new Set(stdout.split(/\s+/).filter(Boolean).map(Number))
}

// A working child's latest step: its newest progress line or tool
// description, from the end of its transcript (which can pass the 4 MiB a
// read takes, so `tail` reads the last 64 KiB).
const latestStep = async ($: EngineInterface, live: LiveSession) => {
  const path = `${known.home}/.claude/projects/${live.cwd.replace(/[^a-zA-Z0-9]/g, '-')}/${live.cli}.jsonl`
  const { stdout } = await $.process.run(['tail', '-c', '65536', path])
  for (const line of stdout.split('\n').slice(1).reverse()) {
    const j = parse(line)
    const content = (j?.message as { content?: unknown } | undefined)?.content
    if (j?.type !== 'assistant' || !Array.isArray(content)) continue
    for (const block of [...(content as Record<string, unknown>[])].reverse()) {
      const said =
        block.type === 'text' ? text(block.text) : block.type === 'tool_use' ? text((block.input as Record<string, unknown> | undefined)?.description) : ''
      // First line, without Markdown marks or a leading form of address.
      const first = (said.trim().split('\n')[0] ?? '').replace(/[*`_#>]/g, '').replace(/^[A-Z][a-z]+, /, '').trim()
      if (first) return capital(first.length > 160 ? `${first.slice(0, 159)}…` : first)
    }
  }
  return ''
}

const sortChildren = (list: UsageBarChild[]) => list.sort((a, b) => RANK[a.state] - RANK[b.state] || b.since - a.since)

const buildFamily = async (
  $: EngineInterface,
  live: ReadonlyMap<string, LiveSession>,
  alive: ReadonlySet<number>,
): Promise<UsageBarFamily | null> => {
  const kids = new Map<string, string[]>()
  for (const [id, r] of records) if (r.parent && !r.archived) kids.set(r.parent, [...(kids.get(r.parent) ?? []), id])
  const top = kids.get(known.host) ?? []
  if (!top.length) return null
  const counts = { working: 0, needs: 0, idle: 0 }
  const node = async (id: string, depth: number): Promise<UsageBarChild> => {
    const r = records.get(id)!
    const l = live.get(id)
    const running = l !== undefined && alive.has(l.pid)
    // Needs you only while a question or permission prompt is open in it: the
    // app's after-turn summary also says "blocked" when the child handed its
    // work back, or asks for something in another session.
    const waiting = running && l.status === 'waiting'
    const state: UsageBarChild['state'] = running && l.status === 'busy' ? 'working' : waiting ? 'needs' : running ? 'idle' : 'stopped'
    counts[state === 'working' ? 'working' : state === 'needs' ? 'needs' : 'idle'] += 1
    const doing =
      state === 'working'
        ? (await latestStep($, l!).catch(() => '')) || r.detail
        : state === 'needs'
          ? r.needs || capital(l!.waitingFor) || r.detail
          : r.detail
    const since = state === 'working' || waiting ? l!.since : r.activity
    const children = depth < MAX_DEPTH ? await Promise.all((kids.get(id) ?? []).map(k => node(k, depth + 1))) : []
    return { id, title: r.title, state, doing, since, children: sortChildren(children) }
  }
  const children = sortChildren(await Promise.all(top.map(k => node(k, 1))))
  return { children, ...counts }
}

const pollFamily = async ($: EngineInterface) => {
  if (polling || known.store === '-') return
  polling = true
  try {
    known.home ||= (await $.env.get('HOME')) ?? ''
    const live = await readLive($)
    if (!known.host) {
      const me = await $.session.id()
      known.host = [...live].find(([, l]) => l.cli === me)?.[0] ?? ''
      if (!known.host) return
    }
    // '-': no app records on this machine (a plain terminal, another OS); stop looking.
    known.store ||= (await findStore($, known.host)) || '-'
    if (known.store === '-') return
    await syncRecords($)
    const hasKids = [...records.values()].some(r => r.parent === known.host && !r.archived)
    const pids = [...live.values()].map(l => l.pid).filter(Boolean)
    const alive = hasKids ? await alivePids($, pids).catch(() => new Set(pids)) : new Set<number>()
    const next = hasKids ? await buildFamily($, live, alive) : null
    if (JSON.stringify(await read($, family)) !== JSON.stringify(next)) await update($, family, () => next)
  } catch {
    // Keep the last family; the next poll tries again.
  } finally {
    polling = false
  }
}

// ---------- Clawd ----------
// The mascot as Claude Code 2.1.295 draws him: nine columns by three rows of
// block characters, body `clawd_body` rgb(215,119,87), eyes cut out on
// `clawd_background` black. His eyes, arms, feet and turn-around frames are
// the CLI's own glyph tables; a quadrant of a cell is one 1 × 2 pixel, as a
// terminal cell is twice as tall as it is wide. Props and emotes are square
// pixels on the same grid. He is drawn at exactly two screen pixels per unit,
// so he stays sharp at any display scale.
//
// What he does follows what the session does (the tool it runs and on what
// kind of file, how a turn ends, children waiting, limits, context, idle
// time), so the same rules hold for any project. A behaviour is a loop of
// poses sampled at 10 frames a second and compiled into one Svg whose
// frames take turns through CSS steps: no script runs in it.

const CLAWD_ARMS = {
  down: [' ▐', '', '▝▜', '█▀'],
  up: ['▗▟', '▄', ' ▜', '█▘'],
  'one-up': [' ▐', '▄', '▝▜', '█▘'],
} as const
type Arms = keyof typeof CLAWD_ARMS
const CLAWD_EYES = {
  open: [['▛███▛█', false]],
  left: [['▟███▟█', false]],
  right: [['█▟███▟', false]],
  closed: [['▂', true], ['███', false], ['▂', true], ['█', false]],
  wink: [['▛███', false], ['▂', true], ['█', false]],
} as const
type Eyes = keyof typeof CLAWD_EYES
const CLAWD_FEET = { both: ' ▝▝   ▝▝ ', left: ' ▝▝      ', right: '      ▝▝ ' } as const
type Feet = keyof typeof CLAWD_FEET
// Turn-around frames: the row's glyphs and, for the two body rows, the
// columns the eye background spans.
const CLAWD_FACING = {
  'right-30': [['  █▛██▛▌ ', 2, 7], [' ▝█████▛ ', 2, 7], ['  ▘▘  ▘▘ ', 0, 0]],
  edge: [['   ▐██   ', 4, 6], ['   ▐██   ', 4, 6], ['   ▝ ▝   ', 0, 0]],
  back: [[' ▐██████ ', 2, 8], ['▝▜██████▀', 2, 7], [' ▝▝   ▝▝ ', 0, 0]],
} as const
type Facing = keyof typeof CLAWD_FACING
const QUADRANTS: Record<string, readonly number[]> = {
  ' ': [0, 0, 0, 0], '█': [1, 1, 1, 1], '▐': [0, 1, 0, 1], '▌': [1, 0, 1, 0], '▀': [1, 1, 0, 0], '▄': [0, 0, 1, 1],
  '▛': [1, 1, 1, 0], '▜': [1, 1, 0, 1], '▙': [1, 0, 1, 1], '▟': [0, 1, 1, 1], '▝': [0, 1, 0, 0], '▘': [1, 0, 0, 0],
  '▗': [0, 0, 0, 1], '▖': [0, 0, 1, 0],
}

// Props and emotes: '#' outline, 'w' paper, 's' screen, 'l' rule, 'o' clay,
// 'a' amber, 'b' blue, 'g' glass, 'h' wood.
const PROPS: Record<string, readonly string[]> = {
  laptop: ['###########', '#sssssssss#', '#swwwssoss#', '#ssoobbbss#', '#swwssssss#', '#sssssssss#', '###########', '.#########.', '###########'],
  laptop2: ['###########', '#sssssssss#', '#swwwssoss#', '#ssoobbbss#', '#swwsoobbs#', '#sswssssss#', '###########', '.#########.', '###########'],
  book: ['.###..###.', '#www##www#', '#wll##wll#', '#www##www#', '#wll##wll#', '#www##www#', '.########.'],
  book2: ['.###..###.', '#www##ww#.', '#wll##wl#.', '#www##ww#.', '#wll##w#..', '#www###...', '.######...'],
  lens: ['..####...', '.#gggg#..', '#gg..gg#.', '#g.ww.g#.', '#gg..gg#.', '.#gggg#..', '..####h..', '......hh.', '.......hh'],
  palette: ['..######..', '.#owwaaw#.', '#wwwwwwbb#', '#ww##wwww#', '#wwwwwwww#', '.########.'],
  brush: ['....oo', '...oo.', '..##..', '.hh...', 'hh....', 'h.....'],
  pencil: ['.....oo', '....aao', '...aaa.', '..aaa..', '.aaa...', '#aa....', 's#.....'],
  paper: ['#########', '#wwwwwww#', '#wlllllw#', '#wwwwwww#', '#wlllwww#', '#wwwwwww#', '#########'],
  paper2: ['#########', '#wwwwwww#', '#wlllllw#', '#wwwwwww#', '#wllllww#', '#wwwwwww#', '#########'],
  term: ['############', '#oab########', '############', '#ssssssssss#', '#swssssssss#', '#sswsssssss#', '#swsswwssss#', '#ssssssssss#', '############'],
  term2: ['############', '#oab########', '############', '#ssssssssss#', '#swssssssss#', '#sswsssssss#', '#swssssssss#', '#ssssssssss#', '############'],
  browser: ['############', '#oab#llllll#', '############', '#wwwwwwwwww#', '#wbbbwwllww#', '#wbbbwwwwww#', '#wwwwwllllw#', '#wwwwwwwwww#', '############'],
  flag: ['#ooooo.', '#oooooo', '#ooooo.', '#......', '#......', '#......', '#......', '#......'],
  flag2: ['#oooooo', '#ooooo.', '#oooooo', '#......', '#......', '#......', '#......', '#......'],
  rocket: ['..#..', '.#w#.', '.#w#.', '.#o#.', '#####', '#.#.#', '.aaa.', '..a..'],
  rocket2: ['..#..', '.#w#.', '.#w#.', '.#o#.', '#####', '#.#.#', '.a.a.', '.aaa.'],
}
const EMOTES: Record<string, readonly string[]> = {
  dots1: ['o....'],
  dots2: ['o.o..'],
  dots3: ['o.o.o'],
  bang: ['a', 'a', 'a', '.', 'a'],
  q: ['.bb.', 'b..b', '...b', '..b.', '....', '..b.'],
  heart: ['oo.oo', 'ooooo', '.ooo.', '..o..'],
  z: ['####', '..#.', '.#..', '####'],
  zs: ['###', '.#.', '###'],
  spark: ['..a..', '..a..', 'aaaaa', '..a..', '..a..'],
  spark2: ['a...a', '.a.a.', '..a..', '.a.a.', 'a...a'],
  drop: ['.b.', 'bbb', 'bbb', '.b.'],
  note: ['..##', '..#.', '..#.', '###.', '##..'],
}
const BUBBLED = new Set(['dots1', 'dots2', 'dots3', 'bang', 'q', 'heart'])
const PIXEL_CLASS: Record<string, string> = { '#': 'k', w: 'w', s: 's', l: 'l', o: 'o', a: 'a', b: 'bl', g: 'g', h: 'h' }
// Light then dark, the app's tokens where it has them.
const CLAWD_PALETTE: Record<string, readonly [string, string]> = {
  cb: ['#d97757', '#d97757'],
  ce: ['#000000', '#000000'],
  k: ['#5f5e58', '#8f8f8f'],
  w: ['#ffffff', '#e9e9e9'],
  s: ['#2b2a27', '#121212'],
  l: ['#b8b6ad', '#6b6b6b'],
  o: ['#c6613f', '#d97757'],
  a: ['#c98a1d', '#da9e25'],
  bl: ['#3b74c7', '#6aa6e6'],
  g: ['#cfe1f5', '#3a5a7a'],
  h: ['#8a5a3c', '#a0694a'],
  bub: ['#ffffff', '#3a3a3a'],
}

// The stage is as tall as the two lines beside it: emotes sit to his left,
// props to his right, so he can be drawn at 3 screen pixels a unit.
const STAGE_W = 40
const STAGE_H = 14
const STAGE_SCALE = 3
const BODY_X = 8
const BODY_Y = 2
const PROP_X = 27
const FRAME_MS = 100

type Pose = {
  eyes?: Eyes
  arms?: Arms
  feet?: Feet
  facing?: Facing
  dy?: number
  prop?: readonly [string, number, number]
  prop2?: readonly [string, number, number]
  emote?: string | null
  emoteDy?: number
  emoteFaded?: boolean
  phones?: boolean
}

type Pixel = { x: number; y: number; w: number; h: number; c: string }

const quadPixels = (glyphs: string, col: number, row: number, mode: 'eyes' | 'lid' | null, ox: number, oy: number, out: Pixel[]) => {
  ;[...glyphs].forEach((ch, i) => {
    const x = ox + (col + i) * 2
    const y = oy + row * 4
    if (mode === 'lid') {
      out.push({ x, y, w: 2, h: 3, c: 'cb' }, { x, y: y + 3, w: 2, h: 1, c: 'ce' })
      return
    }
    if (mode === 'eyes') out.push({ x, y, w: 2, h: 4, c: 'ce' })
    const q = QUADRANTS[ch] ?? [0, 0, 0, 0]
    q.forEach((on, k) => {
      if (on) out.push({ x: x + (k % 2), y: y + (k > 1 ? 2 : 0), w: 1, h: 2, c: 'cb' })
    })
  })
}

const bodyPixels = (p: Pose, ox: number, oy: number, out: Pixel[]) => {
  if (p.facing) {
    CLAWD_FACING[p.facing].forEach(([glyphs, from, to], row) => {
      ;[...glyphs].forEach((ch, col) => quadPixels(ch, col, row, row < 2 && col >= from && col < to ? 'eyes' : null, ox, oy, out))
    })
    return
  }
  const arms = CLAWD_ARMS[p.arms ?? 'down']
  quadPixels('█████', 2, 1, 'eyes', ox, oy, out)
  quadPixels(CLAWD_FEET[p.feet ?? 'both'], 0, 2, null, ox, oy, out)
  let col = 2
  for (const [glyphs, lid] of CLAWD_EYES[p.eyes ?? 'open']) {
    quadPixels(glyphs, col, 0, lid ? 'lid' : 'eyes', ox, oy, out)
    col += [...glyphs].length
  }
  quadPixels(arms[0], 0, 0, null, ox, oy, out)
  quadPixels(arms[1], 8, 0, null, ox, oy, out)
  quadPixels(arms[2], 0, 1, null, ox, oy, out)
  quadPixels(arms[3], 7, 1, null, ox, oy, out)
}

const bitmapPixels = (rows: readonly string[], ox: number, oy: number, out: Pixel[]) =>
  rows.forEach((r, y) => [...r].forEach((ch, x) => PIXEL_CLASS[ch] && out.push({ x: ox + x, y: oy + y, w: 1, h: 1, c: PIXEL_CLASS[ch]! })))

const posePixels = (p: Pose): Pixel[] => {
  const out: Pixel[] = []
  const dy = p.dy ?? 0
  bodyPixels(p, BODY_X, BODY_Y + dy, out)
  // Headphones while Claude FM plays: a band over his head, a cup at each side.
  if (p.phones && !p.facing) {
    const top = BODY_Y + dy - 2
    out.push(
      { x: BODY_X + 3, y: top, w: 12, h: 1, c: 'k' },
      { x: BODY_X + 2, y: top + 1, w: 1, h: 2, c: 'k' },
      { x: BODY_X + 15, y: top + 1, w: 1, h: 2, c: 'k' },
      { x: BODY_X, y: top + 2, w: 3, h: 4, c: 's' },
      { x: BODY_X + 15, y: top + 2, w: 3, h: 4, c: 's' },
    )
  }
  if (p.prop) bitmapPixels(PROPS[p.prop[0]] ?? [], p.prop[1], p.prop[2], out)
  if (p.prop2) bitmapPixels(PROPS[p.prop2[0]] ?? [], p.prop2[1], p.prop2[2], out)
  if (p.emote) {
    const rows = EMOTES[p.emote] ?? []
    if (BUBBLED.has(p.emote)) {
      // A bubble at his left, its tail pointing at him.
      const w = (rows[0]?.length ?? 1) + 2
      const h = rows.length + 2
      const x = BODY_X - w - 1
      const top = 1
      out.push({ x, y: top, w, h, c: 'bub' }, { x: x + w, y: top + Math.floor(h / 2), w: 1, h: 1, c: 'bub' })
      bitmapPixels(rows, x + 1, top + 1, out)
    } else {
      bitmapPixels(rows, 1, 3 + (p.emoteDy ?? 0) + dy, out)
    }
  }
  return out
}

// One pose as Svg rects, runs of one colour on a row merged.
const poseSvg = (p: Pose) => {
  const px = posePixels(p)
  const faded = p.emoteFaded ? new Set(px.slice(-((EMOTES[p.emote ?? ''] ?? []).join('').replace(/\./g, '').length))) : null
  // Eye backgrounds first, under the body that cuts the eyes out of them;
  // then the rest by row, so runs of one colour merge.
  const under = (q: Pixel) => (q.c === 'ce' && q.h === 4 ? 0 : 1)
  const sorted = [...px].sort((a, b) => under(a) - under(b) || a.y - b.y || a.h - b.h || a.x - b.x)
  const merged: Pixel[] = []
  for (const q of sorted) {
    const last = merged[merged.length - 1]
    if (last && !faded?.has(q) && under(last) === under(q) && last.y === q.y && last.h === q.h && last.c === q.c && last.x + last.w === q.x) last.w += q.w
    else merged.push({ ...q })
  }
  return merged.map(q => `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" class="${q.c}"${faded?.has(q) ? ' opacity=".35"' : ''}/>`).join('')
}

// ---------- behaviours: a pose at time t (seconds), looping every `period` ----------

type Behaviour =
  | 'idle' | 'thinking' | 'coding' | 'focused' | 'reading' | 'research' | 'design' | 'writing' | 'terminal'
  | 'browser' | 'leading' | 'shipping' | 'happy' | 'proud' | 'worried' | 'alert' | 'tired' | 'asleep' | 'greeting' | 'listening'

const flip = (t: number, every: number) => Math.floor(t / every + 1e-6) % 2 === 1

const BEHAVIOURS: Record<Behaviour, { period: number; word: string; pose: (t: number) => Pose }> = {
  // Lively idle: blinks and glances, and now and then stretches, taps his
  // feet or turns round to look behind him.
  idle: {
    period: 24,
    word: 'idle',
    pose: t => {
      const p: Pose = { eyes: t % 4 < 0.15 ? 'closed' : t % 12 >= 8 && t % 12 < 9 ? 'left' : t % 12 >= 9 && t % 12 < 10 ? 'right' : 'open' }
      if (t >= 14 && t < 15.6) p.arms = 'up'
      if (t >= 18 && t < 20) p.feet = flip(t, 0.25) ? 'left' : 'right'
      if (t >= 21 && t < 23) p.facing = t < 21.3 || t >= 22.7 ? 'right-30' : t < 21.6 || t >= 22.4 ? 'edge' : 'back'
      return p
    },
  },
  thinking: { period: 3.6, word: 'thinking', pose: t => ({ eyes: flip(t, 0.9) ? 'left' : 'right', emote: ['dots1', 'dots2', 'dots3'][Math.floor(t / 0.4 + 1e-6) % 3] }) },
  coding: { period: 3.6, word: 'coding', pose: t => ({ eyes: 'right', arms: flip(t, 0.2) ? 'one-up' : 'down', prop: [flip(t, 0.6) ? 'laptop2' : 'laptop', PROP_X, 5] }) },
  focused: { period: 1.2, word: 'heads-down', pose: t => ({ facing: 'back', prop: [flip(t, 0.6) ? 'laptop2' : 'laptop', PROP_X, 5] }) },
  reading: { period: 7, word: 'reading', pose: t => ({ eyes: flip(t, 0.7) ? 'left' : 'right', arms: 'one-up', prop: [t % 7 < 0.4 ? 'book2' : 'book', PROP_X, 1] }) },
  research: { period: 4, word: 'researching', pose: t => ({ eyes: 'right', arms: 'one-up', prop: ['lens', PROP_X, flip(t, 0.5) ? 1 : 0], emote: t % 4 < 1 ? 'q' : null }) },
  design: { period: 2, word: 'designing', pose: t => ({ eyes: 'right', arms: flip(t, 0.5) ? 'one-up' : 'down', prop: ['palette', PROP_X + 3, 8], prop2: ['brush', PROP_X - 1, flip(t, 0.5) ? 2 : 0], emote: t % 2 < 0.5 ? 'spark2' : null }) },
  writing: { period: 2.4, word: 'writing', pose: t => ({ eyes: 'right', arms: flip(t, 0.3) ? 'one-up' : 'down', prop: [flip(t, 1.2) ? 'paper2' : 'paper', PROP_X + 2, 7], prop2: ['pencil', PROP_X + 5, flip(t, 0.3) ? 1 : 0] }) },
  terminal: { period: 1, word: 'at the terminal', pose: t => ({ eyes: 'right', feet: flip(t, 0.5) ? 'left' : 'both', prop: [flip(t, 0.5) ? 'term2' : 'term', PROP_X, 5] }) },
  browser: { period: 2.2, word: 'testing in the browser', pose: t => ({ eyes: flip(t, 1.1) ? 'right' : 'open', arms: 'one-up', prop: ['browser', PROP_X, 3] }) },
  leading: { period: 0.8, word: 'leading', pose: t => ({ eyes: 'open', arms: flip(t, 0.4) ? 'one-up' : 'down', prop: [flip(t, 0.4) ? 'flag2' : 'flag', PROP_X, flip(t, 0.4) ? 0 : 2] }) },
  shipping: {
    period: 2.4,
    word: 'shipping',
    pose: t => ({ eyes: 'right', arms: t > 0.6 ? 'up' : 'down', prop: [flip(t, 0.2) ? 'rocket2' : 'rocket', PROP_X + 5, Math.round(Math.max(-10, 6 - Math.max(0, t - 0.6) * 14))] }),
  },
  happy: { period: 2.4, word: 'happy', pose: t => ({ eyes: 'open', arms: 'up', dy: t < 0.2 || (t >= 0.4 && t < 0.6) ? -2 : 0, emote: flip(t, 0.3) ? 'spark' : 'spark2' }) },
  proud: { period: 3, word: 'proud', pose: t => ({ eyes: t < 0.3 ? 'wink' : 'open', arms: 'up', emote: 'heart' }) },
  worried: { period: 4.8, word: 'worried', pose: t => ({ eyes: t % 1.6 < 0.3 ? 'closed' : 'open', emote: 'drop', emoteDy: Math.floor(t / 0.4 + 1e-6) % 3 }) },
  alert: { period: 1.6, word: 'needs you', pose: t => ({ eyes: 'open', arms: 'up', dy: t < 0.2 ? -2 : 0, emote: t % 0.8 < 0.5 ? 'bang' : null }) },
  tired: { period: 6, word: 'tired', pose: t => ({ eyes: t % 3 < 1.3 ? 'closed' : 'open', emote: t < 2 ? 'drop' : null }) },
  asleep: { period: 2.4, word: 'asleep', pose: t => ({ eyes: 'closed', emote: t < 1.2 ? 'zs' : 'z', emoteDy: -Math.floor(t / 0.6 + 1e-6), emoteFaded: t >= 1.8 }) },
  // Idle with Claude FM on: he nods along, eyes half shut, a note drifting up.
  listening: {
    period: 2,
    word: 'listening to Claude FM',
    pose: t => ({ eyes: t % 2 < 1.2 ? 'closed' : 'open', dy: flip(t, 0.5) ? -1 : 0, feet: flip(t, 0.5) ? 'left' : 'both', emote: 'note', emoteDy: -Math.floor(t / 0.5 + 1e-6) }),
  },
  greeting: { period: 2.4, word: 'waving', pose: t => ({ eyes: 'open', arms: flip(t, 0.3) ? 'one-up' : 'down', emote: t < 1.2 ? 'heart' : null }) },
}

// A behaviour's loop as frames and their timeline: each distinct pose once
// in <defs>, each run of it a <use> shown for its share of the loop.
const timeline = (b: Behaviour, phones: boolean) => {
  const { period, pose } = BEHAVIOURS[b]
  const steps = Math.round((period * 1000) / FRAME_MS)
  const frames: string[] = []
  const runs: { frame: number; from: number; to: number }[] = []
  for (let i = 0; i < steps; i++) {
    const svg = poseSvg({ ...pose((i * FRAME_MS) / 1000), phones })
    let f = frames.indexOf(svg)
    if (f < 0) f = frames.push(svg) - 1
    const last = runs[runs.length - 1]
    if (last && last.frame === f) last.to = i + 1
    else runs.push({ frame: f, from: i, to: i + 1 })
  }
  return { frames, runs, steps }
}

const pct = (n: number) => `${+n.toFixed(3)}%`

const clawdLayer = (b: Behaviour, prefix: string, phones: boolean) => {
  const { frames, runs, steps } = timeline(b, phones)
  const ms = steps * FRAME_MS
  const defs = frames.map((f, i) => `<g id="${prefix}f${i}">${f}</g>`).join('')
  if (runs.length === 1) return { defs, body: `<use href="#${prefix}f0"/>`, css: '' }
  const css = runs
    .map((r, i) => {
      const from = (r.from / steps) * 100
      const to = (r.to / steps) * 100
      const keys = `${from > 0 ? `0%{opacity:0}${pct(from)}{opacity:1}` : '0%{opacity:1}'}${to < 100 ? `${pct(to)}{opacity:0}` : ''}`
      return `@keyframes ${prefix}${i}{${keys}}.${prefix}${i}{opacity:0;animation:${prefix}${i} ${ms}ms step-end infinite}`
    })
    .join('')
  const body = runs.map((r, i) => `<use href="#${prefix}f${r.frame}" class="${prefix}${i}"/>`).join('')
  return { defs, body, css }
}

// The stage: his behaviour, a wave while the pointer is over him, and the
// first frame alone under reduced motion.
const clawdStage = (b: Behaviour, phones: boolean) => {
  const main = clawdLayer(b, 'm', phones)
  const wave = clawdLayer('greeting', 'h', phones)
  const colours = (i: 0 | 1) => Object.entries(CLAWD_PALETTE).map(([k, v]) => `.${k}{fill:${v[i]}}`).join('')
  const css =
    `${colours(0)}@media (prefers-color-scheme: dark){${colours(1)}}` +
    main.css +
    wave.css +
    '.hover{display:none}svg:hover .main{display:none}svg:hover .hover{display:inline}.rest{display:none}' +
    '@media (prefers-reduced-motion: reduce){.main,.hover,svg:hover .hover{display:none!important}.rest{display:inline}}'
  const w = STAGE_W * STAGE_SCALE
  const h = STAGE_H * STAGE_SCALE
  const source =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${STAGE_W} ${STAGE_H}" shape-rendering="crispEdges">` +
    `<style>${css}</style><defs>${main.defs}${wave.defs}</defs>` +
    `<g class="main">${main.body}</g><g class="hover">${wave.body}</g><use class="rest" href="#mf0"/></svg>`
  return { source, alt: `Clawd, ${BEHAVIOURS[b].word}`, width: w, height: h }
}

// ---------- what he is doing: read from the session ----------

const CODE_FILE = /\.(c|cc|cpp|cxx|h|hh|hpp|cs|go|rs|java|kt|kts|swift|m|mm|py|pyi|rb|php|js|jsx|ts|tsx|mjs|cjs|vue|svelte|scala|clj|ex|exs|erl|hs|lua|dart|r|jl|sh|bash|zsh|fish|ps1|sql|toml|ya?ml|json|lock|gradle|ini|cfg|conf|env|proto|graphql|tf)$/i
const PROSE_FILE = /\.(md|mdx|markdown|txt|rst|adoc|org|tex|docx?|odt|rtf)$/i
const DESIGN_FILE = /\.(css|scss|sass|less|styl|html?|svg|png|jpe?g|gif|webp|avif|ico|fig|sketch|xd|psd|ai)$/i
const SHIP_COMMAND = /\b(git\s+push|(npm|pnpm|yarn|cargo|gem|twine|poetry)\s+publish|gh\s+release|docker\s+push|deploy|release|railway\s+up|vercel|netlify|fly\s+deploy|kubectl\s+apply|helm\s+(upgrade|install))\b/i
const BUILD_COMMAND = /\b(test|tests|pytest|jest|vitest|mocha|rspec|go\s+(test|build|vet)|cargo\s+(test|build|check|clippy)|tsc|typecheck|lint|eslint|ruff|mypy|make|cmake|gradle|mvn|build|compile)\b/i

type Activity = Exclude<Behaviour, 'idle' | 'focused' | 'happy' | 'proud' | 'worried' | 'alert' | 'tired' | 'asleep' | 'greeting'>

const fileKind = (path: string): Activity => (PROSE_FILE.test(path) ? 'writing' : DESIGN_FILE.test(path) ? 'design' : 'coding')

// The tool a call runs, and its arguments, to one of his work styles; null
// keeps what he was doing.
const activityOf = (tool: string, args: Record<string, unknown>): Activity | null => {
  const name = tool.toLowerCase()
  const path = text(args.file_path) || text(args.notebook_path) || text(args.path)
  if (/^(edit|write|multiedit|notebookedit)$/.test(name)) return fileKind(path)
  if (/^(read|grep|glob|ls|notebookread)$/.test(name)) return 'reading'
  if (/^(websearch|webfetch)$/.test(name) || /(search|fetch|get_page_text|read_page|research)/.test(name)) return 'research'
  if (name === 'bash' || /(run_in_terminal|shell|exec)/.test(name)) {
    const command = text(args.command)
    return SHIP_COMMAND.test(command) ? 'shipping' : BUILD_COMMAND.test(command) ? 'coding' : 'terminal'
  }
  if (/^(agent|task)$/.test(name) || /(start_session|sendmessage|hand_off|spawn|subagent)/.test(name)) return 'leading'
  if (/(artifact|widget|visual|figma|design|image|diagram)/.test(name)) return 'design'
  if (/(browser|chrome|navigate|computer|click|screenshot|form_input|preview|simulator)/.test(name)) return 'browser'
  if (/(doc|write|draft|note)/.test(name)) return 'writing'
  return null
}

// His state, per session: what he is doing, a reaction playing out, and when
// the last turn ended (for sleep).
type ClawdMood = {
  activity: Activity
  since: number
  shipped: boolean
  reaction: Behaviour | null
  until: number
  lastTurnEnd: number
}
const CLAWD_START: ClawdMood = { activity: 'thinking', since: 0, shipped: false, reaction: null, until: 0, lastTurnEnd: 0 }
const ACTIVITY_DWELL_MS = 2_500
const REACTION_MS = 2_400
const FOCUS_MS = 60_000
const SLEEP_MS = 10 * 60_000

const clawdBehaviour = (
  m: ClawdMood,
  at: number,
  isWorking: boolean,
  alert: boolean,
  tired: boolean,
  childrenWorking: boolean,
  listening = false,
): Behaviour => {
  if (alert) return 'alert'
  if (m.reaction && at < m.until) return m.reaction
  if (isWorking) return m.activity === 'coding' && m.since && at - m.since > FOCUS_MS ? 'focused' : m.activity
  // A leader whose children are working watches over them; he never naps then.
  if (childrenWorking) return 'leading'
  if (m.lastTurnEnd && at - m.lastTurnEnd > SLEEP_MS) return 'asleep'
  if (listening) return 'listening'
  if (tired) return 'tired'
  return 'idle'
}

// ---------- Claude FM ----------
// Claude FM is a YouTube live stream (Claude Code's own /radio opens the same
// page). A mod cannot embed YouTube's player, and YouTube serves no stream to
// a hidden or headless browser, nor starts one in a window that was never on
// screen. So the panel opens it in a window of the person's Chrome, lets the
// player start, minimizes the window (it keeps playing) and stops it by
// closing the tab, through AppleScript.
// Nothing talks to Chrome until the person first presses the control, so
// macOS asks for that permission only when it is wanted.

const FM_VIDEO = 'tRsQsTMvPNg'
const FM_URL = `https://www.youtube.com/watch?v=${FM_VIDEO}`
const FM_USED = 'claudeFmUsed'

// AppleScript over Chrome's tabs: count the ones playing Claude FM, or close
// them. It never starts Chrome.
const fmScript = (verb: 'count' | 'close') => `if application "Google Chrome" is running then
  tell application "Google Chrome"
    set n to 0
    repeat with w in windows
      set found to (tabs of w whose URL contains "${FM_VIDEO}")
      set n to n + (count of found)
      ${verb === 'close' ? 'repeat with t in found\n        close t\n      end repeat' : ''}
    end repeat
    return n
  end tell
end if
return 0`

// A new window, on screen just until macOS reports Chrome playing audio (at
// most 10 s; a fixed 5 s when another tab already plays), then minimized.
const FM_PLAY = `set wasPlaying to (do shell script "pmset -g assertions | grep -c 'Google Chrome.*Playing audio' || true") is not "0"
tell application "Google Chrome"
  set fm to make new window
  set URL of active tab of fm to "${FM_URL}"
end tell
if wasPlaying then
  delay 5
else
  repeat 20 times
    delay 0.5
    if (do shell script "pmset -g assertions | grep -c 'Google Chrome.*Playing audio' || true") is not "0" then exit repeat
  end repeat
end if
tell application "Google Chrome" to set minimized of fm to true`

const fmTabs = async ($: EngineInterface, verb: 'count' | 'close') => {
  const { exitCode, stdout } = await $.process.run(['osascript', '-e', fmScript(verb)])
  return exitCode === 0 ? Number(stdout.trim()) || 0 : 0
}

const pollFm = async ($: EngineInterface) => {
  if (!(await $.store.get(FM_USED).catch(() => false))) return
  const on = (await fmTabs($, 'count').catch(() => 0)) > 0
  if ((await read($, fmOn)) !== on) await update($, fmOn, () => on)
}

const toggleFm = async ($: EngineInterface) => {
  await $.store.set(FM_USED, true).catch(() => undefined)
  const playing = (await fmTabs($, 'count').catch(() => 0)) > 0
  await update($, fmOn, () => !playing)
  if (playing) {
    await fmTabs($, 'close')
    return
  }
  const opened = await $.process.run(['osascript', '-e', FM_PLAY], { timeoutMs: 30_000 })
  if (opened.exitCode !== 0) await $.process.run(['open', '-g', FM_URL])
}

// A small equalizer beside the station's name while it plays.
const fmEqualizer = (): Figure => {
  const used = newUsed()
  used.fills.add('clay')
  const bars = [0, 1, 2, 3]
    .map(i => `<rect x="${1 + i * 3}" y="1" width="2" height="10" rx="1" class="f-clay eq" style="animation-delay:-${[0, 0.35, 0.7, 0.2][i]}s"/>`)
    .join('')
  const css = '<style>.eq{transform-box:fill-box;transform-origin:50% 100%;animation:eq 1s ease-in-out infinite}@keyframes eq{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}@media (prefers-reduced-motion: reduce){.eq{animation:none;transform:scaleY(.6)}}</style>'
  return { source: svgDoc(14, 12, used, css + bars), alt: 'Claude FM playing', width: 14, height: 12, animated: true }
}

// ---------- a model's own weekly limit ----------
// The engine reports the 5-hour and weekly windows. A limit the account keeps
// for one model (Fable's) is only in the account's usage report, read here
// with the session's own credential, which stays with the host. The reading
// is kept per session and never in the store: the terminal and the desktop
// app can be signed in to different accounts, and the store is shared.

const USAGE_URL = 'https://api.anthropic.com/api/oauth/usage'
const MODEL_AFTER_TURN_MS = 60_000
const MODEL_IDLE_MS = 10 * 60_000
/** Past this age a reading is not shown: its window may have reset since. */
const MODEL_STALE_MS = 30 * 60_000
const MODEL_KIND = 'seven_day_'
let modelAskedAt = 0

/** The report's model-scoped weekly limits as windows (`seven_day_fable`); null when the text is not a usage report. */
const modelWindows = (raw: string): UsageBarWindow[] | null => {
  const limits = parse(raw)?.limits
  if (!Array.isArray(limits)) return null
  const out: UsageBarWindow[] = []
  for (const entry of limits as unknown[]) {
    if (!entry || typeof entry !== 'object') continue
    const l = entry as Record<string, unknown>
    const scope = (l.scope ?? {}) as Record<string, unknown>
    const model = (scope.model ?? {}) as Record<string, unknown>
    const slug = text(model.display_name).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
    if (l.kind !== 'weekly_scoped' || !slug || typeof l.percent !== 'number' || !Number.isFinite(l.percent)) continue
    // The report times its resets to the microsecond; a date takes three decimals.
    const resetsAt = text(l.resets_at).replace(/(\.\d{3})\d+/, '$1')
    out.push(resetsAt ? { kind: `${MODEL_KIND}${slug}`, percentUsed: l.percent, resetsAt } : { kind: `${MODEL_KIND}${slug}`, percentUsed: l.percent })
  }
  return out
}

/** Reads the report unless it was asked for within `maxAge` ms. A failure keeps the last reading, which stops showing once stale. */
const syncModelLimits = async ($: EngineInterface, maxAge: number) => {
  const at = Date.now()
  if (at - modelAskedAt < maxAge) return
  modelAskedAt = at
  try {
    const auth = await $.session.authorize()
    // The report is a subscription's: a session on an API key has none.
    if (auth?.kind !== 'bearer') return
    const res = await $.http.fetch(USAGE_URL, { auth: auth.handle, headers: { 'anthropic-beta': 'oauth-2025-04-20' } })
    const found = res.ok ? modelWindows(res.text) : null
    if (found) await update($, modelLimits, () => ({ at: Date.now(), windows: found }))
  } catch {
    // no credential to hold, no network, or a host that refuses the request
  }
}

/** The windows the band draws: the engine's, then the fresh model limits the engine does not report itself. */
const allWindows = (engine: readonly UsageBarWindow[], model: UsageBarModelLimits | null, at: number): UsageBarWindow[] => [
  ...engine,
  ...(model && at - model.at < MODEL_STALE_MS ? model.windows.filter(m => !engine.some(w => w.kind === m.kind)) : []),
]

// ---------- engine plumbing ----------

// Every state write redraws the band, and a redraw reloads the card's moving drawings: a write that changes nothing is not made.
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

const refresh = async ($: EngineInterface) => {
  const usage = await $.session.usage()
  const next = sortWindows(usage.rateLimits)
  if (!same(next, await read($, windows))) await update($, windows, () => next)
  await update($, now, () => Date.now())
  // The Glass mode's totals: cost, the session's start and its turns are the engine's own.
  // Merged inside `update`, so a count made meanwhile is kept; a failure here stays here.
  try {
    const turns = await $.session.turns()
    const usd = usage.cost ? usage.cost.usd : null
    const l = await ledgerOf($)
    if (l.usd !== usd || l.startedAt !== usage.startedAt || l.turns !== turns) await update($, ledger, prev => ({ ...((prev as UsageBarLedger | null) ?? LEDGER_START), usd, startedAt: usage.startedAt, turns }))
  } catch {
    // the band draws without these
  }
  return usage
}

// The counts are kept per session in the store, so a session reopened after the app restarts carries on from
// where it stood: without this its tokens and tool calls would restart at zero beside a cost and a time that do not.
const LEDGER_KEY = 'ledger:'
const LEDGER_KEEP = 30
type SavedLedger = { at: number; written: number; read: number; cacheRead: number; cacheWritten: number; tools: number }
const saveLedger = async ($: EngineInterface) => {
  const l = await ledgerOf($)
  const key = `${LEDGER_KEY}${await $.session.id()}`
  const saved: SavedLedger = { at: Date.now(), written: l.written, read: l.read, cacheRead: l.cacheRead, cacheWritten: l.cacheWritten, tools: l.tools }
  await $.store.set(key, saved)
  // Now and then, forget the oldest sessions' counts.
  const keys = (await $.store.keys()).filter(k => k.startsWith(LEDGER_KEY))
  if (keys.length <= LEDGER_KEEP + 10) return
  const aged = await Promise.all(keys.map(async k => ({ k, at: ((await $.store.get(k)) as SavedLedger | undefined)?.at ?? 0 })))
  aged.sort((a, b) => a.at - b.at)
  for (const old of aged.slice(0, aged.length - LEDGER_KEEP)) await $.store.delete(old.k)
}
const loadLedger = async ($: EngineInterface) => {
  if ((await read($, ledger)) !== null) return
  const saved = (await $.store.get(`${LEDGER_KEY}${await $.session.id()}`)) as Partial<SavedLedger> | undefined
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)
  if (!saved || typeof saved !== 'object') return
  await update($, ledger, prev => (prev as UsageBarLedger | null) ?? { ...LEDGER_START, written: n(saved.written), read: n(saved.read), cacheRead: n(saved.cacheRead), cacheWritten: n(saved.cacheWritten), tools: n(saved.tools) })
}

// The window the context is measured against: where the session compacts, as the app's own Context meter and
// /context have it, which can be far below the model's window (400K of 1M). Only a breakdown carries it, so it is
// asked for around each turn and kept for the readings in between; `summary` is estimated locally, no request.
let compactWindow = 0
const syncWindow = async ($: EngineInterface) => {
  const { context } = await $.session.usage({ breakdown: 'summary' })
  compactWindow = context.breakdown && context.breakdown.rawMaxTokens > 0 ? context.breakdown.rawMaxTokens : 0
}

/** The context as a reading: against the compaction window, never past the model's own. Null before the model's window is known. */
const readingOf = (context: SessionContextUsage): UsageBarReading | null => {
  const window = compactWindow > 0 && (!context.window || compactWindow < context.window) ? compactWindow : context.window
  if (!window) return null
  const tokens = context.tokens ?? 0
  return { tokens, window, percent: Math.round(window === context.window && context.percent !== undefined ? context.percent : (tokens / window) * 100) }
}

/** The reading a main-loop turn ends on, added to the history. */
const takeReading = async ($: EngineInterface, context: SessionContextUsage) => {
  const reading = readingOf(context)
  if (!reading) return
  // The session.start reading is 0 before any response; drop it once real readings arrive.
  await update($, readings, list => [...list.filter(r => r.tokens > 0), reading].slice(-HISTORY))
}

// ---------- live: the figures move while a turn runs ----------
// Each response of a running turn moves its tokens, the cost and, for the main conversation, the context. They are
// gathered here and written to the state in one piece, at most once per LIVE_MS and only when a figure changed:
// each write is a redraw. A turn's end takes its figures out, as the ledger and the readings take its totals.
const LIVE_MS = 2_000
/** Whether the main conversation's turn is running: its live context is drawn only meanwhile, so it never stands beside the turn's own reading. */
let turnOpen = false
let liveNow: UsageBarLive = LIVE_START
let liveWritten: UsageBarLive = LIVE_START
let liveAt = 0
let liveDue = false
const writeLive = async ($: EngineInterface) => {
  liveDue = false
  if (liveNow === liveWritten) return
  liveAt = Date.now()
  // The newest figures at the moment the write lands, so an older write can never land over a newer one.
  await update($, ledger, prev => ({ ...((prev as UsageBarLedger | null) ?? LEDGER_START), live: (liveWritten = liveNow) }))
}
/** Writes what changed: now if the last write is LIVE_MS old (or `now` says so), else once when it is. */
const flushLive = ($: EngineInterface, now = false) => {
  if (liveNow === liveWritten) return
  const wait = now ? 0 : liveAt + LIVE_MS - Date.now()
  if (wait <= 0) void writeLive($).catch(() => undefined)
  else if (!liveDue) {
    liveDue = true
    $.clock.after(wait, () => void writeLive($).catch(() => undefined))
  }
}

/** One response of a running turn: its tokens, kept until the turn's end. */
const countStep = (turnId: string, usage: unknown) => {
  if (!usage || typeof usage !== 'object') return
  liveNow = { ...liveNow, turns: { ...liveNow.turns, [turnId]: addTokens(liveNow.turns[turnId] ?? NO_TOKENS, tokensOf(usage)) } }
}
/**
 * A turn has ended: its tokens leave the live figures and its own total joins the ledger, in one write, so the
 * band never counts the turn twice or not at all.
 */
const countTurn = async ($: EngineInterface, turnId: string, usage: unknown) => {
  if (turnId in liveNow.turns) liveNow = { ...liveNow, turns: Object.fromEntries(Object.entries(liveNow.turns).filter(([id]) => id !== turnId)) }
  const total = usage && typeof usage === 'object' ? tokensOf(usage) : NO_TOKENS
  if (liveNow === liveWritten && total === NO_TOKENS) return
  liveAt = Date.now()
  await update($, ledger, prev => ({ ...addTokens((prev as UsageBarLedger | null) ?? LEDGER_START, total), live: (liveWritten = liveNow) }))
}

// The cost and the main conversation's context, read after a response. One read at a time; a burst (subagents
// answering together) folds into one more. The limits are not read here: the engine pushes them (session.measure).
let measuring = false
let measureAgain = false
const measureLive = async ($: EngineInterface) => {
  if (measuring) {
    measureAgain = true
    return
  }
  measuring = true
  try {
    const usage = await $.session.usage()
    const usd = usage.cost ? usage.cost.usd : null
    // A response that leaves no count (the window was just compacted) keeps the last one.
    const context = !turnOpen ? null : usage.context.tokens === undefined ? liveNow.context : readingOf(usage.context)
    if (usd !== liveNow.usd || !same(context, liveNow.context)) liveNow = { ...liveNow, usd, context }
  } finally {
    measuring = false
    flushLive($)
    if (measureAgain) {
      measureAgain = false
      void measureLive($).catch(() => undefined)
    }
  }
}

const moodOf = async ($: EngineInterface): Promise<ClawdMood> => ((await read($, mood)) as ClawdMood | null) ?? CLAWD_START

// A reaction plays for a while, then the band draws him at his work again.
const react = async ($: EngineInterface, reaction: Behaviour, ms = REACTION_MS) => {
  await update($, mood, m => ({ ...((m as ClawdMood | null) ?? CLAWD_START), reaction, until: Date.now() + ms }))
  $.clock.after(ms + 50, () => void update($, now, () => Date.now()))
}

// The room a plain Button keeps right of its text (BUTTON_PAD, strip.ts), measured in the desktop app: the update
// label ended 20 px inside the update tab's edge where 11 were planned, and so stood 9 px nearer the lamp.
/** A blank the width of an en, about 6 px at the band's 12 px: the update Button's text on a light tab, which draws its own label. */
const BLANK = '\u2002'
const BLANK_PX = 6
/** Half the height kept for the update tab's label: the row ends on the card's top edge, never over the card. */
const LABEL_HALF = 13
/** The slash command that does what the update tab's press does. */
const UPDATE_COMMAND = 'usage-bar-update'

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // The black look. An engine without themes throws as the call is reached for; the band carries on.
    try {
      if (BLACK_PROBLEM !== undefined) $.ui.toast(BLACK_PROBLEM)
      await $.theme.set(BLACK_LOOK)
    } catch {
      // no theme on this engine or surface
    }
    await loadLedger($).catch(() => undefined)
    // Not awaited: the band draws at once, and the tab arrives when the project is known.
    void syncProject($).catch(() => undefined)
    // The update notice: what is known now (which also drops an Updating a reload cut short), then the daily check.
    await $.command.register({ name: UPDATE_COMMAND, description: 'Update usage-bar to its newest version' }).catch(() => undefined)
    void syncNotice($)
      .then(() => checkUpdate($))
      .then(() => syncNotice($))
      .catch(() => undefined)
    const usage = await refresh($)
    await syncWindow($).catch(() => undefined)
    // A reload starts the live figures anew: what the state kept of turns from before would stand for good.
    await update($, ledger, prev => (prev && !same((prev as UsageBarLedger).live, liveNow) ? { ...(prev as UsageBarLedger), live: (liveWritten = liveNow) } : prev)).catch(() => undefined)
    if ((await read($, readings)).length === 0) await takeReading($, usage.context).catch(() => undefined)
    void syncModelLimits($, 0)
    // Keeps the reset countdowns moving between turns, and the model limit current in a session left idle.
    $.clock.every(30_000, () => {
      void refresh($)
      void syncProject($).catch(() => undefined)
      void syncModelLimits($, MODEL_IDLE_MS)
      void checkUpdate($)
        .then(() => syncNotice($))
        .catch(() => undefined)
    })
    // Children and their live states, for a session that started others.
    void pollFamily($)
    void pollFm($)
    void pollScene($)
    void pollCompact($)
    $.clock.every(POLL_MS, () => {
      void pollFamily($)
      void pollFm($)
      void pollScene($)
      void pollCompact($)
      // What another session found or installed.
      void syncNotice($).catch(() => undefined)
    })

    return next(e)
  })

  on('command.run', { command: UPDATE_COMMAND }, async $ => ({ text: await runCommand($) })).catch(() => ({ text: 'usage-bar: the update could not run.' }))

  on('turn.start', async ($, e, next) => {
    const at = Date.now()
    const m = await moodOf($)
    // Back after a long pause: he wakes and waves first.
    const waking = m.lastTurnEnd > 0 && at - m.lastTurnEnd > SLEEP_MS
    await update($, mood, () => ({ ...m, activity: 'thinking', since: at, shipped: false, reaction: waking ? 'greeting' : null, until: waking ? at + REACTION_MS : 0 }))
    if (!e.agentId) {
      turnOpen = true
      void syncProject($).catch(() => undefined)
      // The model or the compaction setting may have changed since the last turn.
      void syncWindow($).catch(() => undefined)
    }

    return next(e)
  })

  // Live: each response moves the card while its turn still runs. The response passes through untouched and never waits for the reading.
  on('turn.step', async function* ($, e, next) {
    const response = yield* next(e)
    countStep(e.turnId, response.usage)
    void measureLive($).catch(() => undefined)

    return response
  })

  on('tool.call', async ($, e, next) => {
    // The main conversation's tool calls, the same scope as its turns. Counting must never stand between a tool and its run.
    if (!e.agentId) {
      await update($, ledger, prev => {
        const before = (prev as UsageBarLedger | null) ?? LEDGER_START
        return { ...before, tools: before.tools + 1 }
      }).catch(() => undefined)
    }
    // His work follows the main conversation's tools, not a subagent's.
    if (!e.agentId) {
      const activity = activityOf(e.tool, e as unknown as Record<string, unknown>)
      if (activity) {
        const at = Date.now()
        const m = await moodOf($)
        // A new style holds for a moment, so quick reads between edits do not flicker.
        if (activity !== m.activity && (m.activity === 'thinking' || at - m.since >= ACTIVITY_DWELL_MS)) {
          await update($, mood, () => ({ ...m, activity, since: at, shipped: m.shipped || activity === 'shipping' }))
        }
      }
    }
    const result = await next(e)
    if (!e.agentId && 'isError' in result && result.isError) await react($, 'worried').catch(() => undefined)

    return result
  })

  on('session.measure', async ($, e, next) => {
    const pushed = sortWindows(e.rateLimits)
    if (!same(pushed, await read($, windows))) {
      await update($, windows, () => pushed)
      await update($, now, () => Date.now())
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    // Tokens count for every turn, subagents' too, as the cost does.
    await countTurn($, e.turnId, (e as { usage?: unknown }).usage).catch(() => undefined)
    if (!e.agentId) {
      const usage = await refresh($).catch(() => undefined)
      // Closed as the turn's own reading is written, with nothing awaited between: the context never steps back to the turn before.
      turnOpen = false
      if (usage) await takeReading($, usage.context).catch(() => undefined)
      if (liveNow.context) liveNow = { ...liveNow, context: null }
      flushLive($, true)
      await saveLedger($).catch(() => undefined)
      // Not awaited: the report is a request, and the turn does not wait for it.
      void syncModelLimits($, MODEL_AFTER_TURN_MS)
      void syncProject($).catch(() => undefined)
    }
    // The forecast follows the main conversation's window, not a subagent's.
    if (!e.agentId) {
      const m = await moodOf($)
      const reaction: Behaviour | null = e.reason === 'answer' ? (m.shipped ? 'proud' : 'happy') : e.reason === 'refusal' ? null : 'worried'
      await update($, mood, () => ({ ...m, lastTurnEnd: Date.now() }))
      if (reaction) await react($, reaction, reaction === 'proud' ? 3_000 : REACTION_MS).catch(() => undefined)
    }

    return result
  })

  on('session.end', async ($, e, next) => {
    if (e.reason === 'clear') {
      await update($, readings, () => [])
      liveNow = liveWritten = LIVE_START
      await update($, ledger, () => LEDGER_START).catch(() => undefined)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const at = (await read($, now)) || Date.now()
    const rows = allWindows(await read($, windows), (await read($, modelLimits)) as UsageBarModelLimits | null, at).map(w => toRow(w, at))
    // The running turn's context stands as the newest reading until the turn's own takes its place.
    const moving = (await ledgerOf($)).live ?? LIVE_START
    const ended = await read($, readings)
    const history = turnOpen && moving.context ? [...ended.filter(r => r.tokens > 0), moving.context].slice(-HISTORY) : ended
    const latest = history[history.length - 1]
    const fam = await read($, family)
    const open = fam !== null && (await read($, familyOpen))
    const toggle = () => void update($, familyOpen, v => !v)
    const fm = await read($, fmOn)
    const eq = fmEqualizer()
    const note = (await read($, notice)) as UsageBarNotice | null
    const takeUpdate = () => void press($).catch(() => undefined)
    // Whatever another plugin beneath draws here stays under ours.
    const below = await next(e)
    const clock = Date.now()

    // The counts, needs-you first: "1 needs you · 2 working · 7 idle".
    const counts = fam
      ? ([
          [fam.needs, fam.needs === 1 ? 'needs you' : 'need you', 'needs'],
          [fam.working, 'working', 'working'],
          [fam.idle, 'idle', 'idle'],
        ] as const).filter(([n]) => n > 0)
      : []

    if (e.surface !== 'terminal') {
      const { Box, Svg, Button, Text } = $.ui.resolve(e)
      const Mark = (m: Figure) => <Svg source={m.source} alt={m.alt} width={m.width} height={m.height} isInteractive={m.animated} />

      const childRows = (list: readonly UsageBarChild[], depth: number): JSX.Element[] =>
        list.flatMap(c => {
          if (!liveIn(c)) return []
          const asks = c.state === 'needs'
          const detail = (c.state === 'working' || asks) && c.doing
          return [
            <Box flexDirection="column" paddingLeft={depth * 2}>
              <Box flexDirection="row" alignItems="center">
                {Mark(mark(c.state, `${c.title}, ${STATE_WORD[c.state]}`))}
                <Box flexGrow={1} flexShrink={1} minWidth={0} marginLeft={1}>
                  <Text color={asks ? 'warning' : undefined} dimColor={c.state === 'stopped'} wrap="truncate-end">
                    {c.title}
                  </Text>
                </Box>
                <Box marginLeft={2}>
                  <Text dimColor>{age(c.since, clock)}</Text>
                </Box>
              </Box>
              {detail ? (
                <Box paddingLeft={3}>
                  <Text color={asks ? 'warning' : undefined} dimColor={!asks} wrap="truncate-end">
                    {c.doing}
                  </Text>
                </Box>
              ) : null}
            </Box>,
            ...childRows(c.children, depth + 1),
          ]
        })

      const finished = fam ? finishedOf(fam.children) : 0
      const current = modeOf(await read($, scene))
      // The picker opens at full height from a strip; the strip comes back once it closes.
      const pickOpen = isPicking(await read($, picking), clock)
      const compactOn = !!(await read($, compact))
      const low = !pickOpen && compactOn
      // The controls, the same in every mode. The mode button shows the mode's glyph and opens the picker.
      // No `label` on these: the desktop app draws a label in place of the children, as words across the plate.
      const sceneButton = (
        <Button key="scene" plain onPress={() => void togglePicker($)}>
          <Text dimColor>{SCENE_GLYPH[current]}</Text>
        </Button>
      )
      // Claude FM is a note at rest. While it plays its key is the moving equalizer: a drawing under a Button of
      // blank text, which takes the press (a Button holds only text).
      const fmKey = fm ? (
        <Box alignItems="center" justifyContent="center">
          <Box position="absolute" top={0} bottom={0} left={0} right={0} alignItems="center" justifyContent="center">
            <Svg source={eq.source} alt={eq.alt} width={eq.width} height={eq.height} isInteractive />
          </Box>
          <Button key="claude-fm" plain onPress={() => void toggleFm($)}>
            <Text>{BLANK.repeat(2)}</Text>
          </Button>
        </Box>
      ) : (
        <Button key="claude-fm" plain onPress={() => void toggleFm($)}>
          <Text dimColor>♪</Text>
        </Button>
      )
      // The toggle shows the size it leads to: ⊖ the strip, ⊕ the full card.
      const sizeButton = (
        <Button key="usage-bar-size" plain onPress={() => void toggleCompact($)}>
          <Text dimColor>{compactOn ? '⊕' : '⊖'}</Text>
        </Button>
      )
      const familyButton =
        fam && fam.needs + fam.working + fam.idle > 0 ? (
          <Button key="family" plain onPress={toggle}>
            <Text color={fam.needs > 0 ? 'warning' : undefined} dimColor={fam.needs === 0}>{`${fam.needs + fam.working + fam.idle}${open ? '▾' : '▸'}`}</Text>
          </Button>
        ) : null
      // A key of the strip's row: at least KEY px wide, so the plate's drawing knows where it stands.
      const key = (el: JSX.Element) => (
        <Box flexDirection="column" alignItems="center">
          {el}
          <Svg source={gap(KEY, 1)} alt="Band" width={KEY} height={1} />
        </Box>
      )
      const familyList =
        open && fam ? (
          <Box flexDirection="column">
            {childRows(fam.children, 0)}
            {finished ? (
              <Box paddingLeft={3}>
                <Text dimColor>{`${finished} finished`}</Text>
              </Box>
            ) : null}
          </Box>
        ) : null
      // The update tab at the card's top-right, laid from the band's right end as the plate is, its base on the
      // card's top edge. A Button holds only text, so the tab is a drawing and its label a Button laid over it.
      const updateLayers = (mode: Scene) => {
        if (!note) return [null, null]
        // On a light tab (Panel's) the label must be dark, but the app draws a Button's text in its own colour
        // whatever its Text asks (a raw colour and `inverseText` both came out white, measured in the desktop app).
        // So there the drawing prints the label, and the Button over it holds blank spaces of about its width: the
        // press stays on the label, and the tab's drawing names it for a screen reader.
        const tabLook: TabStyle = TAB_STYLE[mode]
        const light = tabLook.print === 'dark'
        const t = updateTab(note, tabLook, clock, light)
        const words = updateWords(note)
        return [
          <Box position="absolute" top={-BLEED_Y} right={-BLEED_X} flexDirection="column">
            <Svg source={gap(1, EDGE_TOP)} alt="Band" width={1} height={EDGE_TOP} />
            <Box flexDirection="row">
              <Svg source={t.source} alt={t.alt} width={t.width} height={t.height} isInteractive={t.animated} />
              <Svg source={gap(t.right, 1)} alt="Band" width={t.right} height={1} />
            </Box>
          </Box>,
          // The row is centred on the label's middle and kept inside the tab's room, so nothing of it lies over the
          // card's controls; its height comes from a spacer one px wide, so it takes no presses beside the label.
          <Box position="absolute" top={-BLEED_Y} right={-BLEED_X} flexDirection="column">
            <Svg source={gap(1, EDGE_TOP + t.label.mid - LABEL_HALF)} alt="Band" width={1} height={EDGE_TOP + t.label.mid - LABEL_HALF} />
            <Box flexDirection="row" alignItems="center">
              <Svg source={gap(1, LABEL_HALF * 2)} alt="Band" width={1} height={LABEL_HALF * 2} />
              <Button key="usage-bar-update" plain onPress={takeUpdate}>
                {light ? (
                  <Text>{BLANK.repeat(Math.max(1, Math.round(t.label.width / BLANK_PX)))}</Text>
                ) : (
                  <Text bold dimColor={note.phase === 'updating'}>
                    {words.word}
                  </Text>
                )}
                {light ? null : <Text dimColor>{` ${words.version}`}</Text>}
              </Button>
              {/* Less the Button's own padding, so its text, not its padding, ends where the tab plans the label to. */}
              <Svg source={gap(Math.max(1, t.label.right - BUTTON_PAD), 1)} alt="Band" width={Math.max(1, t.label.right - BUTTON_PAD)} height={1} />
            </Box>
          </Box>,
        ]
      }

      // While the picker is open, every mode draws the picker's card, Classic too.
      const card = pickOpen ? (n: CardNumbers): Strip => ({ art: pickerArt(n.shape.cols * 2), alt: 'Modes', plate: pickerPlate(), limits: 'Modes', centre: null }) : CARDS[current]
      // The scene whose colours the card wears: the picker wears Board's.
      const look: Scene = pickOpen ? BOARD : current
      if (card) {
        const gauge = (kind: string): Gauge | null => {
          const r = rows.find(row => row.kind === kind)
          return r ? { percent: r.percent, pace: r.pace, left: r.left, level: r.level } : null
        }
        const shape = stripShape(e.props.bodyColumns ?? 80)
        // The first limit kept for one model: Fable's, as the account's report names it.
        const modelRow = rows.find(row => row.kind.startsWith(MODEL_KIND))
        const modelGauge = modelRow ? gauge(modelRow.kind) : null
        // The ledger, with the turns still running on top.
        const kept = await ledgerOf($)
        const book = Object.values(moving.turns).reduce<UsageBarLedger>((sum, turn) => addTokens(sum, turn), { ...kept, usd: moving.usd !== null && moving.usd > (kept.usd ?? 0) ? moving.usd : kept.usd })
        const allRead = book.read + book.cacheRead + book.cacheWritten
        const numbers: CardNumbers = {
          shape,
          five: gauge('five_hour'),
          seven: gauge('seven_day'),
          model: modelRow && modelGauge ? { name: modelRow.kind.slice(MODEL_KIND.length).replace(/_/g, ' ').toUpperCase().slice(0, 6).trim(), gauge: modelGauge } : null,
          context: latest ? { percent: latest.percent, tokens: latest.tokens, window: latest.window } : null,
          written: book.written,
          read: book.read + book.cacheWritten,
          cache: allRead > 0 ? (book.cacheRead / allRead) * 100 : null,
          usd: book.usd,
          turns: book.turns,
          tools: book.tools,
          minutes: book.startedAt > 0 ? Math.max(0, Math.floor((at - book.startedAt) / 60_000)) : 0,
          busy: e.props.isWorking,
          family: !!fam && fam.needs + fam.working + fam.idle > 0,
          flip: null,
        }
        // A strip's flaps do not turn: the Board's are kept only while it draws the full card.
        if (look === BOARD && !pickOpen && !low) numbers.flip = await flipOf($, numbers)
        else await forgetBoard($)
        const proj = await projectOf($)

        const drawStrip = low ? STRIPS[current] : undefined
        if (drawStrip) {
          // The compact strip: the project leads it and the update notice stands before the keys, with no room above.
          const s = stripOf(current, drawStrip, {
            five: numbers.five,
            seven: numbers.seven,
            model: numbers.model,
            context: numbers.context,
            usd: numbers.usd,
            turns: numbers.turns,
            minutes: numbers.minutes,
            width: shape.cols * 2,
            narrow: shape.narrow,
            family: numbers.family,
            project: proj,
            notice: note,
          })
          const said = stripAlt(numbers)
          return (
            <Box flexDirection="column">
              <Box position="relative" marginBottom={-BLEED_Y}>
                {/* Both drawings in boxes exactly as tall as they are, by a spacer, and cropped to it: nothing reaches
                    below the strip's window, where it would scroll the band. */}
                <Box position="absolute" top={-BLEED_Y} left={-BLEED_X} right={SCENE_STOP} overflow="hidden" flexDirection="row">
                  <Svg source={gap(1, STRIP_WINDOW)} alt="Band" width={1} height={STRIP_WINDOW} />
                  <Box position="absolute" top={0} left={0} flexDirection="row" flexWrap="nowrap">
                    <Box flexShrink={0}>
                      <Svg source={s.art.source} alt={proj ? `${projectAlt(proj)}. ${said}` : said} width={s.art.width} height={STRIP_ART} />
                    </Box>
                  </Box>
                </Box>
                <Box position="absolute" top={-BLEED_Y} right={-BLEED_X} overflow="hidden" flexDirection="row">
                  {/* The spacer is the plate's own width: the box takes its size from it, and crops the plate to it. */}
                  <Svg source={gap(s.plate.width, STRIP_WINDOW)} alt="Band" width={s.plate.width} height={STRIP_WINDOW} />
                  <Box position="absolute" top={0} right={0}>
                    <Svg source={s.plate.source} alt={note ? updateAlt(note) : 'Band'} width={s.plate.width} height={s.plate.height} />
                  </Box>
                </Box>
                <Svg source={gap(16, STRIP_ZONE)} alt="Band" width={16} height={STRIP_ZONE} />
                {/* The key row at the strip's right end, the update notice's press first, laid from the top of the strip's drawings. */}
                <Box position="absolute" top={-BLEED_Y} right={-1} flexDirection="column" alignItems="flex-end">
                  <Svg source={gap(1, KEY_TOP)} alt="Band" width={1} height={KEY_TOP} />
                  <Box flexDirection="row" alignItems="center">
                    {note && s.notice ? (
                      <Button key="usage-bar-update" plain onPress={takeUpdate}>
                        {s.printsNotice ? (
                          <Text>{BLANK.repeat(Math.max(1, Math.round(s.notice.width / BLANK_PX)))}</Text>
                        ) : (
                          <Text bold dimColor={note.phase === 'updating'}>
                            {s.notice.word}
                          </Text>
                        )}
                        {s.printsNotice || !s.notice.version ? null : <Text dimColor>{` ${s.notice.version}`}</Text>}
                      </Button>
                    ) : null}
                    {familyButton ? key(familyButton) : null}
                    {key(sceneButton)}
                    {key(fmKey)}
                    {key(sizeButton)}
                    <Svg source={gap(KEY_PAD, 1)} alt="Band" width={KEY_PAD} height={1} />
                  </Box>
                </Box>
              </Box>
              {familyList}
              {below}
            </Box>
          )
        }
        const strip = card(numbers)

        // With a project or an update notice, every drawing of the card is lowered by the tab's height and the tabs stand in the room above.
        const up = proj || note ? LIFT : 0
        // At the narrowest the pane could be, the project tab gives way to the update tab.
        const art = up ? tabbedArt(strip.art, ART_HEIGHT, proj, await motionOf($, e.props.isWorking), TAB_STYLE[look], projectRoom(note, shape.narrow)) : strip.art.source
        const plate = up ? lift(strip.plate.source, strip.plate.width, strip.plate.height, true) : strip.plate.source
        const centre = strip.centre && up ? lift(strip.centre.source, strip.centre.width, strip.centre.height, false) : strip.centre?.source
        const zone = up ? gap(16, ZONE_HEIGHT + up) : SPACER
        const [updateDrawing, updateButton] = updateLayers(look)

        return (
          <Box flexDirection="column">
            {/* The zone ends a row early, so the card closes on the art and not on its own bottom padding. */}
            <Box position="relative" marginBottom={-BLEED_Y}>
              {/* The card's art, behind everything; it starts above and left of the card and the card crops it.
                  It stops under the plate, so the card's right corners are the plate's alone to round. */}
              <Box position="absolute" top={-BLEED_Y} bottom={-BLEED_Y} left={-BLEED_X} right={SCENE_STOP} overflow="hidden">
                {/* In a row that may not shrink: the art keeps its own width and this box crops it. Left to
                    itself the app narrows a drawing to its box, and the drawing then scales down to fit. */}
                <Box flexDirection="row" flexWrap="nowrap">
                  <Box flexShrink={0}>
                    <Svg source={art} alt={proj ? `${projectAlt(proj)}. ${strip.alt}` : strip.alt} width={strip.art.width} height={ART_HEIGHT + up} isInteractive />
                  </Box>
                </Box>
              </Box>
              {/* A mode's centred drawing, over the art and left of the rail. In a box that may not shrink, as the art is. */}
              {/* The picker: the modes' names, centred left of the rail and wrapping in a narrow pane. */}
              {pickOpen ? (
                <Box position="absolute" top={0} bottom={0} left={0} right={RAIL_CELLS} flexDirection="column" alignItems="center" justifyContent="center">
                  {up ? <Svg source={gap(1, up)} alt="Band" width={1} height={up} /> : null}
                  <Box flexDirection="row" flexWrap="wrap" justifyContent="center">
                    {/* Each name keeps its own width: in a row too narrow for all ten, the next one wraps instead of being squeezed. */}
                    {SCENES.map(s => (
                      <Box key={`mode-box-${s}`} flexShrink={0}>
                        <Button key={`mode-${s}`} plain onPress={() => void chooseScene($, s)}>
                          <Text bold={s === current} dimColor={s !== current}>{`${SCENE_GLYPH[s]} ${SCENE_NAME[s]}`}</Text>
                        </Button>
                      </Box>
                    ))}
                  </Box>
                </Box>
              ) : null}
              {strip.centre ? (
                <Box position="absolute" top={-BLEED_Y} left={0} right={RAIL_CELLS} flexDirection="row" justifyContent="center">
                  <Box flexShrink={0}>
                    <Svg source={centre ?? strip.centre.source} alt={strip.centre.alt} width={strip.centre.width} height={strip.centre.height + up} />
                  </Box>
                </Box>
              ) : null}
              {/* The plate, over the art's right end. */}
              <Box position="absolute" top={-BLEED_Y} right={-BLEED_X}>
                <Svg source={plate} alt={strip.limits} width={strip.plate.width} height={strip.plate.height + up} isInteractive={numbers.flip !== null} />
              </Box>
              {updateDrawing}
              {/* What gives the zone its height. */}
              <Svg source={zone} alt="Band" width={16} height={ZONE_HEIGHT + up} />
              {/* The controls, one above the other over the plate's rail and centred in its height. The rail is the
                  card's last RAIL px; the zone ends a cell short of the card's edge, so the column reaches a cell past it. */}
              <Box position="absolute" top={0} bottom={0} right={-1} flexDirection="column" alignItems="center" justifyContent="center">
                {/* Centred in the whole zone, the column sits half a tab high; a gap of a whole tab brings it back onto the card. */}
                {up ? <Svg source={gap(1, up)} alt="Band" width={1} height={up} /> : null}
                {familyButton}
                {sceneButton}
                {fmKey}
                {/* The toggle, in the row once kept for Claude FM's equalizer, which now stands on Claude FM's own key. */}
                {sizeButton}
              </Box>
              {updateButton}
            </Box>
            {familyList}
            {below}
          </Box>
        )
      }

      const context = latest?.percent ?? 0
      const behaviour = clawdBehaviour(
        ((await read($, mood)) as ClawdMood | null) ?? CLAWD_START,
        clock,
        e.props.isWorking,
        (fam?.needs ?? 0) > 0 || rows.some(r => r.level === 'high') || context >= 90,
        context >= 75,
        (fam?.working ?? 0) > 0,
        fm,
      )
      const stage = clawdStage(behaviour, fm)
      const proj = await projectOf($)
      if (low) {
        // Classic's strip: one line, Clawd at half size, the meters on one row that never wraps, the project leading
        // it and the update notice before the same keys as the cards'. The reset times show only where they fit.
        const narrow = stripShape(e.props.bodyColumns ?? 80).narrow
        const wide = narrow >= STRIP_WIDE
        const words = note ? updateWords(note) : null
        return (
          <Box flexDirection="column">
            <Box flexDirection="row" alignItems="center">
              {proj ? (
                <Box flexDirection="row" alignItems="center" flexShrink={0} marginRight={2}>
                  <Svg source={monogramSvg(proj.name)} alt={projectAlt(proj)} width={16} height={16} />
                  <Box marginLeft={1}>
                    <Text bold>{proj.name}</Text>
                  </Box>
                  {wide ? <Text dimColor>{`  ${branchLabel(proj)}`}</Text> : null}
                </Box>
              ) : null}
              <Svg source={stage.source} alt={stage.alt} width={stage.width / 2} height={stage.height / 2} isInteractive />
              <Box flexDirection="row" flexWrap="nowrap" alignItems="center" flexGrow={1} flexShrink={1} minWidth={0} marginLeft={1} overflow="hidden">
                {desktopFigures(rows, history, narrow > 640).map(p => (
                  <Box flexShrink={0}>
                    <Svg source={p.source} alt={p.alt} width={p.width} height={p.height} isInteractive={p.animated} />
                  </Box>
                ))}
              </Box>
              <Box flexDirection="row" alignItems="center" flexShrink={0}>
                {words && note ? (
                  <Button key="usage-bar-update" plain onPress={takeUpdate}>
                    <Text color={words.color}>{note.phase === 'updating' ? '◌' : '●'}</Text>
                    <Text bold dimColor={note.phase === 'updating'}>{` ${words.word}`}</Text>
                    {wide ? <Text dimColor>{` ${words.version}`}</Text> : null}
                  </Button>
                ) : null}
                {familyButton}
                {sceneButton}
                {fmKey}
                {sizeButton}
              </Box>
            </Box>
            {familyList}
            {below}
          </Box>
        )
      }
      // Classic has no drawing behind it, so its top edge is drawn here: the tab rising from it, as in the card modes.
      const motion = await motionOf($, e.props.isWorking)
      const topShape = stripShape(e.props.bodyColumns ?? 80)
      const topWidth = topShape.cols * 2
      const top = proj || note ? classicTop(proj, motion, topWidth, projectRoom(note, topShape.narrow)) : null
      const [updateDrawing, updateButton] = updateLayers(CLASSIC)

      return (
        <Box flexDirection="column">
          {top ? (
            <Box position="relative">
              <Box position="absolute" top={-BLEED_Y} left={-BLEED_X} right={SCENE_STOP} overflow="hidden">
                <Box flexDirection="row" flexWrap="nowrap">
                  <Box flexShrink={0}>
                    <Svg source={top.left} alt={proj ? projectAlt(proj) : 'Band'} width={topWidth} height={top.height} isInteractive={!!proj && (motion.busy || motion.elapsed < ARRIVAL_MS)} />
                  </Box>
                </Box>
              </Box>
              <Box position="absolute" top={-BLEED_Y} right={-BLEED_X}>
                <Svg source={top.right} alt="Band" width={CLASSIC_END} height={top.height} />
              </Box>
              {updateDrawing}
              <Svg source={gap(16, LIFT)} alt="Band" width={16} height={LIFT} />
              {updateButton}
            </Box>
          ) : null}
          <Box flexDirection="row" alignItems="center">
            <Svg source={stage.source} alt={stage.alt} width={stage.width} height={stage.height} isInteractive />
            <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0} marginLeft={1}>
              {fam ? (
                <Box flexDirection="column">
                  {/* The whole line opens the list: counts and chevron are one button,
                      pulled left by the button's own padding so its text lines up. */}
                  <Box flexDirection="row" marginLeft={-1}>
                    <Button key="family" plain onPress={toggle}>
                      {counts.map(([n, word, kind], i) => (
                        <Text color={kind === 'needs' ? 'warning' : undefined} dimColor={kind === 'idle'}>
                          {`${i > 0 ? ' · ' : ''}${n} ${word}`}
                        </Text>
                      ))}
                      <Text dimColor>{open ? '  ▾' : '  ▸'}</Text>
                    </Button>
                  </Box>
                  {open ? (
                    <Box flexDirection="column">
                      {childRows(fam.children, 0)}
                      {finished ? (
                        <Box paddingLeft={3}>
                          <Text dimColor>{`${finished} finished`}</Text>
                        </Box>
                      ) : null}
                    </Box>
                  ) : null}
                </Box>
              ) : null}
              {/* The meters wrap in their own box; the controls keep the row's right end however the meters wrap. */}
              <Box flexDirection="row" alignItems="flex-start">
                <Box flexDirection="row" flexWrap="wrap" alignItems="center" flexGrow={1} flexShrink={1} minWidth={0}>
                  {desktopFigures(rows, history).map(p => (
                    <Svg source={p.source} alt={p.alt} width={p.width} height={p.height} isInteractive={p.animated} />
                  ))}
                </Box>
                <Box flexDirection="row" alignItems="center" flexShrink={0}>
                  {sceneButton}
                  {fmKey}
                  {sizeButton}
                </Box>
              </Box>
            </Box>
          </Box>
          {below}
        </Box>
      )
    }

    const { Box, Text, Button } = $.ui.resolve(e)

    const pills = (
      <Box flexDirection="row" flexWrap="wrap">
        {rows.map(r => (
          <Box flexDirection="row" marginRight={3}>
            <Text dimColor>{r.kind === 'five_hour' ? '◔ ' : '▦ '}</Text>
            <Text>{`${r.label} `}</Text>
            {barSegments(r).map(seg =>
              seg.kind === 'fill' ? (
                <Text color={fillColor(r)}>{seg.text}</Text>
              ) : seg.kind === 'tick' ? (
                <Text bold>{seg.text}</Text>
              ) : (
                <Text dimColor>{seg.text}</Text>
              ),
            )}
            <Text bold>{` ${r.percent}%`}</Text>
            {r.left ? <Text dimColor>{`  ↻ ${r.left}`}</Text> : null}
          </Box>
        ))}
      </Box>
    )

    const f = latest ? forecastFor(latest.percent) : null
    const trend = trendWord(history)
    const forecast =
      latest && f ? (
        <Box flexDirection="row">
          <Text color={FORECAST_COLOR[f.level]} bold>{`${f.icon}  ${f.word}`}</Text>
          <Text>{`  ${latest.percent}% of context`}</Text>
          <Text dimColor>{`  ${short(latest.tokens)} / ${short(latest.window)}`}</Text>
          {(e.props.bodyColumns ?? 80) >= 60 ? <Text dimColor>{'   last turns '}</Text> : null}
          {(e.props.bodyColumns ?? 80) >= 60 ? <Text color={FORECAST_COLOR[f.level]} dimColor={f.level === 'ok'}>{chart(history)}</Text> : null}
          {(e.props.bodyColumns ?? 80) >= 60 && trend ? <Text dimColor>{`  ${trend}`}</Text> : null}
        </Box>
      ) : null

    const childLines = (list: readonly UsageBarChild[], depth: number): JSX.Element[] =>
      list.flatMap(c => {
        if (!liveIn(c)) return []
        const asks = c.state === 'needs'
        return [
          <Box flexDirection="row" paddingLeft={depth * 2}>
            <Text color={asks ? 'yellow' : c.state === 'working' ? 'claude' : undefined} dimColor={c.state === 'idle' || c.state === 'stopped'}>
              {c.state === 'working' ? '✻ ' : c.state === 'stopped' ? '○ ' : '● '}
            </Text>
            <Text color={asks ? 'yellow' : undefined} dimColor={c.state === 'stopped'} wrap="truncate-end">
              {c.title}
            </Text>
            <Text dimColor>{`  ${age(c.since, clock)}`}</Text>
          </Box>,
          ...((c.state === 'working' || asks) && c.doing
            ? [
                <Box paddingLeft={depth * 2 + 2}>
                  <Text color={asks ? 'yellow' : undefined} dimColor={!asks} wrap="truncate-end">
                    {c.doing}
                  </Text>
                </Box>,
              ]
            : []),
          ...childLines(c.children, depth + 1),
        ]
      })
    const proj = await projectOf($)
    // The update notice stands at the right end of the project line: `● Update 0.2.0`, the press that takes it.
    const words = note ? updateWords(note) : null
    const projectLine =
      proj || words ? (
        <Box flexDirection="row">
          {proj ? <Text color={hexOf(proj.name)}>{'▍'}</Text> : null}
          {proj ? <Text bold>{proj.name}</Text> : null}
          {proj ? <Text dimColor>{`  ${proj.repo ? '⎇' : '▢'} ${branchLabel(proj)}${proj.worktree ? '  · worktree' : ''}`}</Text> : null}
          <Box flexGrow={1} />
          {words && note ? (
            <Button key="usage-bar-update" plain onPress={takeUpdate}>
              <Text color={words.color}>{note.phase === 'updating' ? '◌' : '●'}</Text>
              <Text bold dimColor={note.phase === 'updating'}>{` ${words.word}`}</Text>
              <Text dimColor>{` ${words.version}`}</Text>
            </Button>
          ) : null}
        </Box>
      ) : null
    const finished = fam ? finishedOf(fam.children) : 0
    const familyBlock = fam ? (
      <Box flexDirection="column">
        <Box flexDirection="row">
          <Text color={e.props.isWorking ? 'claude' : fam.needs ? 'yellow' : undefined} dimColor={!e.props.isWorking && !fam.needs}>
            {'✻ '}
          </Text>
          {counts.map(([n, word, kind], i) => (
            <Text color={kind === 'needs' ? 'yellow' : undefined} dimColor={kind === 'idle'}>
              {`${i > 0 ? ' · ' : ''}${n} ${word}`}
            </Text>
          ))}
          <Text>{'  '}</Text>
          <Button key="family" plain dimColor label={open ? '▾' : '▸'} onPress={toggle} />
        </Box>
        {open ? childLines(fam.children, 0) : null}
        {open && finished ? <Text dimColor>{`  ${finished} finished`}</Text> : null}
      </Box>
    ) : null

    return (
      <Box flexDirection="column" paddingX={1}>
        {projectLine}
        {familyBlock}
        {pills}
        {forecast}
        {below}
      </Box>
    )
  })
}
