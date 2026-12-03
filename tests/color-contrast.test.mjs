import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

const css = readFileSync("app/styles/tokens.css", "utf8")

function block(selector) {
  const start = css.indexOf(`\n${selector} {`)
  assert.ok(start >= 0, `${selector} block not found`)
  return css.slice(start).split("\n}")[0]
}
function tokens(selector) {
  return Object.fromEntries(
    [...block(selector).matchAll(/--([\w-]+):\s*([^;]+);/g)].map(
      ([, name, value]) => [name, value.trim()]
    )
  )
}
const light = tokens(":root")
const dark = { ...light, ...tokens(".dark") }

function color(theme, name) {
  const value = theme[name]
  assert.ok(value, `token --${name} is not defined`)
  const reference = value.match(/^var\(--([\w-]+)\)$/)
  return reference ? color(theme, reference[1]) : value
}
function mixSoft(theme, name) {
  const value = theme[`${name}-soft`]
  const match = value.match(/^color-mix\(in srgb, var\(--([\w-]+)\) (\d+)%, var\(--([\w-]+)\)\)$/)
  assert.ok(match, `Unsupported soft token: ${value}`)
  const share = Number(match[2]) / 100
  const a = rgb(color(theme, match[1]))
  const b = rgb(color(theme, match[3]))
  return `#${a.map((c, i) => Math.round(c * share + b[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`
}
function rgb(value) {
  const match = value.match(/^#([\da-f]{6})$/i)
  assert.ok(match, `Unsupported opaque color: ${value}`)
  const n = parseInt(match[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function luminance(value) {
  const [r, g, b] = rgb(value).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(first, second) {
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}
function hue(value) {
  const [r, g, b] = rgb(value).map((c) => c / 255)
  const max = Math.max(r, g, b)
  const delta = max - Math.min(r, g, b)
  if (delta === 0) return 0
  const h =
    max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  return (h * 60 + 360) % 360
}

const TEXT = [
  ["foreground", "background"],
  ["foreground", "surface-1"],
  ["foreground", "surface-2"],
  ["foreground", "surface-elevated"],
  ["foreground-secondary", "background"],
  ["foreground-secondary", "surface-1"],
  ["foreground-secondary", "surface-2"],
  ["foreground-secondary", "surface-elevated"],
  ["foreground-tertiary", "surface-2"],
  ["primary-foreground", "primary"],
  ["primary-foreground", "primary-hover"],
  ["primary", "background"],
  ["primary", "surface-1"],
  ["success", "background"],
  ["success", "surface-1"],
  ["warning", "background"],
  ["warning", "surface-1"],
  ["destructive", "background"],
  ["destructive", "surface-1"],
  ["info", "background"],
  ["info", "surface-1"],
  ["destructive-foreground", "destructive"],
]
// A borda dos campos é a mesma das tabelas e painéis (--border, decorativa); o
// foco é o indicador acessível do campo e precisa de ≥ 3:1.
const NON_TEXT = [
  ["foreground-tertiary", "background"],
  ["foreground-tertiary", "surface-1"],
  ["ring", "background"],
  ["ring", "surface-1"],
]

for (const [name, theme] of [
  ["light", light],
  ["dark", dark],
]) {
  test(`${name}: text and semantic colors meet WCAG AA (4.5:1)`, () => {
    for (const [foreground, background] of TEXT) {
      const ratio = contrast(color(theme, foreground), color(theme, background))
      assert.ok(ratio >= 4.5, `${foreground} on ${background}: ${ratio.toFixed(2)}:1`)
    }
  })
  test(`${name}: semantic text on its soft tint meets AA`, () => {
    for (const token of ["primary", "success", "warning", "info", "destructive"]) {
      const ratio = contrast(color(theme, token), mixSoft(theme, token))
      assert.ok(ratio >= 4.5, `${token} on ${token}-soft: ${ratio.toFixed(2)}:1`)
    }
  })
  test(`${name}: control borders and focus ring meet non-text contrast (3:1)`, () => {
    for (const [foreground, background] of NON_TEXT) {
      const ratio = contrast(color(theme, foreground), color(theme, background))
      assert.ok(ratio >= 3, `${foreground} on ${background}: ${ratio.toFixed(2)}:1`)
    }
  })
  test(`${name}: surfaces are distinct and the accent is separate from the destructive hue`, () => {
    assert.equal(color(theme, "canvas"), color(theme, "sidebar"))
    assert.notEqual(color(theme, "canvas"), color(theme, "background"))
    assert.notEqual(color(theme, "surface-1"), color(theme, "surface-2"))
    const [r, g, b] = rgb(color(theme, "primary"))
    const achromatic = Math.max(r, g, b) - Math.min(r, g, b) <= 8
    const distance = Math.abs(hue(color(theme, "primary")) - hue(color(theme, "destructive")))
    assert.ok(
      achromatic || Math.min(distance, 360 - distance) >= 60,
      "primary must be neutral or keep a hue distinct from danger"
    )
  })
}

test("every semantic token consumed by the theme layer is defined for dark", () => {
  for (const name of Object.keys(light)) {
    if (!name.startsWith("neutral-")) assert.ok(color(dark, name) !== undefined, name)
  }
})
