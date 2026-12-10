// Mockups for the compact view of every card mode, beside the mod's own full
// cards at the band's real size. Design work, not mod code: nothing in hooks/
// imports this. `bun design/compact/mockups.ts` writes page.html;
// `bun design/compact/mockups.ts check <dir>` also takes pictures of it.

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ART_HEIGHT, CARD_HEIGHT, CORNER, EDGE_SIDE, EDGE_TOP } from '../../hooks/card'
import type { Gauge } from '../../hooks/card'
import { RAIL, clock, dollars, glassArt, glassPlate, short } from '../../hooks/glass'
import { clusterArt, clusterCentre, clusterPlate, driveMode } from '../../hooks/cluster'
import { tunerArt, tunerPlate } from '../../hooks/tuner'
import { boardArt, boardPlate } from '../../hooks/board'
import { lcdArt, lcdPlate } from '../../hooks/lcd'
import { vuArt, vuPlate } from '../../hooks/vu'
import { cockpitArt, cockpitPlate } from '../../hooks/cockpit'
import { panelArt, panelPlate } from '../../hooks/panel'
import { nixieArt, nixiePlate } from '../../hooks/nixie'
import { HN, MONO, P, SANS, T, arc, cl, esc, f } from '../../hooks/instruments'
import { ARRIVAL_MS, LIFT, SKY, TAB_STYLE, projectRoom, tabbedArt, updateTab } from '../../hooks/tab'
import type { TabArt } from '../../hooks/tab'
import { hexOf, monogram } from '../../hooks/project'
import type { UsageBarNotice, UsageBarProject } from '../../types'

const ROOT = join(import.meta.dir, '../..')

// ---------- the example sessions (docs/pictures.ts) ----------

type Numbers = {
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
}
const limit = (percent: number, pace: number, left: string, level: Gauge['level'] = 'ok'): Gauge => ({ percent, pace, left, level })
const SESSIONS = {
  normal: { context: { percent: 62, tokens: 620_000, window: 1_000_000 }, five: limit(34, 0.357, '3h 13m'), seven: limit(58, 0.679, '2d 6h'), model: { name: 'FABLE', gauge: limit(41, 0.679, '2d 6h') }, usd: 21.37, minutes: 318, turns: 61, written: 148_000, read: 2_100_000, cache: 87, tools: 240 },
  sport: { context: { percent: 91, tokens: 910_000, window: 1_000_000 }, five: limit(81, 0.6, '2h 0m', 'ahead'), seven: limit(74, 0.679, '2d 6h'), model: { name: 'FABLE', gauge: limit(88, 0.679, '2d 6h', 'ahead') }, usd: 64.1, minutes: 505, turns: 118, written: 402_000, read: 5_300_000, cache: 91, tools: 611 },
  fresh: { context: null, five: limit(4, 0.1, '4h 30m'), seven: limit(31, 0.679, '2d 6h'), model: { name: 'FABLE', gauge: limit(22, 0.679, '2d 6h') }, usd: null, minutes: 0, turns: 0, written: 0, read: 0, cache: null, tools: 0 },
} satisfies Record<string, Numbers>
type Session = keyof typeof SESSIONS

// ---------- the compact card's size ----------
// The zone's height is a spacer's, in px, and the card is 11 px taller than its zone (82 gives 93, card.ts).
// One row of the app's buttons is about 19.5 px (panel.ts), so a zone of 26 holds one row and one of 45 two.

const STRIP_H = 37
const HALF_H = 56
/** One control in a row: the app's button, a glyph with its padding. */
const KEY = 26

type Kind = 'strip' | 'half' | 'hero'
type Meter = { kind: 'ctx' | 'five' | 'week' | 'model'; key: string; v: number | null; pace: number | null; hot: boolean; left: string | null }
const meters = (n: Numbers): Meter[] => {
  const out: Meter[] = [{ kind: 'ctx', key: 'CTX', v: n.context ? cl(n.context.percent, 0, 100) : null, pace: null, hot: (n.context?.percent ?? 0) >= 90, left: null }]
  const lim = (kind: Meter['kind'], key: string, g: Gauge | null) => g && out.push({ kind, key, v: cl(g.percent, 0, 100), pace: g.pace, hot: g.level !== 'ok', left: g.left })
  lim('five', '5H', n.five)
  lim('week', 'WK', n.seven)
  lim('model', n.model?.name.slice(0, 3) ?? '', n.model?.gauge ?? null)
  return out
}
const extras = (n: Numbers): Array<[string, string]> => [...(n.usd !== null ? ([['COST', dollars(n.usd)]] as Array<[string, string]>) : []), ['TIME', clock(n.minutes)], ['TURNS', String(n.turns)]]
const num = (m: Meter) => (m.v === null ? '–' : String(Math.round(m.v)))
/** The limit nearest its end: what the hero strip shows beside the context. */
const worst = (n: Numbers) => meters(n).filter(m => m.kind !== 'ctx').sort((a, b) => (b.v ?? 0) - (a.v ?? 0))[0]

type Item = { w: number; draw: (x: number) => string }
/** As many items as fit from `x0` to `x1`, in order, the room left over shared out between them up to `maxGap`. */
const lay = (x0: number, x1: number, items: Item[], gap = 14, maxGap = 64) => {
  const shown: Item[] = []
  let used = 0
  for (const it of items) {
    if (used + it.w + (shown.length ? gap : 0) > x1 - x0) break
    used += it.w + (shown.length ? gap : 0)
    shown.push(it)
  }
  const spare = shown.length > 1 ? Math.min(maxGap - gap, (x1 - x0 - used) / (shown.length - 1)) : 0
  let x = x0
  let s = ''
  for (const it of shown) {
    s += it.draw(x)
    x += it.w + gap + spare
  }
  return s
}
/** The items of a strip: every meter, then the session's numbers; in the hero strip the context alone, with the limit nearest its end at the right. */
const row = (n: Numbers, kind: Kind, x0: number, x1: number, meter: (m: Meter) => Item, extra: (e: [string, string]) => Item, gap = 14) => {
  if (kind !== 'hero') return lay(x0, x1, [...meters(n).map(meter), ...extras(n).map(extra)], gap)
  const w = worst(n)
  const tokens: Item[] = n.context ? [extra(['TOKENS', `${short(n.context.tokens)}/${short(n.context.window)}`])] : []
  const end = w ? meter(w) : null
  return lay(x0, x1 - (end ? end.w + gap : 0), [meter(meters(n)[0]!), ...tokens], gap) + (end ? end.draw(x1 - end.w) : '')
}

/** A compact card's drawing: what fills it, the hairline round it, and how its controls are inked. */
type Drawn = { body: string; defs?: string; ground: string; edge: string; ink: string; rule: string; keys?: 'dark' }
type Draw = (n: Numbers, W: number, H: number, ctl: number, kind: Kind) => Drawn

// ---------- Glass ----------

const glass: Draw = (n, W, H, ctl, kind) => {
  const mid = H / 2
  const big = kind === 'half'
  const c = meters(n)[0]!
  const heat = c.v === null ? 0 : c.v
  const glowColor = heat >= 90 ? '#ff4b2e' : heat >= 75 ? '#ff8a2e' : '#ff8a3c'
  const defs = `<radialGradient id="gh" gradientUnits="userSpaceOnUse" cx="${big ? 110 : 90}" cy="${H + 8}" r="${70 + heat * 1.5}"><stop offset="0" stop-color="${glowColor}" stop-opacity="${f(0.08 + (heat / 100) ** 2 * 0.5)}"/><stop offset="1" stop-color="${glowColor}" stop-opacity="0"/></radialGradient>`
  const ticks = (x: number, y0: number, y1: number, w: number, v: number | null) => {
    let s = ''
    const count = Math.round(w / 3)
    for (let k = 0; k <= count; k++) {
      const lit = v !== null && (k / count) * 100 <= v
      const tall = k % 5 === 0
      s += `<line x1="${f(x + k * 3)}" y1="${tall ? y0 : y0 + (y1 - y0) * 0.3}" x2="${f(x + k * 3)}" y2="${y1}" stroke="#fff" stroke-opacity="${lit ? (c.hot ? 1 : 0.92) : 0.16}" stroke-width="1"/>`
    }
    return s
  }
  const meter = (m: Meter): Item => {
    const tone = m.hot ? (m.v !== null && m.v >= 90 ? '#ff5f5f' : '#ffb300') : '#fff'
    if (m.kind === 'ctx') {
      const size = big ? 30 : 19
      const dial = big ? 132 : kind === 'hero' ? 180 : 84
      const fw = (num(m).length * size * 0.6)
      return {
        w: fw + 14 + dial,
        draw: x =>
          T(x, mid + size * 0.36, num(m), { size, weight: 800, fill: m.hot ? '#ffd2c2' : '#fff', spacing: -0.5 }) +
          T(x + fw + 1, mid + size * 0.36, '%', { size: big ? 12 : 9.5, weight: 600, fill: '#8a8a8e' }) +
          ticks(x + fw + 14, mid - (big ? 12 : 7), mid + (big ? 12 : 7), dial, m.v),
      }
    }
    if (big)
      return {
        w: 84,
        draw: x =>
          T(x, 21, m.key, { size: 8, weight: 600, spacing: 0.9, fill: '#8a8a8e' }) +
          T(x + 84, 22, `${num(m)}%`, { size: 12.5, weight: 600, anchor: 'end', fill: tone }) +
          `<rect x="${x}" y="29" width="84" height="3" rx="1.5" fill="#fff" fill-opacity=".14"/><rect x="${x}" y="29" width="${f(0.84 * (m.v ?? 0))}" height="3" rx="1.5" fill="${tone}"/>` +
          (m.pace !== null ? `<rect x="${f(x + 84 * cl(m.pace, 0, 1) - 0.6)}" y="26" width="1.2" height="9" fill="#fff"/>` : '') +
          (m.left ? T(x, 46, m.left, { size: 9.5, fill: '#77777b' }) : ''),
      }
    return {
      w: 102,
      draw: x =>
        T(x, mid + 3, m.key, { size: 8, weight: 600, spacing: 0.9, fill: '#8a8a8e' }) +
        `<rect x="${x + 24}" y="${mid - 1.5}" width="44" height="3" rx="1.5" fill="#fff" fill-opacity=".14"/><rect x="${x + 24}" y="${mid - 1.5}" width="${f(0.44 * (m.v ?? 0))}" height="3" rx="1.5" fill="${tone}"/>` +
        (m.pace !== null ? `<rect x="${f(x + 24 + 44 * cl(m.pace, 0, 1) - 0.6)}" y="${mid - 5}" width="1.2" height="10" fill="#fff"/>` : '') +
        T(x + 74, mid + 4.2, `${num(m)}%`, { size: 12, weight: 600, fill: tone }),
    }
  }
  const extra = ([k, v]: [string, string]): Item =>
    big
      ? { w: Math.max(k.length * 6, v.length * 8) + 4, draw: x => T(x, 21, k, { size: 8, weight: 600, spacing: 0.9, fill: '#8a8a8e' }) + T(x, 41, v, { size: 14, weight: 500, fill: '#e4e4e6' }) }
      : { w: v.length * 6.8 + 2, draw: x => T(x, mid + 4.2, v, { size: 12, fill: '#a9a9ad' }) }
  return { body: `<rect width="${W}" height="${H}" fill="url(#gh)"/>` + row(n, kind, 14, W - ctl - 12, meter, extra, 16), defs, ground: '#050506', edge: 'rgba(255,255,255,.3)', ink: '#9a9a9a', rule: 'rgba(255,255,255,.12)' }
}

// ---------- Cluster ----------

const CL_TONE = {
  eco: { hi: '#d9fff5', body: '#2fc7ad', deep: '#0c5f52', ink: '#4fd8c0' },
  normal: { hi: '#fff4cf', body: '#f0b83c', deep: '#946512', ink: '#f0b83c' },
  sport: { hi: '#ff9a8c', body: '#f0281c', deep: '#860a06', ink: '#ff4b3e' },
}
const cluster: Draw = (n, W, H, ctl) => {
  const mid = H / 2
  const mode = driveMode({ width: W, narrow: W, five: n.five, seven: n.seven, model: n.model, context: n.context, written: n.written, usd: n.usd, turns: n.turns, minutes: n.minutes })
  const tone = CL_TONE[mode]
  const defs = `<linearGradient id="clb" x1="0" x2="1"><stop offset="0" stop-color="${tone.deep}"/><stop offset=".8" stop-color="${tone.body}"/><stop offset="1" stop-color="${tone.hi}"/></linearGradient>`
  // A bar of slanted cells, as the cluster's bars are cut; the fill runs to `v`.
  const bar = (x: number, w: number, h: number, v: number | null, id: string) => {
    const cells = Math.round(w / 7)
    const slant = h * 0.45
    let cut = ''
    for (let k = 0; k < cells; k++) cut += `M${f(x + k * 7 + slant)} ${mid - h / 2}h5.4l${-slant} ${h}h-5.4z`
    return (
      `<clipPath id="${id}"><path d="${cut}"/></clipPath><g clip-path="url(#${id})"><rect x="${x}" y="${mid - h / 2}" width="${w + slant}" height="${h}" fill="#2a2a2c"/>` +
      (v !== null ? `<rect x="${x}" y="${mid - h / 2}" width="${f(((w + slant) * v) / 100)}" height="${h}" fill="url(#clb)"/>` : '') +
      '</g>'
    )
  }
  const pair = (x: number, value: string, unit: string, size = 14) => T(x, mid + size * 0.36, value, { size, weight: 600, fill: '#fff' }) + T(x + value.length * size * 0.58 + 1, mid + size * 0.36, unit, { size: 8.5, fill: '#9a9a9e' })
  const meter = (m: Meter): Item =>
    m.kind === 'ctx'
      ? { w: 150, draw: x => bar(x, 98, 15, m.v, 'clc') + pair(x + 112, num(m), '%', 17) }
      : { w: 96, draw: x => T(x, mid + 3, m.key, { size: 8, weight: 600, spacing: 0.9, fill: '#9a9a9e' }) + bar(x + 22, 35, 9, m.v, `cl${m.kind}`) + pair(x + 66, num(m), '%', 13) }
  const word = mode.toUpperCase()
  const ww = word.length * 7.6 + 8
  const drive: Item = {
    w: ww,
    draw: x =>
      `<line x1="${x}" y1="${mid - 9.5}" x2="${x + ww}" y2="${mid - 9.5}" stroke="${mode === 'sport' ? '#ff5246' : '#fff'}" stroke-width="1"/><line x1="${x}" y1="${mid + 9.5}" x2="${x + ww}" y2="${mid + 9.5}" stroke="${mode === 'sport' ? '#ff5246' : '#fff'}" stroke-width="1"/>` +
      T(x + ww / 2, mid + 3.6, word, { size: 10, weight: 700, spacing: 1.6, anchor: 'middle', fill: tone.ink }),
  }
  const extra = ([, v]: [string, string]): Item => ({ w: v.length * 7.4, draw: x => T(x, mid + 4.4, v, { size: 12.5, weight: 500, fill: '#e2e2e4' }) })
  const ms = meters(n).map(meter)
  const items = [ms[0]!, drive, ...ms.slice(1), ...extras(n).map(extra)]
  return { body: lay(14, W - ctl - 12, items, 16), defs, ground: '#050505', edge: mode === 'sport' ? 'rgba(255,120,110,.55)' : 'rgba(255,255,255,.22)', ink: '#9a9a9a', rule: 'rgba(255,255,255,.12)' }
}

// ---------- Tuner ----------

const tuner: Draw = (n, W, H, ctl) => {
  const CREAM = '#efe6cf'
  const AMBER = '#ffb21e'
  const mid = H / 2
  const lims = meters(n).filter(m => m.kind !== 'ctx')
  const limW = 90
  const room = W - ctl - 12
  // The dial takes what the limits leave; a narrow card drops limits from the end to keep at least 150 px of dial.
  const shown = lims.slice(0, Math.max(0, Math.min(lims.length, Math.floor((room - 62 - 130) / (limW + 10)))))
  const x1 = room - shown.length * (limW + 10)
  // The context's figure stands before the dial, as on every strip; the dial begins after it.
  const x0 = 66
  const window = n.context?.window ?? 1_000_000
  const at = (tokens: number) => x0 + ((x1 - x0 - 8) * tokens) / window
  let s = ''
  const step = window / 50
  for (let k = 0; k <= 50; k++) s += `<line x1="${f(at(k * step))}" y1="5" x2="${f(at(k * step))}" y2="${k % 5 === 0 ? 12 : 8.5}" stroke="${CREAM}" stroke-opacity="${k % 5 === 0 ? 0.9 : 0.5}" stroke-width="${k % 5 === 0 ? 1.1 : 0.8}"/>`
  const every = x1 - x0 > 420 ? 1 : x1 - x0 > 200 ? 2 : 5
  for (let k = 0; k <= 10; k += every) s += T(at((k * window) / 10), 26, k === 0 ? '0' : short((k * window) / 10), { size: 9.5, anchor: 'middle', fill: CREAM, opacity: 0.85, font: HN, extra: ' stroke="#0c0b09" stroke-width="3" paint-order="stroke"' })
  let needle = ''
  if (n.context) {
    const nx = at(n.context.tokens)
    needle =
      `<rect x="${f(nx - 60)}" y="0" width="120" height="${H}" fill="url(#tnb)"/><rect x="${f(nx - 3)}" y="2" width="6" height="15" fill="${AMBER}" opacity=".5" filter="url(#tng)"/>` +
      `<rect x="${f(nx - 0.9)}" y="2" width="1.8" height="15" fill="${AMBER}"/>` +
      `<path d="M${f(nx - 4)} 2h8l-4 5z" fill="${AMBER}"/>`
  }
  const c0 = meters(n)[0]!
  s += T(14, mid + 6, num(c0), { size: 18, weight: 500, fill: c0.hot ? '#ff7a5c' : AMBER, font: HN }) + T(14 + num(c0).length * 10.2 + 1, mid + 6, '%', { size: 9.5, fill: CREAM, opacity: 0.7, font: HN })
  const defs = `<filter id="tng" x="-300%" y="-20%" width="700%" height="140%"><feGaussianBlur stdDeviation="2.4"/></filter><radialGradient id="tnb"><stop offset="0" stop-color="${AMBER}" stop-opacity=".16"/><stop offset="1" stop-color="${AMBER}" stop-opacity="0"/></radialGradient>`
  shown.forEach((m, k) => {
    const x = x1 + 10 + k * (limW + 10)
    s += `<line x1="${x - 5}" y1="8" x2="${x - 5}" y2="${H - 8}" stroke="${CREAM}" stroke-opacity=".12"/>` + T(x, mid + 3, m.key, { size: 8, weight: 700, spacing: 0.7, fill: CREAM, opacity: 0.6, font: HN })
    const sx = x + 20
    for (let t = 0; t <= 10; t++) s += `<line x1="${f(sx + t * 3.6)}" y1="${mid - 2}" x2="${f(sx + t * 3.6)}" y2="${mid + (t % 5 === 0 ? 5 : 2.5)}" stroke="${CREAM}" stroke-opacity=".6" stroke-width=".8"/>`
    s += `<rect x="${f(sx + 0.36 * (m.v ?? 0) - 0.8)}" y="${mid - 7}" width="1.6" height="14" fill="${m.hot ? '#ff5a3c' : AMBER}"/>`
    if (m.pace !== null) s += `<path d="M${f(sx + 36 * cl(m.pace, 0, 1) - 3)} ${mid - 11}h6l-3 4z" fill="none" stroke="${CREAM}" stroke-width=".9"/>`
    s += T(x + limW, mid + 4, `${num(m)}%`, { size: 11.5, anchor: 'end', fill: m.hot ? '#ff7a5c' : CREAM, font: HN })
  })
  return { body: needle + s, defs, ground: '#0c0b09', edge: 'rgba(239,230,207,.28)', ink: '#a39c8a', rule: 'rgba(239,230,207,.12)' }
}

// ---------- Board ----------

const board: Draw = (n, W, H, ctl) => {
  const mid = H / 2
  const defs = `<linearGradient id="bdf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2c2f"/><stop offset=".5" stop-color="#242427"/><stop offset=".5" stop-color="#1b1b1d"/><stop offset="1" stop-color="#202023"/></linearGradient>`
  const flaps = (x: number, text: string, color = '#f2f2f2') =>
    [...text]
      .map((ch, k) => {
        const fx = x + k * 14
        return (
          `<rect x="${fx}" y="${mid - 11.5}" width="12.5" height="23" rx="2" fill="url(#bdf)"/>` +
          T(fx + 6.25, mid + 5.4, ch, { size: 15, weight: 500, anchor: 'middle', fill: color, font: HN }) +
          `<line x1="${fx}" y1="${mid}" x2="${fx + 12.5}" y2="${mid}" stroke="#000" stroke-opacity=".75" stroke-width=".9"/>`
        )
      })
      .join('')
  const cell = (head: string, text: string, color?: string): Item => {
    const hw = head.length * 6 + 6
    return { w: hw + text.length * 14 - 1.5, draw: x => T(x, mid + 3, head, { size: 8, weight: 600, spacing: 0.8, fill: '#a9a9ae' }) + flaps(x + hw, text, color) }
  }
  const meter = (m: Meter) => cell(m.key, `${num(m).padStart(2, ' ')}%`, m.hot ? (m.v !== null && m.v >= 90 ? '#ff5a3c' : '#ffb300') : undefined)
  const extra = ([k, v]: [string, string]) => cell(k, v)
  return { body: row(n, 'strip', 14, W - ctl - 12, meter, extra, 16), defs, ground: '#0b0b0c', edge: 'rgba(255,255,255,.24)', ink: '#9a9a9a', rule: 'rgba(255,255,255,.12)' }
}

// ---------- VU ----------

const VU = { ground: '#120d08', print: '#f6d9a0', dim: '#c9a06a' }
const VU_INK = '#2a1d10'
const VU_RED = '#c4321c'
const VU_DEFS =
  `<radialGradient id="vuGlow" cx="50%" cy="95%" r="90%"><stop offset="0" stop-color="#fff3d4"/><stop offset=".55" stop-color="#f2d595"/><stop offset="1" stop-color="#c3924a"/></radialGradient>` +
  `<linearGradient id="vuEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7dfa8"/><stop offset="1" stop-color="#d3a25a"/></linearGradient>` +
  `<filter id="vuLed" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
  `<radialGradient id="vuSpill" cx="160" cy="30" r="260" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffb24a" stop-opacity=".16"/><stop offset="1" stop-color="#ffb24a" stop-opacity="0"/></radialGradient>`
/** An edgewise meter (vu.ts), at any height. */
const edgewise = (x: number, y: number, w: number, h: number, v: number | null, pace: number | null, peak: boolean) => {
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5" fill="url(#vuEdge)" stroke="#3a2a18"/>`
  for (let k = 0; k <= 10; k++) {
    const tx = x + 4 + ((w - 8) * k) / 10
    s += `<line x1="${f(tx)}" y1="${y + 2}" x2="${f(tx)}" y2="${y + (k % 5 ? 5 : 7.5)}" stroke="${k >= 8 ? VU_RED : VU_INK}" stroke-width=".8"/>`
  }
  s += `<rect x="${f(x + 4 + (w - 8) * 0.8)}" y="${y + 1.2}" width="${f((w - 8) * 0.2)}" height="1.8" fill="${VU_RED}"/>`
  const nx = x + 4 + ((w - 8) * (v ?? 0)) / 100
  s += `<line x1="${f(nx + 1)}" y1="${y + 3}" x2="${f(nx + 1)}" y2="${y + h - 1}" stroke="#000" stroke-opacity=".2" stroke-width="1.6"/><line x1="${f(nx)}" y1="${y + 2}" x2="${f(nx)}" y2="${y + h - 1.5}" stroke="${peak ? '#b3261e' : '#17110a'}" stroke-width="1.5"/>`
  if (pace !== null) s += `<path d="M${f(x + 4 + (w - 8) * cl(pace, 0, 1) - 3)} ${y - 4.4}h6l-3 3.6z" fill="#6fa4ff"/>`
  return s + `<rect x="${x}" y="${y}" width="${w}" height="${f(h * 0.4)}" rx="2.5" fill="#fff" opacity=".1"/>`
}
/** A meter face (vu.ts), at any size. */
const face = (id: string, x: number, y: number, w: number, h: number, label: string, v: number | null, pace: number | null, peak: boolean) => {
  const cx = x + w / 2
  const cy = y + h + 30
  const r = h + 10
  const sweep = Math.min(42, (Math.asin(Math.min(0.95, (w / 2 - 12) / r)) * 180) / Math.PI)
  const A = (t: number) => -sweep + (2 * sweep * t) / 100
  let s = `<clipPath id="${id}c"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/></clipPath><g clip-path="url(#${id}c)"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#vuGlow)"/>`
  s += `<path d="${arc(cx, cy, r, A(0), A(80))}" fill="none" stroke="${VU_INK}" stroke-width="1.1"/><path d="${arc(cx, cy, r + 2.2, A(80), A(100))}" fill="none" stroke="${VU_RED}" stroke-width="4"/>`
  for (let t = 0; t <= 100; t += 10) {
    const [a, b] = P(cx, cy, r, A(t))
    const [c, d] = P(cx, cy, r + (t % 20 ? 4 : 6.5), A(t))
    s += `<line x1="${f(a)}" y1="${f(b)}" x2="${f(c)}" y2="${f(d)}" stroke="${t >= 80 ? VU_RED : VU_INK}" stroke-width="1"/>`
  }
  if (pace !== null) {
    const [a, b] = P(cx, cy, r - 8, A(cl(pace, 0, 1) * 100))
    const [c, d] = P(cx, cy, r - 1, A(cl(pace, 0, 1) * 100))
    s += `<line x1="${f(a)}" y1="${f(b)}" x2="${f(c)}" y2="${f(d)}" stroke="#1f5fbf" stroke-width="2.4" stroke-linecap="round"/>`
  }
  const [nx, ny] = P(cx, cy, r + 8, A(v ?? 0))
  s += `<line x1="${f(cx)}" y1="${f(cy)}" x2="${f(nx)}" y2="${f(ny)}" stroke="#17110a" stroke-width="1.3"/>`
  const halo = ' stroke="#f4dca4" stroke-width="4" paint-order="stroke" stroke-linejoin="round"'
  s += T(x + 7, y + h - 5, label, { size: 6.5, spacing: 1, weight: 600, fill: '#5a4326', extra: halo })
  s += T(x + w - 7, y + h - 5, v === null ? '–' : `${Math.round(v)}%`, { size: 10, weight: 700, anchor: 'end', fill: peak ? '#b3261e' : VU_INK, font: HN, extra: halo })
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="3"/></g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="none" stroke="#3a2a18" stroke-width="1.3"/>`
  return s
}
const vu: Draw = (n, W, H, ctl, kind) => {
  const mid = H / 2
  const tight = W < 420
  const meter = (m: Meter, mw = m.kind === 'ctx' ? (kind === 'hero' ? 190 : tight ? 56 : 86) : tight ? 44 : 58): Item => ({
    w: 24 + mw + (tight ? 36 : 40),
    draw: x =>
      T(x, mid + 3, m.key, { size: 7.5, weight: 700, spacing: 0.6, fill: VU.dim }) +
      edgewise(x + 24, mid - 8.5, mw, 17, m.v, m.pace, m.hot) +
      (m.kind === 'ctx' ? `<circle cx="${x + 24 + mw - 6}" cy="${mid + 4}" r="2.2" fill="${m.hot ? '#ff3a1c' : '#5a2a1a'}"${m.hot ? ' filter="url(#vuLed)"' : ''}/>` : '') +
      T(x + 24 + mw + 7, mid + 4.4, `${num(m)}%`, { size: 12.5, font: HN, fill: m.hot ? '#ff6a4a' : VU.print }),
  })
  const extra = ([k, v]: [string, string]): Item =>
    kind === 'half'
      ? { w: Math.max(k.length * 6, v.length * 9) + 4, draw: x => T(x, 21, k, { size: 7.5, weight: 600, spacing: 1.2, fill: VU.dim }) + T(x, 42, v, { size: 17, weight: 300, font: HN, fill: VU.print }) }
      : { w: v.length * 7.2 + 2, draw: x => T(x, mid + 4.6, v, { size: 13, weight: 300, font: HN, fill: VU.print }) }
  let body = `<rect width="${W}" height="${H}" fill="url(#vuSpill)"/>`
  if (kind === 'half') {
    const ms = meters(n)
    const faces = ms.filter(m => m.kind === 'ctx' || m.kind === 'five')
    faces.forEach((m, k) => (body += face(`hf${k}`, 10 + k * 126, 7, 118, 42, m.kind === 'ctx' ? 'CONTEXT' : '5-HOUR', m.v, m.pace, m.hot)))
    const rest = ms.filter(m => m.kind === 'week' || m.kind === 'model')
    const rx = 10 + faces.length * 126 + 8
    rest.forEach((m, k) => (body += T(rx, 19 + k * 22 + 3.4, m.key, { size: 7.5, weight: 700, spacing: 0.6, fill: VU.dim }) + edgewise(rx + 24, 19 + k * 22 - 6, 52, 13, m.v, m.pace, m.hot) + T(rx + 82, 19 + k * 22 + 4.4, `${num(m)}%`, { size: 11.5, font: HN, fill: m.hot ? '#ff6a4a' : VU.print })))
    body += lay(rx + 132, W - ctl - 12, extras(n).map(extra), 18)
  } else body += row(n, kind, 14, W - ctl - 12, m => meter(m), extra, 14)
  return { body, defs: VU_DEFS, ground: VU.ground, edge: 'rgba(246,217,160,.26)', ink: '#a8946f', rule: 'rgba(246,217,160,.12)' }
}

// ---------- Nixie ----------

const NX = { lit: '#ffb15a', ghost: '#6b4a38', label: '#cfa582', red: '#ff5a3a' }
const NX_DEFS =
  `<filter id="nxg" x="-60%" y="-40%" width="220%" height="180%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
  `<filter id="nxs" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.1" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
  `<linearGradient id="nxGlass" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".3" stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>` +
  `<pattern id="nxMesh" width="4" height="6.93" patternUnits="userSpaceOnUse"><path d="M0 0l2 3.46L0 6.93M4 0L2 3.46L4 6.93" fill="none" stroke="#8a6a50" stroke-width=".3"/></pattern>`
const nixie: Draw = (n, W, H, ctl) => {
  const mid = H / 2
  const tube = (x: number, ch: string, red: boolean) => {
    const w = 16
    const y = mid - 14
    const h = 28
    const wire = (g: string, ghost: boolean) =>
      `<text x="${x + w / 2}" y="${mid + 6.4}" text-anchor="middle" font-family='${HN}' font-weight="200" font-size="18" fill="none" stroke="${ghost ? NX.ghost : red ? NX.red : NX.lit}" stroke-width="${ghost ? 0.45 : 1.3}"${ghost ? ' stroke-opacity=".5"' : ' filter="url(#nxg)"'}>${g}</text>`
    return (
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6.5" fill="#110c0a" stroke="#3d342d" stroke-width=".8"/><rect x="${x + 2.5}" y="${y + 4}" width="${w - 5}" height="${h - 8}" rx="3" fill="url(#nxMesh)" opacity=".5"/>` +
      (/\d/.test(ch) ? '0123456789'.split('').filter(g => g !== ch).map(g => wire(g, true)).join('') : '') +
      (ch.trim() ? wire(ch, false) : '') +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6.5" fill="url(#nxGlass)"/>`
    )
  }
  const meter = (m: Meter): Item => {
    if (m.kind === 'ctx') {
      const digits = num(m).padStart(2, ' ')
      const tw = digits.length * 18
      return {
        w: tw + 26,
        draw: x =>
          [...digits].map((ch, k) => tube(x + k * 18, ch === '–' ? '-' : ch, m.hot)).join('') +
          T(x + tw + 2, mid + 5, '%', { size: 11, weight: 300, font: HN, fill: m.hot ? NX.red : NX.lit, extra: ' filter="url(#nxs)"' }) +
          `<ellipse cx="${x + tw + 19}" cy="${mid}" rx="3.2" ry="4.6" fill="#1a130f" stroke="#5a4a3d" stroke-width=".8"/><circle cx="${x + tw + 19}" cy="${mid}" r="${m.hot ? 2 : 1.5}" fill="${m.hot ? '#ff4a2a' : '#4a2a20'}"${m.hot ? ' filter="url(#nxs)"' : ''}/>`,
      }
    }
    return {
      w: 112,
      draw: x =>
        T(x, mid + 3, m.key, { size: 7.5, weight: 600, spacing: 0.9, fill: NX.label }) +
        `<rect x="${x + 22}" y="${mid - 4.5}" width="54" height="9" rx="4.5" fill="#17110e" stroke="#3d342d" stroke-width=".8"/><rect x="${x + 26}" y="${mid - 1}" width="46" height="2" fill="${NX.ghost}" fill-opacity=".5"/>` +
        `<rect x="${x + 26}" y="${mid - 1.5}" width="${f(Math.max(1, 0.46 * (m.v ?? 0)))}" height="3" rx="1.5" fill="${m.hot ? '#ff4a2a' : '#ff8a2e'}" filter="url(#nxs)"/>` +
        (m.pace !== null ? `<rect x="${f(x + 25.4 + 46 * cl(m.pace, 0, 1))}" y="${mid - 8}" width="1.2" height="4.5" fill="#d8c8b8"/>` : '') +
        T(x + 83, mid + 4.6, `${num(m)}%`, { size: 13, weight: 300, font: HN, fill: m.hot ? NX.red : NX.lit, extra: ' filter="url(#nxs)"' }),
    }
  }
  const extra = ([, v]: [string, string]): Item => ({ w: v.length * 7.4 + 2, draw: x => T(x, mid + 4.8, v, { size: 13.5, weight: 300, font: HN, fill: NX.lit, extra: ' filter="url(#nxs)"' }) })
  return { body: row(n, 'strip', 12, W - ctl - 12, meter, extra, 16), defs: NX_DEFS, ground: '#0b0908', edge: 'rgba(255,177,90,.2)', ink: '#a08468', rule: 'rgba(255,177,90,.1)' }
}

// ---------- Cockpit ----------

const CK = { ground: '#0b0e11', panel: '#151a1f', line: '#2f363e', white: '#e8ecef', cyan: '#29d6e6', green: '#3fe05a', magenta: '#ff4fd8', amber: '#f5b800', red: '#ff3b30' }
const cockpit: Draw = (n, W, H, ctl) => {
  const mid = H / 2
  const meter = (m: Meter): Item => {
    if (m.kind === 'ctx') {
      const tw = W < 420 ? 84 : 104
      return {
        w: 28 + tw,
        draw: x => {
          const tx = x + 28
          const c = m.v ?? 0
          const at = (v: number) => tx + tw / 2 + (v - c) * 2.4
          let s = T(x, mid + 3, 'CTX', { size: 8, font: MONO, fill: CK.cyan, spacing: 0.5 })
          s += `<clipPath id="ckt"><rect x="${tx}" y="${mid - 11.5}" width="${tw}" height="23" rx="2.5"/></clipPath><rect x="${tx}" y="${mid - 11.5}" width="${tw}" height="23" rx="2.5" fill="${CK.panel}" stroke="${CK.line}"/><g clip-path="url(#ckt)">`
          if (m.v !== null)
            for (let v = 0; v <= 100; v += 5) {
              s += `<line x1="${f(at(v))}" y1="${mid + 11.5}" x2="${f(at(v))}" y2="${mid + (v % 10 ? 8 : 5.5)}" stroke="${v >= 90 ? CK.red : CK.white}" stroke-opacity=".8"/>`
              if (v % 20 === 0 && Math.abs(at(v) - tx - tw / 2) > 26 && at(v) > tx + 7 && at(v) < tx + tw - 7) s += T(at(v), mid - 2.5, String(v), { size: 7.5, font: MONO, anchor: 'middle', fill: CK.white, opacity: 0.7 })
            }
          s += `</g><rect x="${tx + tw / 2 - 17}" y="${mid - 9}" width="34" height="18" rx="1.5" fill="#000" stroke="${m.hot ? CK.red : CK.white}" stroke-width="1.1"/>`
          s += T(tx + tw / 2, mid + 4.4, m.v === null ? '––' : num(m), { size: 12.5, font: MONO, weight: 600, anchor: 'middle', fill: m.hot ? CK.red : CK.white })
          return s
        },
      }
    }
    const fill = m.v !== null && m.v >= 90 ? CK.red : m.hot ? CK.amber : CK.green
    return {
      w: 118,
      draw: x =>
        T(x, mid + 3, m.key, { size: 8, font: MONO, fill: CK.cyan, spacing: 0.5 }) +
        `<rect x="${x + 22}" y="${mid - 4}" width="54" height="8" fill="${CK.panel}" stroke="${CK.line}"/><rect x="${x + 22}" y="${mid - 4}" width="${f(0.54 * (m.v ?? 0))}" height="8" fill="${fill}"/>` +
        `<rect x="${f(x + 22 + 54 * 0.75)}" y="${mid + 5}" width="${f(54 * 0.15)}" height="1.6" fill="${CK.amber}"/><rect x="${f(x + 22 + 54 * 0.9)}" y="${mid + 5}" width="${f(54 * 0.1)}" height="1.6" fill="${CK.red}"/>` +
        (m.pace !== null ? `<path d="M${f(x + 22 + 54 * cl(m.pace, 0, 1) - 3.5)} ${mid - 9.5}h7l-3.5 5z" fill="${CK.magenta}"/>` : '') +
        `<rect x="${x + 82}" y="${mid - 8}" width="34" height="16" rx="1.5" fill="none" stroke="${CK.line}"/>` +
        T(x + 99, mid + 4, `${num(m)}%`, { size: 10.5, font: MONO, anchor: 'middle', fill: fill === CK.green ? CK.white : fill }),
    }
  }
  const extra = ([, v]: [string, string]): Item => ({ w: v.length * 7.3, draw: x => T(x, mid + 4.2, v, { size: 12, font: MONO, fill: CK.white }) })
  const ms = meters(n)
  const caution = ms[0]!.hot ? { word: 'CTX', color: CK.red } : ms.some(m => m.hot) ? { word: 'LIMIT', color: CK.amber } : null
  const box: Item[] = caution ? [{ w: caution.word.length * 6.6 + 14, draw: x => `<rect x="${x}" y="${mid - 9}" width="${caution.word.length * 6.6 + 14}" height="18" rx="2" fill="${caution.color}" fill-opacity=".14" stroke="${caution.color}" stroke-width="1.2"/>` + T(x + (caution.word.length * 6.6 + 14) / 2, mid + 3.6, caution.word, { size: 9.5, font: MONO, weight: 700, anchor: 'middle', fill: caution.color }) }] : []
  const end = box[0]
  return { body: lay(12, W - ctl - 12 - (end ? end.w + 14 : 0), [...ms.map(meter), ...extras(n).map(extra)], 14) + (end ? end.draw(W - ctl - 12 - end.w) : ''), ground: CK.ground, edge: 'rgba(232,236,239,.24)', ink: '#8f989f', rule: 'rgba(232,236,239,.12)' }
}

// ---------- LCD ----------

/** The 5 x 7 font of lcd.ts, read from its source: the table is not exported. */
const LCD_FONT: Record<string, string> = new Function(`return ${/const FONT: Record<string, string> = (\{[\s\S]*?\n\})/.exec(readFileSync(join(ROOT, 'hooks/lcd.ts'), 'utf8'))![1]}`)()
LCD_FONT['-'] ??= '00000000000000001110000000000000000'
const lcd: Draw = (n, W, H, ctl, kind) => {
  const ms = meters(n)
  const hotAny = ms.some(m => m.hot)
  const light = hotAny ? { top: '#f3c14a', foot: '#dc9c2c', ink: '#2a1504', ghost: 'rgba(42,21,4,.08)' } : { top: '#c3da55', foot: '#a6c13a', ink: '#1b2507', ghost: 'rgba(27,37,7,.075)' }
  const sx = 6
  const sw = W - ctl - sx - 2
  const pitch = kind === 'half' ? 2.2 : 2.5
  const d = pitch - 0.5
  const cells = Math.floor((sw - 14) / (pitch * 6))
  const lit: string[] = []
  const ghost: string[] = []
  const put = (line: string, y: number) => {
    for (let c = 0; c < cells; c++) {
      const bits = LCD_FONT[line[c] ?? ' '] ?? ''
      for (let r = 0; r < 7; r++)
        for (let k = 0; k < 5; k++) {
          const p = `M${f(sx + 8 + c * pitch * 6 + k * pitch)} ${f(y + r * pitch)}h${d}v${d}h-${d}z`
          const on = line[c] === '█' ? r >= 1 && r <= 5 : line[c] === '░' ? r === 5 : bits[r * 5 + k] === '1'
          ;(on ? lit : ghost).push(p)
        }
    }
  }
  const bar = (v: number | null, len: number) => '█'.repeat(Math.round(((v ?? 0) / 100) * len)).padEnd(len, '░')
  const seg = (m: Meter) => `${m.key} ${num(m).replace('–', '-')}%`
  /** The segments that fit on one line, two spaces apart, dropped from the end. */
  const line = (segs: string[]) => {
    const out = [...segs]
    while (out.length > 1 && out.join('  ').length > cells) out.pop()
    return out.join('  ')
  }
  const ex = extras(n).map(e => e[1])
  if (kind === 'half') {
    const first = `${seg(ms[0]!)} `
    put(line([first + bar(ms[0]!.v, Math.max(4, Math.min(16, cells - first.length - ex.slice(0, 2).join('  ').length - 4))), ...ex.slice(0, 2)]), 9)
    put(line(ms.slice(1).map(m => `${seg(m)}${m.left ? ` ${m.left.replace(/ /g, '').toUpperCase()}` : ''}`)), 9 + 9 * pitch + 2)
  } else if (kind === 'hero') {
    const w = worst(n)
    const end = w ? seg(w) : ''
    const first = `${seg(ms[0]!)} `
    put((first + bar(ms[0]!.v, Math.max(4, cells - first.length - end.length - 3))).padEnd(cells - end.length) + end, (H - 7 * pitch) / 2 + 0.25)
  } else {
    const all = [seg(ms[0]!), ...ms.slice(1).map(seg), ...ex]
    const spare = cells - line(all).length
    put(line(spare >= 12 && line(all) === all.join('  ') ? [`${seg(ms[0]!)} ${bar(ms[0]!.v, Math.min(12, spare - 2))}`, ...all.slice(1)] : all), (H - 7 * pitch) / 2 + 0.25)
  }
  const defs = `<linearGradient id="lcb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light.top}"/><stop offset="1" stop-color="${light.foot}"/></linearGradient>`
  const body =
    `<rect x="${sx}" y="5" width="${sw}" height="${H - 10}" rx="3" fill="url(#lcb)"/><rect x="${sx}" y="5" width="${sw}" height="${H - 10}" rx="3" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="2"/>` +
    `<path d="${ghost.join('')}" fill="${light.ghost}"/><path d="${lit.join('')}" fill="${light.ink}"/>`
  return { body, defs, ground: '#0f100e', edge: 'rgba(255,255,255,.16)', ink: '#8f8f8f', rule: 'rgba(255,255,255,0)' }
}

// ---------- Panel ----------

const PM = { m0: '#e6e6e1', m1: '#cfcfc9', ink: '#1d1d1b', sub: '#4f4f49' }
const KNOB: Record<Meter['kind'], string> = { ctx: '#2f6fe4', five: '#22a86a', week: '#f4f4f0', model: '#ff6a1f' }
const panel: Draw = (n, W, H, ctl) => {
  const mid = H / 2
  const defs =
    `<linearGradient id="al" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PM.m0}"/><stop offset="1" stop-color="${PM.m1}"/></linearGradient>` +
    `<pattern id="br" width="400" height="3" patternUnits="userSpaceOnUse"><rect width="400" height="1" fill="#000" opacity=".025"/></pattern><filter id="ks" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1"/></filter>`
  const meter = (m: Meter): Item => ({
    w: 80,
    draw: x => {
      const cx = x + 14
      const A = (t: number) => -135 + (270 * t) / 100
      const white = m.kind === 'week'
      const ring = m.hot ? '#ff3b30' : white ? PM.ink : KNOB[m.kind]
      let s = `<path d="${arc(cx, mid, 12.5, A(0), A(100))}" fill="none" stroke="#b9b9b3" stroke-width="2.6" stroke-linecap="round"/>`
      if (m.v !== null) s += `<path d="${arc(cx, mid, 12.5, A(0), A(Math.max(0.5, m.v)))}" fill="none" stroke="${ring}" stroke-width="2.6" stroke-linecap="round"/>`
      if (m.pace !== null) {
        const [a, b] = P(cx, mid, 12.5, A(cl(m.pace, 0, 1) * 100))
        s += `<circle cx="${f(a)}" cy="${f(b)}" r="1.9" fill="${PM.ink}" stroke="${PM.m0}" stroke-width=".7"/>`
      }
      s += `<circle cx="${cx + 0.8}" cy="${mid + 1.4}" r="8" fill="#000" opacity=".3" filter="url(#ks)"/><circle cx="${cx}" cy="${mid}" r="8" fill="${KNOB[m.kind]}"${white ? ' stroke="#b0b0aa" stroke-width=".8"' : ''}/>`
      const [a, b] = P(cx, mid, 2.5, A(m.v ?? 0))
      const [c, d] = P(cx, mid, 6.6, A(m.v ?? 0))
      s += `<line x1="${f(a)}" y1="${f(b)}" x2="${f(c)}" y2="${f(d)}" stroke="${white ? PM.ink : '#fff'}" stroke-width="1.8" stroke-linecap="round"/>`
      s += T(x + 33, mid - 3, m.key, { size: 7.5, spacing: 0.6, fill: PM.sub, font: SANS }) + T(x + 33, mid + 9.5, `${num(m)}%`, { size: 12, weight: 700, fill: m.hot ? '#e0342a' : PM.ink, font: SANS })
      return s
    },
  })
  // The session's numbers on one black screen, as many as fit.
  const ex = extras(n).map(e => e[1])
  const screen = (count: number): Item => {
    const text = ex.slice(0, count).join('   ')
    const w = text.length * 6.7 + 18
    return { w, draw: x => `<rect x="${x}" y="${mid - 11}" width="${w}" height="22" rx="3" fill="#060606" stroke="#000"/>` + T(x + w / 2, mid + 4, text, { size: 11, font: MONO, anchor: 'middle', fill: '#f2f2ee' }) }
  }
  const ms = meters(n).map(meter)
  const room = W - ctl - 14 - 12
  const need = ms.reduce((sum, m) => sum + m.w + 12, 0)
  const count = [3, 2, 1].find(c => need + screen(c).w <= room) ?? 0
  const body = `<rect width="${W}" height="${H}" fill="url(#al)"/><rect width="${W}" height="${H}" fill="url(#br)"/>` + lay(14, W - ctl - 12, count ? [...ms, screen(count)] : ms, 12)
  return { body, defs, ground: PM.m1, edge: 'rgba(0,0,0,.22)', ink: '#cfcfca', rule: 'rgba(0,0,0,0)', keys: 'dark' }
}

const DRAW = { glass, cluster, tuner, board, vu, nixie, cockpit, lcd, panel } satisfies Record<string, Draw>
type CardMode = keyof typeof DRAW
type Mode = CardMode | 'classic'
const GLYPH: Record<Mode, string> = { glass: '◐', cluster: '◒', tuner: '◓', board: '▦', classic: '◑', vu: '◠', nixie: '◍', cockpit: '△', lcd: '▤', panel: '◎' }
const NAME: Record<Mode, string> = { glass: 'Glass', cluster: 'Cluster', tuner: 'Tuner', board: 'Board', classic: 'Classic', vu: 'VU', nixie: 'Nixie', cockpit: 'Cockpit', lcd: 'LCD', panel: 'Panel' }
const ORDER: Mode[] = ['glass', 'cluster', 'tuner', 'board', 'classic', 'vu', 'nixie', 'cockpit', 'lcd', 'panel']

// ---------- laying a card out ----------

const PROJECT: UsageBarProject = { name: 'claude-usage-bar', owner: 'behkha', branch: 'main', revision: null, worktree: null, repo: true }
const NOTICE: UsageBarNotice = { version: '0.2.0', phase: 'available', since: 0 }
const uri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
const img = (src: string, w: number, h: number, style: string) => `<img alt="" src="${uri(src)}" width="${w}" height="${h}" style="${style};max-width:none">`
/** The toggle's faces: in the full card it shows the low card it leads to, in the compact one the tall card. */
const TO_COMPACT = '▂'
const TO_FULL = '▆'
/** Claude FM's key while it plays: the equalizer itself. */
const EQ = 'eq'

type Opts = { family?: boolean; fm?: boolean; kind?: Kind; tabs?: 'above' | 'folded'; noToggle?: boolean; only?: boolean }
/** The controls of a compact card, right to left: the toggle, Claude FM, the mode, the child sessions. */
const controls = (mode: Mode, o: Opts) => [...(o.noToggle ? [] : [TO_FULL]), ...(o.only ? [] : [o.fm ? EQ : '♪', GLYPH[mode]]), ...(o.family ? ['3▸'] : [])]
const controlWidth = (mode: Mode, o: Opts, H: number) => {
  const count = controls(mode, o).length
  return H >= HALF_H ? Math.ceil(count / 2) * KEY + 10 : count * KEY + 10
}
const eq = (x: number, y: number) => [5, 10, 4, 8].map((h, k) => `<rect x="${f(x - 7.2 + k * 4)}" y="${f(y - h / 2)}" width="2.4" height="${h}" rx="1" fill="#d97757"/>`).join('')
const controlsSvg = (mode: Mode, o: Opts, W: number, H: number, d: Pick<Drawn, 'ink' | 'rule' | 'keys'>) => {
  const list = controls(mode, o)
  const ctl = controlWidth(mode, o, H)
  let s = `<line x1="${W - ctl + 0.5}" y1="8" x2="${W - ctl + 0.5}" y2="${H - 8}" stroke="${d.rule}"/>`
  list.forEach((g, k) => {
    const two = H >= HALF_H
    const cx = W - 5 - KEY / 2 - (two ? Math.floor(k / 2) : k) * KEY
    const cy = two ? H / 2 + (k % 2 ? -10 : 10) : H / 2
    if (d.keys === 'dark') s += `<rect x="${cx - 11}" y="${cy - 10.5}" width="22" height="21" rx="4" fill="#1b1b1c" stroke="#000"/><rect x="${cx - 11}" y="${cy - 10.5}" width="22" height="21" rx="4" fill="none" stroke="${g === TO_FULL ? '#2f6fe4' : '#6a6a64'}" stroke-opacity=".8" stroke-width=".8"/>`
    s += g === EQ ? eq(cx, cy) : `<text x="${cx}" y="${cy + 4.5}" font-family="${SANS}" font-size="${g.length > 1 ? 12 : 13}" text-anchor="middle" fill="${g === '3▸' ? '#da9e25' : d.ink}">${esc(g)}</text>`
  })
  return s
}

/** The project and the update notice folded into a strip's left end: the tab's own parts, on the card. */
const folded = (H: number, ink: 'light' | 'dark', branch: boolean) => {
  const mid = H / 2
  const name = ink === 'light' ? '#f2f2f2' : '#1d1d1b'
  const sub = ink === 'light' ? '#a0a0a0' : '#4f4f49'
  const nameW = PROJECT.name.length * 7.1
  const s =
    `<rect x="12" y="${mid - 8}" width="16" height="16" rx="4" fill="${hexOf(PROJECT.name)}"/>` + T(20, mid + 3, monogram(PROJECT.name), { size: 8.5, weight: 800, anchor: 'middle', fill: '#000' }) +
    T(34, mid + 4.4, PROJECT.name, { size: 12.5, weight: 800, fill: name }) +
    (branch ? T(34 + nameW + 10, mid + 4, PROJECT.branch ?? '', { size: 11, font: MONO, fill: sub }) : '') +
    `<line x1="${f(34 + nameW + (branch ? 46 : 10))}" y1="9" x2="${f(34 + nameW + (branch ? 46 : 10))}" y2="${H - 9}" stroke="${name}" stroke-opacity=".16"/>`
  return { svg: s, width: 34 + nameW + (branch ? 46 : 10) }
}

/** A compact card of a card mode, `W` px wide: its drawing in the band's own frame (card.ts), so the tabs can stand on it. */
const compactArt = (mode: CardMode, n: Numbers, W: number, o: Opts): { art: TabArt; H: number } => {
  const H = o.kind === 'half' ? HALF_H : STRIP_H
  const ctl = controlWidth(mode, o, H) + (o.tabs === 'folded' ? (W >= 600 ? 104 : 62) : 0)
  const fold = o.tabs === 'folded' ? folded(H, mode === 'panel' ? 'dark' : 'light', W >= 600) : null
  const d = DRAW[mode](n, W - (fold?.width ?? 0), H, ctl, o.kind ?? 'strip')
  const own = controlWidth(mode, o, H)
  const notice = fold ? `<circle cx="${W - own - (W >= 600 ? 94 : 52)}" cy="${H / 2}" r="3" fill="${SKY}"/>` + T(W - own - (W >= 600 ? 86 : 44), H / 2 + 4, 'Update', { size: 11.5, weight: 700, fill: mode === 'panel' ? '#1d1d1b' : '#f2f2f2' }) + (W >= 600 ? T(W - own - 36, H / 2 + 4, '0.2.0', { size: 11, fill: mode === 'panel' ? '#4f4f49' : '#a0a0a0' }) : '') : ''
  const r = CORNER
  const source =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W + 2 * EDGE_SIDE}" height="${H + 2 * EDGE_TOP + 1}" viewBox="0 0 ${W + 2 * EDGE_SIDE} ${H + 2 * EDGE_TOP + 1}"><defs>${d.defs ?? ''}<clipPath id="cut"><rect x="${EDGE_SIDE + 0.5}" y="${EDGE_TOP + 0.5}" width="${W - 1}" height="${H - 1}" rx="${r}"/></clipPath></defs>` +
    `<g clip-path="url(#cut)"><rect width="${W + 2 * EDGE_SIDE}" height="${H + 2 * EDGE_TOP + 1}" fill="${d.ground}"/><g transform="translate(${EDGE_SIDE} ${EDGE_TOP})">` +
    (fold ? `${fold.svg.includes('<') ? '' : ''}<g transform="translate(${fold.width} 0)">${d.body.replace(new RegExp(`<rect width="${W - fold.width}" height="${H}"`, 'g'), `<rect x="${-fold.width}" width="${W}" height="${H}"`)}</g>${fold.svg}${notice}` : d.body) +
    controlsSvg(mode, o, W, H, d) +
    `<rect x="1.4" y="1.4" width="${W - 2.8}" height="${H - 2.8}" rx="${r - 1.4}" fill="none" stroke="${d.edge}" stroke-width="1.2"/></g></g></svg>`
  return { art: { source, width: W + 2 * EDGE_SIDE }, H }
}

// Clawd, as register.tsx draws one pose: its tables are not exported, so that part of the source is run here.
const clawd = (() => {
  const src = readFileSync(join(ROOT, 'hooks/register.tsx'), 'utf8')
  const part = src.slice(src.indexOf('const CLAWD_ARMS'), src.indexOf('// ---------- behaviours'))
  const js = new Bun.Transpiler({ loader: 'ts' }).transformSync(part)
  const made = new Function(`${js}; return { poseSvg, CLAWD_PALETTE, STAGE_W, STAGE_H }`)() as { poseSvg: (p: object) => string; CLAWD_PALETTE: Record<string, readonly [string, string]>; STAGE_W: number; STAGE_H: number }
  const css = Object.entries(made.CLAWD_PALETTE).map(([k, v]) => `.${k}{fill:${v[1]}}`).join('')
  return (scale: number) => ({
    source: `<svg xmlns="http://www.w3.org/2000/svg" width="${made.STAGE_W * scale}" height="${made.STAGE_H * scale}" viewBox="0 0 ${made.STAGE_W} ${made.STAGE_H}" shape-rendering="crispEdges"><style>${css}</style>${made.poseSvg({ eyes: 'open' })}</svg>`,
    width: made.STAGE_W * scale,
    height: made.STAGE_H * scale,
  })
})()

// Classic's own meters (register.tsx `windowFigure`), in the dark theme's colours.
const classicMeters = (n: Numbers, withLeft: boolean, room: number) => {
  const INK = '#e9e9e9'
  const MUTED = '#9a9a9a'
  const lims: Array<[string, Gauge | null]> = [['5h', n.five], ['7d', n.seven], [`7d ${n.model?.name.toLowerCase() ?? ''}`, n.model?.gauge ?? null]]
  const tone = (g: Gauge) => (g.level === 'high' ? '#fe8181' : g.level === 'ahead' ? '#da9e25' : null)
  const items: Item[] = lims.flatMap(([label, g]) => {
    if (!g) return []
    const lw = label.length * 6.4
    const pw = `${g.percent}%`.length * 7.6
    const left = withLeft && g.left ? g.left : null
    return [
      {
        w: lw + 5 + 80 + 5 + pw + (left ? 18 + left.length * 6.3 : 0),
        draw: (x: number) =>
          T(x, 15.2, label, { size: 12, fill: tone(g) ?? MUTED }) +
          `<rect x="${f(x + lw + 5)}" y="8" width="80" height="6" rx="3" fill="rgba(255,255,255,.14)"/><rect x="${f(x + lw + 5)}" y="8" width="${f(0.8 * cl(g.percent, 0, 100))}" height="6" rx="3" fill="${tone(g) ?? INK}"/>` +
          (g.pace !== null ? `<rect x="${f(x + lw + 5 + 80 * cl(g.pace, 0, 1) - 0.75)}" y="5.5" width="1.5" height="11" rx=".75" fill="#f2f2f2"/>` : '') +
          T(x + lw + 90, 15.2, `${g.percent}%`, { size: 12, weight: 600, fill: tone(g) ?? INK }) +
          (left ? T(x + lw + 90 + pw + 16, 15.2, left, { size: 12, fill: MUTED }) : ''),
      },
    ]
  })
  if (n.context) {
    const c = n.context
    const hot = c.percent >= 90 ? '#fe8181' : c.percent >= 75 ? '#da9e25' : null
    const spark = [18, 24, 31, 37, 44, 52, 58, c.percent]
    items.push({
      w: 8 * 3 + 5 + `${c.percent}%`.length * 7.6 + 9 + `${short(c.tokens)}/${short(c.window)}`.length * 6.4,
      draw: x =>
        spark.map((v, k) => `<rect x="${x + k * 3}" y="${f(17 - (v / 100) * 13)}" width="2" height="${f((v / 100) * 13)}" fill="${hot ?? MUTED}"/>`).join('') +
        T(x + 29, 15.2, `${c.percent}%`, { size: 12, weight: 600, fill: hot ?? INK }) +
        T(x + 29 + `${c.percent}%`.length * 7.6 + 9, 15.2, `${short(c.tokens)}/${short(c.window)}`, { size: 12, fill: MUTED }),
    })
  }
  return lay(0, room, items, 15, 15)
}

type Placed = { mode: Mode; session: Session; width: number; compact: boolean } & Opts
/** A card as the band lays it, full (the mod's own drawings) or compact. */
const cardHtml = (p: Placed) => {
  const n = SESSIONS[p.session]
  const W = p.width
  if (p.mode === 'classic') {
    // Classic has no card: Clawd, the meters, and the controls, on the app's own band.
    const c = clawd(p.compact ? 1.5 : 3)
    const glyphs = (list: string[]) => list.map(g => (g === EQ ? `<svg width="26" height="14" viewBox="-13 -7 26 14" style="vertical-align:-2px">${eq(0, 0)}</svg>` : `<span style="color:${g === '3▸' ? '#da9e25' : '#9a9a9a'};font:13px ${SANS};padding:0 7px">${g}</span>`)).join('')
    if (p.compact) {
      const ctlW = (p.family ? 4 : 3) * KEY + 4
      const room = W - c.width - 8 - ctlW
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${room}" height="22" viewBox="0 0 ${room} 22">${classicMeters(n, room > 640, room)}</svg>`
      return `<div class="card classic" style="width:${W}px;height:22px;display:flex;align-items:center">${img(c.source, c.width, c.height, 'margin-right:8px')}${img(svg, room, 22, '')}<span style="margin-left:auto;white-space:nowrap">${glyphs([...(p.family ? ['3▸'] : []), GLYPH.classic, p.fm ? EQ : '♪', TO_FULL])}</span></div>`
    }
    const room = W - c.width - 10 - 4 * KEY
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${room}" height="22" viewBox="0 0 ${room} 22">${classicMeters(n, true, room)}</svg>`
    const rest = `<svg xmlns="http://www.w3.org/2000/svg" width="${room}" height="22" viewBox="0 0 ${room} 22">${classicMeters({ ...n, five: null, seven: null }, true, room)}</svg>`
    const wraps = room < 560
    return `<div class="card classic" style="width:${W}px;height:${c.height}px;display:flex;align-items:center">${img(c.source, c.width, c.height, 'margin-right:10px')}<div>${img(wraps ? `<svg xmlns="http://www.w3.org/2000/svg" width="${room}" height="22" viewBox="0 0 ${room} 22">${classicMeters({ ...n, model: null, context: null }, true, room)}</svg>` : svg, room, 22, 'display:block')}${wraps ? img(rest, room, 22, 'display:block') : ''}</div><span style="margin-left:auto;white-space:nowrap">${glyphs([...(p.family ? ['3▸'] : []), GLYPH.classic, '♪', ...(p.noToggle ? [] : [TO_COMPACT])])}</span></div>`
  }
  const style = TAB_STYLE[p.mode]
  if (p.compact) {
    const { art, H } = compactArt(p.mode, n, W, p)
    const up = p.tabs === 'above' ? LIFT : 0
    const src = up ? tabbedArt(art, H + 2 * EDGE_TOP + 1, PROJECT, { elapsed: ARRIVAL_MS, now: 0, busy: false }, style, projectRoom(NOTICE, W)) : art.source
    const update = up ? updateTab(NOTICE, style, ARRIVAL_MS, true) : null
    return (
      `<div class="card" style="width:${W}px;height:${H + up}px">` +
      img(src, art.width, H + 2 * EDGE_TOP + 1 + up, `position:absolute;top:${-EDGE_TOP}px;left:${-EDGE_SIDE}px`) +
      (update ? img(update.source, update.width, update.height, `position:absolute;top:0;right:${update.right - EDGE_SIDE}px`) : '') +
      '</div>'
    )
  }
  const wide = W >= 768
  const base = { ...n, width: 2400, narrow: W, wide }
  const full: Record<CardMode, () => { art: TabArt; plate: { source: string; width: number; height: number }; centre?: { source: string; width: number; height: number } | null }> = {
    glass: () => ({ art: glassArt({ ...base, seen: W - 300, busy: false }), plate: glassPlate({ ...base, seen: W - 300, busy: false }) }),
    cluster: () => ({ art: clusterArt(base), plate: clusterPlate(base), centre: clusterCentre(base) }),
    tuner: () => ({ art: tunerArt(base), plate: tunerPlate(base) }),
    board: () => ({ art: boardArt({ ...base, flip: null }), plate: boardPlate({ ...base, flip: null }) }),
    vu: () => ({ art: vuArt(base), plate: vuPlate(base) }),
    nixie: () => ({ art: nixieArt(base), plate: nixiePlate(base) }),
    cockpit: () => ({ art: cockpitArt(base), plate: cockpitPlate(base) }),
    lcd: () => ({ art: lcdArt(base), plate: lcdPlate(base) }),
    panel: () => ({ art: panelArt({ ...base, family: !!p.family }), plate: panelPlate({ ...base, family: !!p.family }) }),
  }
  const drawn = full[p.mode]()
  const H = CARD_HEIGHT
  // The rail: the app's buttons over the plate, at their measured rows (panel.ts), with the toggle where an option puts it.
  const rows = p.noToggle ? (p.family ? [[21.5, '3▸'], [41, GLYPH[p.mode]], [61, '♪']] : [[30.5, GLYPH[p.mode]], [50, '♪']]) : p.family ? [[17, '3▸'], [36.5, GLYPH[p.mode]], [56, p.fm ? EQ : '♪'], [75.5, TO_COMPACT]] : [[27, GLYPH[p.mode]], [46.5, p.fm ? EQ : '♪'], [66, TO_COMPACT]]
  const rail =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${RAIL + 24}" height="${H}" viewBox="${-24} 0 ${RAIL + 24} ${H}" font-family="${SANS}">` +
    (rows as Array<[number, string]>).map(([y, g]) => g === EQ ? eq(16, y) : `<text x="16" y="${y + 4.5}" font-size="${g.length > 1 ? 12 : 13}" text-anchor="middle" fill="${g === '3▸' ? '#da9e25' : p.mode === 'panel' ? '#cfcfca' : '#9a9a9a'}">${esc(g)}</text>`).join('') +
    '</svg>'
  return (
    `<div class="card" style="width:${W}px;height:${H}px">` +
    `<div style="position:absolute;top:${-EDGE_TOP}px;left:${-EDGE_SIDE}px;right:${RAIL * 2}px;height:${H + 2 * EDGE_TOP}px;overflow:hidden">${img(drawn.art.source, drawn.art.width, ART_HEIGHT, '')}</div>` +
    (drawn.centre ? `<div style="position:absolute;top:${-EDGE_TOP}px;left:0;right:${RAIL}px;display:flex;justify-content:center">${img(drawn.centre.source, drawn.centre.width, drawn.centre.height, '')}</div>` : '') +
    img(drawn.plate.source, drawn.plate.width, drawn.plate.height, `position:absolute;top:${-EDGE_TOP}px;right:${-EDGE_SIDE}px`) +
    img(rail, RAIL + 24, H, 'position:absolute;top:0;right:0') +
    '</div>'
  )
}

// ---------- the page ----------

const stage = (inner: string, cap: string, light = false) => `<figure class="shot"><div class="stage${light ? ' light' : ''}">${inner}</div><figcaption>${cap}</figcaption></figure>`
const shot = (p: Placed, cap: string) => stage(cardHtml(p), cap)
const notes = (pros: string[], cons: string[]) => `<div class="notes"><ul class="pro">${pros.map(t => `<li>${t}</li>`).join('')}</ul><ul class="con">${cons.map(t => `<li>${t}</li>`).join('')}</ul></div>`
const option = (name: string, rec: boolean, inner: string) => `<article class="opt${rec ? ' rec' : ''}"><header><h3>${name}</h3>${rec ? '<span class="pill">Recommended</span>' : ''}</header>${inner}</article>`
const W0 = 767

const SAMPLE: CardMode[] = ['glass', 'vu', 'lcd']
const formatShots = (kind: Kind) => `<div class="frame">${SAMPLE.map(mode => shot({ mode, session: 'normal', width: W0, compact: true, kind, family: true }, `${NAME[mode]}`)).join('')}</div>`
const FORMAT = `
<section class="sec" id="format"><header class="sh"><h2>1. How small</h2><p>The full card is 93 px tall. Each option below is drawn on Glass, VU and LCD at 767 px, with the same session.</p></header>
<div class="frame">${shot({ mode: 'glass', session: 'normal', width: W0, compact: false, family: true, noToggle: true }, 'Today: the full card, 93 px')}</div>
${option('Strip', true, formatShots('strip') + notes(['37 px: one row, the height of a single line of the app’s buttons. Saves 56 px, 60% of the card.', 'All four meters stay, each in the mode’s own instrument, with cost and time where there is room.', 'The controls turn from a column into a row, so nothing is lost on the way down.'], ['No reset times and no token counts: those are what the full card is for.']))}
${option('Half card', false, formatShots('half') + notes(['56 px: two rows. The instruments keep more of their shape: VU keeps two real meter faces.', 'Room for reset times and labels.'], ['Saves 37 px, 40%: a smaller gain for a second layout that is nearly as busy as the full one.', 'The controls become a 2 × 2 block, a third arrangement to learn.']))}
${option('Hero strip', false, formatShots('hero') + notes(['37 px, and almost empty: the context, large, and the one limit nearest its end.', 'The calmest of the three.'], ['Two limits are hidden until you expand, and which one shows changes as they move.', 'A limit running ahead of its pace can sit hidden behind a higher, calmer one.']))}
</section>`

const pair = (mode: Mode) => `
<article class="opt" id="mode-${mode}"><header><h3>${GLYPH[mode]} ${NAME[mode]}</h3></header>
<div class="frame">
${shot({ mode, session: 'normal', width: W0, compact: false, family: true, noToggle: true }, 'Full, as it is today, 767 px')}
${shot({ mode, session: 'normal', width: W0, compact: true, family: true }, 'Compact, 767 px')}
${shot({ mode, session: 'sport', width: W0, compact: true, family: true, fm: true }, 'Compact: limits ahead of pace, context at 91%, Claude FM playing')}
<div class="row">${shot({ mode, session: 'normal', width: 480, compact: true }, 'Compact, 480 px')}${shot({ mode, session: 'fresh', width: 360, compact: true }, 'Compact, 360 px, before the first reading')}</div>
${shot({ mode, session: 'normal', width: 1100, compact: true, family: true }, 'Compact, 1100 px')}
</div>
<p class="give">${GIVE[mode]}</p></article>`
const GIVE: Record<Mode, string> = {
  glass: 'The heavy figure and the tick dial stay; the heat still rises from the bottom edge. Limits become a 3 px bar with the pace notch.',
  cluster: 'The bars keep their slanted cells and the card keeps the drive mode’s colour; the drive mode is one word between its two rules.',
  tuner: 'The strip is the dial: the scale in tokens with the amber needle and its backlight. Limits keep a needle each and the hollow pace pointer.',
  board: 'Every figure stays on flaps, one row of them; they turn over as they do on the full board.',
  classic: 'Classic has no card. Compact is one line: Clawd at half size, the same meters on one row without wrapping, reset times only where they fit.',
  vu: 'The edgewise meters of the full card’s plate, one per meter: red last fifth, blue pace caret, the peak lamp on the context.',
  nixie: 'The context stays in tubes with their ghost cathodes; the limits are IN-13 bar tubes with a cold pace mark.',
  cockpit: 'The context tape turns on its side and keeps its boxed value; limits keep the range stripe and the magenta bug. The caution box stays.',
  lcd: 'One line of the 5 × 7 characters on the same screen; the backlight still turns amber. A dot bar joins the context where cells are spare.',
  panel: 'The knobs shrink to 16 px caps with their lit rings and pace dots; the OLED holds the session’s numbers; the controls stay on dark keys.',
}
const MODES = `
<section class="sec" id="modes"><header class="sh"><h2>All ten, as a strip</h2><p>Each mode’s full card, then its compact one in three states and four widths. As the card narrows, the session’s numbers go first, then the limits from the last; the context always stays.</p></header>
<nav class="jump">${ORDER.map(m => `<a href="#mode-${m}">${GLYPH[m]} ${NAME[m]}</a>`).join('')}</nav>
${ORDER.map(pair).join('')}
</section>`

const pickerMock = `<div class="pk-card">${ORDER.map(m => `<span class="${m === 'vu' ? 'on' : ''}">${GLYPH[m]} ${NAME[m]}</span>`).join('')}<span>${TO_COMPACT} Compact</span></div>`
const handle = (inner: string, glyph: string, H: number) => `<div style="position:relative;width:${W0}px;height:${H}px">${inner}<span style="position:absolute;left:50%;bottom:-3px;transform:translateX(-50%);font:11px ${SANS};color:#c8c8c8;background:#141414;border:1px solid rgba(255,255,255,.3);border-radius:6px;padding:0 14px;line-height:12px">${glyph}</span></div>`
const TOGGLE = `
<section class="sec" id="toggle"><header class="sh"><h2>2. Where the button goes</h2><p>The rail holds three keys today and a fourth row, kept empty, for Claude FM’s equalizer. Drawn on VU; the same in every mode.</p></header>
${option('Rail key', true, `<div class="frame">${shot({ mode: 'vu', session: 'normal', width: W0, compact: false, family: true, fm: true }, `Full: the last key on the rail, ${TO_COMPACT}. Claude FM is playing: its key is the equalizer.`)}${shot({ mode: 'vu', session: 'normal', width: W0, compact: true, family: true, fm: true }, `Compact: the same key at the same end, now ${TO_FULL}; the other keys run left of it.`)}</div>` + notes(['One press, always at the card’s bottom-right corner in both views: the pointer does not have to move to toggle back.', 'The glyph shows the size the press leads to.', 'All the controls work in both views.'], ['The toggle takes the row kept for the equalizer, so while Claude FM plays its key is the equalizer itself and the stop square goes.']))}
${option('Edge handle', false, `<div class="frame">${stage(handle(cardHtml({ mode: 'vu', session: 'normal', width: W0, compact: false, family: true, noToggle: true }), '⌄', CARD_HEIGHT), 'Full: a handle on the middle of the bottom edge.')}${stage(handle(cardHtml({ mode: 'vu', session: 'normal', width: W0, compact: true, family: true, noToggle: true }), '⌃', STRIP_H), 'Compact: the same handle.')}</div>` + notes(['The rail stays as it is.', 'Reads as “pull the card down”.'], ['It lies over the art in every mode: on Cluster it covers the drive mode list, on VU the print.', 'A small target on the edge next to the prompt.']))}
${option('In the mode list', false, `<div class="frame">${stage(pickerMock, 'The mode button’s list gains an eleventh entry.')}</div>` + notes(['Nothing new on the card.'], ['Two presses each way, and you asked for a button.', 'Compact is a size, not a mode: it sits oddly among the ten.']))}
</section>`

const TABS = `
<section class="sec" id="tabs"><header class="sh"><h2>3. The project and update tabs</h2><p>Both stand above the card in a 32 px room. Under a compact strip that room is nearly as tall as the card itself.</p></header>
${option('Tabs stay above', true, `<div class="frame">${shot({ mode: 'glass', session: 'normal', width: W0, compact: true, family: true, tabs: 'above' }, 'Glass: 37 + 32 = 69 px, against 125 px full')}${shot({ mode: 'panel', session: 'normal', width: W0, compact: true, family: true, tabs: 'above' }, 'Panel')}${shot({ mode: 'vu', session: 'normal', width: 480, compact: true, tabs: 'above' }, 'VU, 480 px')}</div>` + notes(['The project is in the same place in both views, in every mode and every session: that is what the tab is for.', 'The strip keeps its whole width for the meters.', 'The Update press stays where it is.'], ['Saves 56 px of 125, 45%, not 60%.']))}
${option('Fold into the strip', false, `<div class="frame">${shot({ mode: 'glass', session: 'normal', width: W0, compact: true, family: true, tabs: 'folded' }, 'Glass: 37 px in all')}${shot({ mode: 'panel', session: 'normal', width: W0, compact: true, family: true, tabs: 'folded' }, 'Panel')}${shot({ mode: 'vu', session: 'normal', width: 480, compact: true, tabs: 'folded' }, 'VU, 480 px: the branch and the version go, and one meter is left')}</div>` + notes(['The smallest band: 37 px whatever is showing.'], ['The project takes about 190 px and the update notice about 100 px from the meters; at 480 px the branch and every limit are gone.', 'The project moves when you toggle, and the name must be cut in narrow panes.']))}
</section>`

const SETTLED = `
<section class="sec" id="settled"><header class="sh"><h2>Settled unless you say otherwise</h2></header>
<ul class="found">
<li>One switch for every mode and every session, kept like the mode is: toggle in one session and the others follow within a poll.</li>
<li>The mode list opens at full height from a compact card (ten names do not fit one row under about 800 px) and the card returns to compact after the choice.</li>
<li>The child-session list opens under the strip as it does under the card.</li>
<li>The change of height is one step, with no animation: the card is a drawing the app lays out, and a tween would redraw it every frame.</li>
<li>The terminal’s text band is not a card mode and stays as it is.</li>
<li>37 px comes from the card’s measured figures (a zone of 26 px under one row of buttons); the build measures it in the app and may move it a pixel or two.</li>
</ul></section>`

const css = `
:root { --bg: #0e0e0f; --panel: #161618; --line: #2a2a2e; --ink: #ecebe6; --mute: #9a9993; --rec: #f2c14e; --pro: #7fc8a9; --con: #e58a7a; color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.5 -apple-system, system-ui, "Helvetica Neue", Arial, sans-serif; }
.wrap { max-width: 1260px; margin: 0 auto; padding: 36px max(16px, env(safe-area-inset-right, 0px)) 80px max(16px, env(safe-area-inset-left, 0px)); display: grid; gap: 72px; }
h1, h2, h3 { margin: 0; text-wrap: balance; font-family: -apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif; }
h1 { font-size: clamp(28px, 5vw, 40px); letter-spacing: -.02em; }
h2 { font-size: 26px; } h3 { font-size: 18px; }
p { margin: 0; }
.top { display: grid; gap: 14px; } .top p { color: var(--mute); max-width: 70ch; }
.jump { display: flex; flex-wrap: wrap; gap: 8px; }
.jump a { color: var(--ink); text-decoration: none; border: 1px solid var(--line); border-radius: 999px; padding: 5px 12px; font-size: 13px; }
.jump a:hover, .jump a:focus-visible { border-color: var(--ink); outline: none; }
.sec { display: grid; gap: 24px; min-width: 0; }
.sh { display: grid; gap: 6px; border-bottom: 1px solid var(--line); padding-bottom: 12px; } .sh p { color: var(--mute); max-width: 76ch; }
.opt { display: grid; gap: 14px; background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 18px; min-width: 0; }
.opt.rec { border-color: color-mix(in srgb, var(--rec) 55%, var(--line)); }
.opt > header { display: flex; align-items: center; gap: 10px; }
.pill { font-size: 11px; font-weight: 600; color: #1a1406; background: var(--rec); border-radius: 999px; padding: 3px 9px; }
.notes { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 6px 24px; }
ul.pro, ul.con, ul.found { margin: 0; padding-left: 18px; display: grid; gap: 4px; font-size: 14px; }
ul.found { max-width: 86ch; gap: 8px; font-size: 15px; }
ul.pro li::marker { color: var(--pro); content: "+  "; } ul.con li::marker { color: var(--con); content: "–  "; }
.frame { display: grid; gap: 14px; overflow-x: auto; min-width: 0; padding-bottom: 2px; }
.row { display: flex; flex-wrap: wrap; gap: 14px 20px; align-items: flex-end; }
.shot { margin: 0; display: grid; gap: 6px; }
.stage { padding: 16px 18px 18px; border-radius: 10px; width: max-content; background: #0a0a0a; }
.card { position: relative; overflow: hidden; } .card.classic { overflow: visible; }
.card img { display: block; }
figcaption { font-size: 12px; color: var(--mute); }
.give { font-size: 14px; color: var(--mute); max-width: 80ch; }
.pk-card { width: ${W0}px; height: ${CARD_HEIGHT}px; border-radius: 12px; border: 1.2px solid rgba(255,255,255,.24); background: #0b0b0c; display: flex; flex-wrap: wrap; align-content: center; justify-content: center; gap: 4px 9px; padding: 0 16px; font-size: 12px; white-space: nowrap; color: #8f8f8f; }
.pk-card .on { color: #f2f2f2; font-weight: 700; } .pk-card .sep { width: 1px; background: rgba(255,255,255,.2); }
.refs { display: grid; gap: 6px; font-size: 14px; color: var(--mute); max-width: 90ch; padding-left: 18px; margin: 0; } .refs a { color: var(--ink); }
`
const RESEARCH = existsSyncSafe(join(import.meta.dir, 'research.html')) ? readFileSync(join(import.meta.dir, 'research.html'), 'utf8') : ''
function existsSyncSafe(p: string) {
  try {
    readFileSync(p)
    return true
  } catch {
    return false
  }
}

const page = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Compact View for the Usage Card</title>
<meta name="claude:search" content="Design options for a compact view of the usage bar's card in all ten modes, with a button to toggle between compact and full. Shows each mode's full card beside its compact strip at several widths and states, and three decisions to make: how small, where the button goes, and what happens to the project and update tabs.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${css}</style></head><body><div class="wrap">
<header class="top"><h1>Compact view</h1>
<p>A low card for all ten modes, and a button to switch between it and the full one. Three decisions, each with a recommendation; every picture is drawn at the band’s real size from the same session.</p>
<nav class="jump"><a href="#format">1. How small</a><a href="#toggle">2. Where the button goes</a><a href="#tabs">3. The tabs</a><a href="#modes">All ten modes</a><a href="#settled">Settled</a></nav></header>
${FORMAT}
${TOGGLE}
${TABS}
${MODES}
${SETTLED}
${RESEARCH}
</div></body></html>`

const out = join(import.meta.dir, 'page.html')
writeFileSync(out, page)
console.log(`${out}  ${(page.length / 1024).toFixed(0)} KB`)

// Check pictures, for a look before publishing: `bun design/compact/mockups.ts check <dir>`
if (process.argv[2] === 'check' && process.argv[3]) {
  const { mkdirSync } = await import('node:fs')
  const { spawnSync } = await import('node:child_process')
  const dir = process.argv[3]
  mkdirSync(dir, { recursive: true })
  const head = `<!DOCTYPE html><meta charset="utf-8"><style>${css}</style><div class="wrap">`
  const parts: Record<string, [string, number]> = { format: [FORMAT, 1900], toggle: [TOGGLE, 1250], tabs: [TABS, 1150], settled: [SETTLED, 500] }
  for (const m of ORDER) parts[`mode-${m}`] = [pair(m), 720]
  for (const [name, [html, tall]] of Object.entries(parts)) {
    const file = join(dir, `${name}.html`)
    writeFileSync(file, `${head}${html}</div>`)
    spawnSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1.5', `--window-size=1300,${tall}`, `--screenshot=${join(dir, `${name}.png`)}`, `file://${file}`])
    console.log(name)
  }
}
