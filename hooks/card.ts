// The band's card, as a drawing has to know it. A mode that fills the card
// draws larger than the card and is laid behind the band's content; the app
// crops it to a plain rectangle, so the drawing cuts its own corners.
//
// All in CSS px, measured from screenshots of the band in the desktop app:
// the drawing starts about 9 px above and 9 px left of the card, a plate at
// the right ends about 9 px past it, and the card is about 93 px tall.

/** How far above the card's top edge a drawing starts, and how far outside its side edges it reaches. */
export const EDGE_TOP = 9
export const EDGE_SIDE = 9
export const CARD_HEIGHT = 93
/** The control rail at the plate's right end, in px: the band lays its buttons over it, one above the other. */
export const RAIL = 32
/** The card's corner radius, the composer's. */
export const CORNER = 12
/** A drawing's full height: the card, the part above it, and some to spare below. */
export const ART_HEIGHT = 112
/** The height of the zone the drawing is laid behind; it is what gives the card its height. */
export const ZONE_HEIGHT = 82
/** A transparent drawing that only gives the zone its height. */
export const SPACER = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="${ZONE_HEIGHT}" viewBox="0 0 16 ${ZONE_HEIGHT}"><rect width="16" height="${ZONE_HEIGHT}" fill="#000" fill-opacity="0"/></svg>`

// The compact card, the strip, measured in the desktop app (2026-12-10): under a zone of 26 px the app shows the
// band in a window 43 px tall, the least it draws one, and a drawing laid as the full card's are starts 6 px above
// it. Anything below that window scrolls the band, so the band crops a strip's drawings at the card's bottom edge
// (STRIP_WINDOW). The drawings themselves are 56 px tall: drawn 60 tall, the app showed them scaled up 1.14 times.
export const STRIP_ZONE = 26
export const STRIP_HEIGHT = 43
export const STRIP_TOP = 6
/** The px a drawing keeps below its card: the full card's spare, and none for the strip. */
const BELOW = ART_HEIGHT - CARD_HEIGHT - EDGE_TOP
/** A drawing's height for a card `h` px tall that starts `top` px above it and keeps `below` px under it. */
export const artHeight = (h: number, top = EDGE_TOP, below = BELOW) => top + h + below
/** A strip's drawing's full height, 7 px to spare below the card; and how much of it the band shows, to the card's bottom edge. */
export const STRIP_ART = artHeight(STRIP_HEIGHT, STRIP_TOP, 7)
export const STRIP_WINDOW = STRIP_TOP + STRIP_HEIGHT

// Half a pixel inside the measured edges, so a small error shows as a sliver of the card and never as a square tip of art.
const topOf = (top: number) => top + 0.5
const bottom = (h: number, top: number) => top + h - 0.5

/** What a drawing `width` px wide keeps of itself at the card's left end: all of it but the two left corners. In the drawing's own coordinates. */
export const cutLeft = (width: number, h = CARD_HEIGHT, top = EDGE_TOP) => {
  const r = CORNER
  const l = EDGE_SIDE + 0.5
  const TOP = topOf(top)
  const BOTTOM = bottom(h, top)
  return `M-99 ${TOP + r}H${l}A${r} ${r} 0 0 1 ${l + r} ${TOP}V-99H${width + 99}V999H${l + r}V${BOTTOM}A${r} ${r} 0 0 1 ${l} ${BOTTOM - r}H-99Z`
}
/** The card's edge at its left end, for a hairline: along the top, round the two left corners, along the bottom. In card coordinates. */
export const edgeLeft = (width: number, H = CARD_HEIGHT) => {
  const r = CORNER
  return `M${width} 1.4H${r}A${r - 1.4} ${r - 1.4} 0 0 0 1.4 ${r}V${H - r}A${r - 1.4} ${r - 1.4} 0 0 0 ${r} ${H - 1.4}H${width}`
}
/** The same two for a plate at the card's right end, whose part inside the card is `inner` px wide. */
export const cutRight = (inner: number, h = CARD_HEIGHT, top = EDGE_TOP) => {
  const r = CORNER
  const x = inner - 0.5
  const TOP = topOf(top)
  const BOTTOM = bottom(h, top)
  return `M999 ${TOP + r}H${x}A${r} ${r} 0 0 0 ${x - r} ${TOP}V-99H-99V999H${x - r}V${BOTTOM}A${r} ${r} 0 0 0 ${x} ${BOTTOM - r}H999Z`
}
export const edgeRight = (inner: number, H = CARD_HEIGHT) => {
  const r = CORNER
  return `M0 1.4H${inner - r}A${r - 1.4} ${r - 1.4} 0 0 1 ${inner - 1.4} ${r}V${H - r}A${r - 1.4} ${r - 1.4} 0 0 1 ${inner - r} ${H - 1.4}H0`
}

/** One rate-limit window as a mode draws it: percent used, the share of the window gone by, the time left as text. */
export type Gauge = { percent: number; pace: number | null; left: string | null; level: 'ok' | 'ahead' | 'high' }

/**
 * A mode's left end, as one SVG `width` px wide and `ART_HEIGHT` tall: `body`, in card coordinates, on a `ground`
 * that fills the card, the two left corners cut, and a hairline of `edge` round them. `head` goes before the
 * drawing's defs: a mode's `<style>`. `height` is the card's and `top` how far above it the drawing starts: the strip's for a compact card.
 */
export const leftEnd = (width: number, ground: string, body: string, o: { defs?: string; edge: string; head?: string; height?: number; top?: number; below?: number }) => {
  const h = o.height ?? CARD_HEIGHT
  const t = o.top ?? EDGE_TOP
  const A = artHeight(h, t, o.below)
  return (
    // `slice` from the top left: where the app gives the drawing a narrower box, it is cropped at the right, never scaled to fit.
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${A}" viewBox="0 0 ${width} ${A}" preserveAspectRatio="xMinYMin slice">${o.head ?? ''}<defs>${o.defs ?? ''}<clipPath id="cut"><path d="${cutLeft(width, h, t)}"/></clipPath></defs>` +
    `<g clip-path="url(#cut)"><rect width="${width}" height="${A}" fill="${ground}"/><g transform="translate(${EDGE_SIDE} ${t})">${body}` +
    `<path d="${edgeLeft(width, h)}" fill="none" stroke="${o.edge}" stroke-width="1.2"/></g></g></svg>`
  )
}

/**
 * A mode's plate at the card's right end, `inner` px of it on the card: `body`, in the plate's own coordinates, on
 * a `ground`, the two right corners cut, a hairline of `edge` round them, and a `rule` at `rail`, where the
 * band's buttons begin. `height` is the card's, and the rule stops `inset` px short of its top and bottom edges.
 */
export const rightEnd = (inner: number, rail: number, ground: string, body: string, o: { defs?: string; edge: string; rule: string; head?: string; height?: number; top?: number; below?: number; inset?: number }) => {
  const width = inner + EDGE_SIDE
  const h = o.height ?? CARD_HEIGHT
  const t = o.top ?? EDGE_TOP
  const A = artHeight(h, t, o.below)
  const inset = o.inset ?? 10
  return {
    source:
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${A}" viewBox="0 0 ${width} ${A}" preserveAspectRatio="xMaxYMin slice">${o.head ?? ''}<defs>${o.defs ?? ''}<clipPath id="cut"><path d="${cutRight(inner, h, t)}"/></clipPath></defs>` +
      `<g clip-path="url(#cut)"><rect width="${width}" height="${A}" fill="${ground}"/><g transform="translate(0 ${t})">${body}` +
      `<line x1="${rail + 0.5}" y1="${inset}" x2="${rail + 0.5}" y2="${h - inset}" stroke="${o.rule}"/>` +
      `<path d="${edgeRight(inner, h)}" fill="none" stroke="${o.edge}" stroke-width="1.2"/></g></g></svg>`,
    width,
    height: A,
  }
}
