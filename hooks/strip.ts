// The compact view: every card mode as a strip one row of buttons tall. All
// four meters stay, each in the mode's own instrument, then the session's cost,
// time and turns where there is room. A narrower pane drops the session's
// numbers first, then the limits from the last; the context always stays.
//
// The strip is two drawings, as the full card is: its left end, drawn wide and
// cropped by the card, with the meters laid within the narrowest the card
// could be; and a plate at its exact size pinned to the right end, under the
// key row. The project and the update notice fold into the strip: the project
// leads the left end, the notice's lamp stands on the plate before the keys.
//
// Each mode's own drawing (`<mode>Strip` in its file) draws the meters; this
// file lays them out and draws the frame round them. The band and the README's
// pictures both lay a strip out through `stripCard`.

import type { UsageBarNotice, UsageBarProject } from '../types'
import { EDGE_SIDE, STRIP_HEIGHT, STRIP_TOP, leftEnd, rightEnd } from './card'
import type { Gauge } from './card'
import { MONO, SANS, T, cl, clock, dollars, esc, f } from './instruments'
import { textWidth } from './measure'
import { branchLabel, cut, hexOf, monogram } from './project'
import { labelWidth, updateWords } from './tab'

/** What a strip draws from. */
export type StripNumbers = {
  five: Gauge | null
  seven: Gauge | null
  /** The weekly limit the account keeps for one model, under that model's name in capitals. */
  model: { name: string; gauge: Gauge } | null
  context: { percent: number; tokens: number; window: number } | null
  usd: number | null
  turns: number
  minutes: number
}
export type StripInput = StripNumbers & {
  /** CSS px drawn across, and the narrowest the card could be: the meters are laid within it. */
  width: number
  narrow: number
  /** The key row shows the child-sessions key. */
  family: boolean
  project: UsageBarProject | null
  notice: UsageBarNotice | null
}

/** One meter as a strip shows it: what it is, its short name, its fill 0..100 (null before a reading), its pace, whether it runs hot. */
export type Meter = { kind: 'ctx' | 'five' | 'week' | 'model'; key: string; v: number | null; pace: number | null; hot: boolean; left: string | null }
export const meters = (n: StripNumbers): Meter[] => {
  const ctx = n.context && Number.isFinite(n.context.percent) ? cl(n.context.percent, 0, 100) : null
  const out: Meter[] = [{ kind: 'ctx', key: 'CTX', v: ctx, pace: null, hot: Math.round(ctx ?? 0) >= 90, left: null }]
  const lim = (kind: Meter['kind'], key: string, g: Gauge | null) => g && out.push({ kind, key, v: cl(g.percent, 0, 100), pace: g.pace, hot: g.level !== 'ok', left: g.left })
  lim('five', '5H', n.five)
  lim('week', 'WK', n.seven)
  lim('model', n.model?.name.slice(0, 3) ?? '', n.model?.gauge ?? null)
  return out
}
/** The session's numbers, in the order they give way (last first). */
export const extras = (n: StripNumbers): Array<[string, string]> => [...(n.usd !== null ? ([['COST', dollars(n.usd)]] as Array<[string, string]>) : []), ['TIME', clock(n.minutes)], ['TURNS', String(n.turns)]]
/** A meter's figure: its rounded percent, or a dash before a reading. */
export const num = (m: Meter) => (m.v === null ? '–' : String(Math.round(m.v)))

/** One thing on a strip: its width, and how to draw it from a left edge `x`. */
export type Item = { w: number; draw: (x: number) => string }
/**
 * As many items as fit from `x0` to `x1`, in order, the room left over shared out between them up to `maxGap`.
 * The first always shows: it is the context.
 */
export const lay = (x0: number, x1: number, items: Item[], gap = 14, maxGap = 64) => {
  const shown: Item[] = []
  let used = 0
  for (const it of items) {
    if (shown.length && used + it.w + gap > x1 - x0) break
    used += it.w + (shown.length ? gap : 0)
    shown.push(it)
  }
  const spare = shown.length > 1 ? Math.max(0, Math.min(maxGap - gap, (x1 - x0 - used) / (shown.length - 1))) : 0
  let x = x0
  let s = ''
  for (const it of shown) {
    s += it.draw(x)
    x += it.w + gap + spare
  }
  return s
}
/** The items of a strip: every meter, then the session's numbers. */
export const row = (n: StripNumbers, x0: number, x1: number, meter: (m: Meter) => Item, extra: (e: [string, string]) => Item, gap = 14) => lay(x0, x1, [...meters(n).map(meter), ...extras(n).map(extra)], gap)

/** Where a mode's strip drawing goes: `W` px laid out across (its meters end `ctl` px short of it), `H` tall. */
export type StripFrame = { W: number; H: number; ctl: number }
/** A mode's strip drawing, in card coordinates. */
export type StripDrawing = {
  body: string
  defs?: string
  /** What fills the card behind the meters, from card x `x`, `w` across: drawn on the left end and again on the plate, so the two meet without a seam. */
  back?: (x: number, w: number) => string
  ground: string
  edge: string
  /** How the key row's glyphs are inked, for pictures (the band's are the app's own). */
  ink: string
  rule: string
  /** A light card (Panel's): the keys stand on dark caps, and the plate prints the notice's words itself. */
  light?: boolean
  /** The plate's first px, in the plate's own coordinates: where something of the left end runs on to its rounded end (LCD's screen). */
  tail?: string
}
export type StripDraw = (n: StripNumbers, f: StripFrame) => StripDrawing

// ---------- the key row ----------

/** One key of the row: the app's button, a glyph with its padding, 41 px apart as measured in the desktop app; each key is kept at least this wide. */
export const KEY = 41
/** The room right of the last key, and left of the first. */
export const KEY_PAD = 5
/** The room a plain Button keeps right of its text, measured in the desktop app (register.tsx's update label). */
export const BUTTON_PAD = 9
/** Under this many px the project drops its branch and the notice its version. */
export const STRIP_WIDE = 600
/** The keys, left to right: the child sessions, the mode, Claude FM, the toggle. */
export const keyCount = (family: boolean) => (family ? 4 : 3)
const keysWidth = (family: boolean) => keyCount(family) * KEY + 2 * KEY_PAD

/** The notice's words in the strip: the version only where the strip is wide. */
export const stripNoticeWords = (n: UsageBarNotice, wide: boolean) => {
  const w = updateWords(n)
  return { word: w.word, version: wide ? w.version : '', color: w.color }
}
/** Where the notice's lamp and label stand, from the plate's left end. */
export const LAMP_X = 10
export const LABEL_X = 18
/** The notice's room before the keys: the lamp, the label, and the Button's padding up to the first key. */
const noticeWidth = (n: UsageBarNotice, wide: boolean) => {
  const w = stripNoticeWords(n, wide)
  return LABEL_X + labelWidth(w.word, w.version) + BUTTON_PAD - KEY_PAD
}

/** How much of the project the strip shows: monogram, name and branch; monogram and name; the monogram alone. */
type Fold = 'branch' | 'name' | 'mark'
/** The least room the context keeps between the folded project and the plate: about Glass's figure and dial. */
const CONTEXT_ROOM = 120
/** The project, folded into the strip's left end, as much of it as `level` says; a rule after it. */
const fold = (p: UsageBarProject, H: number, light: boolean, level: Fold) => {
  const mid = H / 2
  const name = level === 'mark' ? '' : cut(p.name, level === 'branch' ? 28 : 16)
  const branch = level === 'branch' ? branchLabel(p, 18) : null
  const nameW = name ? textWidth(name, true) * (12.5 / 12) * 1.06 : -8
  const branchW = branch ? [...branch].length * 11 * 0.6 : 0
  const end = 34 + nameW + (branch ? 10 + branchW + 10 : 10)
  const ink = light ? { name: '#1d1d1b', sub: '#4f4f49' } : { name: '#f2f2f2', sub: '#a0a0a0' }
  const svg =
    `<rect x="12" y="${mid - 8}" width="16" height="16" rx="4" fill="${hexOf(p.name)}"/>` +
    T(20, mid + 3, monogram(p.name), { size: 8.5, weight: 800, anchor: 'middle', fill: '#000' }) +
    (name ? T(34, mid + 4.4, name, { size: 12.5, weight: 800, fill: ink.name }) : '') +
    (branch ? T(34 + nameW + 10, mid + 4, branch, { size: 11, font: MONO, fill: ink.sub }) : '') +
    `<line x1="${f(end)}" y1="9" x2="${f(end)}" y2="${H - 9}" stroke="${ink.name}" stroke-opacity=".16"/>`
  return { svg, width: end }
}

/** A key's centre on the plate, `k` keys from the right end (the toggle is 0). */
export const keyCentre = (inner: number, k: number) => inner - KEY_PAD - KEY / 2 - k * KEY

/** A strip, laid out: its two drawings, and what the band lays over the plate. */
export type StripCard = {
  art: { source: string; width: number }
  plate: { source: string; width: number; height: number }
  /** The plate's width on the card: the key row's and the notice's. */
  inner: number
  /** The plate prints the notice's words itself, and the band's Button over them is blank. */
  printsNotice: boolean
  /** The notice's label as the band's Button holds it, and its width in px. */
  notice: { word: string; version: string; width: number } | null
  /** How the drawing inks the key row's glyphs, for pictures. */
  ink: string
}

/** A mode's strip, as the band lays it: its drawing `draw`, from the numbers and the pane's width in `i`. */
export function stripCard(draw: StripDraw, i: StripInput): StripCard {
  const H = STRIP_HEIGHT
  const wide = i.narrow >= STRIP_WIDE
  const noticeW = i.notice ? noticeWidth(i.notice, wide) : 0
  const inner = noticeW + keysWidth(i.family)
  // The project gives way before the context does: its branch (on a narrow strip), its name, then all of it.
  const p = i.project
  const level = p ? ((wide ? ['branch', 'name', 'mark'] : ['name', 'mark']) as Fold[]).find(l => i.narrow - fold(p, H, false, l).width - inner - 12 >= CONTEXT_ROOM) : undefined
  const foldW = p && level ? fold(p, H, false, level).width : 0
  const d = draw(i, { W: i.narrow - foldW, H, ctl: inner })
  const folded = p && level ? fold(p, H, !!d.light, level) : null

  const art = (d.back?.(-EDGE_SIDE, i.width) ?? '') + (folded ? `<g transform="translate(${f(folded.width)} 0)">${d.body}</g>${folded.svg}` : d.body)

  // The plate, in its own coordinates: what fills the card, from where the plate stands on the narrowest card.
  const at = i.narrow - inner
  let plate = d.back ? `<g transform="translate(${f(-at)} 0)">${d.back(at - EDGE_SIDE, inner + 2 * EDGE_SIDE)}</g>` : ''
  plate += d.tail ?? ''
  let words: StripCard['notice'] = null
  if (i.notice) {
    const w = stripNoticeWords(i.notice, wide)
    words = { word: w.word, version: w.version, width: labelWidth(w.word, w.version) }
    plate += `<circle cx="${LAMP_X}" cy="${H / 2}" r="3" fill="${w.color}"/>`
    if (d.light)
      plate += `<text x="${LABEL_X}" y="${f(H / 2 + 4.2)}" font-family='${SANS}' font-size="12" fill="#1d1d1b"><tspan font-weight="700">${esc(w.word)}</tspan>${w.version ? `<tspan fill="#4f4f49"> ${esc(w.version)}</tspan>` : ''}</text>`
  }
  // On a light card the keys stand on dark caps, the toggle's lit at the rim.
  if (d.light)
    for (let k = 0; k < keyCount(i.family); k++) {
      const cx = keyCentre(inner, k)
      plate += `<rect x="${cx - 13}" y="${f(H / 2 - 11.5)}" width="26" height="23" rx="5" fill="#1b1b1c" stroke="#000"/><rect x="${cx - 13}" y="${f(H / 2 - 11.5)}" width="26" height="23" rx="5" fill="none" stroke="${k === 0 ? '#2f6fe4' : '#6a6a64'}" stroke-opacity=".8" stroke-width=".8"/>`
    }

  return {
    art: { source: leftEnd(i.width, d.ground, art, { defs: d.defs, edge: d.edge, height: H, top: STRIP_TOP, below: 7 }), width: i.width },
    plate: rightEnd(inner, noticeW, d.ground, plate, { defs: d.defs, edge: d.edge, rule: d.rule, height: H, top: STRIP_TOP, below: 7, inset: 9 }),
    inner,
    printsNotice: !!d.light,
    notice: words,
    ink: d.ink,
  }
}

/** What a strip shows, for a screen reader. */
export const stripAlt = (n: StripNumbers) =>
  meters(n)
    .map(m => `${m.kind === 'ctx' ? 'Context' : m.kind === 'five' ? '5-hour' : m.kind === 'week' ? 'weekly' : `${n.model?.name ?? ''} weekly`} ${m.v === null ? 'not read yet' : `${Math.round(m.v)}%`}${m.hot && m.kind !== 'ctx' ? ', ahead of pace' : ''}`)
    .concat(extras(n).map(([k, v]) => `${k.toLowerCase()} ${v}`))
    .join(', ')
