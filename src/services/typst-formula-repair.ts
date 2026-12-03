// Conservative Typst syntax repair from the TypLens V2-Pro browser example
// (browser/formula-syntax.js), which applies it to every recognized formula.
// Typst reads each top-level comma inside frac(...) as an argument separator,
// so an inner product such as frac(|chevron.l f, g chevron.r|^2, lambda) fails
// with "unexpected argument". When writing the commas between chevron.l and
// chevron.r as `comma` leaves exactly one separator, they are rewritten.
// Formulas without that pattern are returned unchanged.

const PRIVATE_USE_START = 0xe000
// U+E000 to U+F8FF: placeholders for escapes and strings while scanning.
const MAX_LITERALS = 6400
const IDENTIFIER_CHARACTER = /[A-Za-z0-9_.]/

/**
 * Replaces each escape and string with a private-use placeholder, so that
 * scanning the skeleton sees neither `\#` nor the text inside `"…"`. Throws for
 * an unterminated string or a private-use character in the input.
 */
export function protectLiterals(text: string): { skeleton: string; literals: string[] } {
  if (/[-]/u.test(text)) throw new Error('Private-use characters are reserved.')
  let skeleton = ''
  const literals: string[] = []
  for (let index = 0; index < text.length;) {
    const start = index
    if (text[index] === '\\') {
      index = Math.min(index + 2, text.length)
    } else if (text[index] === '"') {
      index += 1
      while (index < text.length && text[index] !== '"') index += text[index] === '\\' ? 2 : 1
      if (index >= text.length) throw new Error('Unterminated string.')
      index += 1
    } else {
      skeleton += text[index]
      index += 1
      continue
    }
    if (literals.length >= MAX_LITERALS) throw new Error('Too many literals.')
    skeleton += String.fromCharCode(PRIVATE_USE_START + literals.length)
    literals.push(text.slice(start, index))
  }
  return { skeleton, literals }
}

function restoreLiterals(skeleton: string, literals: string[]): string {
  let text = ''
  for (let index = 0; index < skeleton.length; index += 1) {
    const literal = skeleton.charCodeAt(index) - PRIVATE_USE_START
    text += literal >= 0 && literal < literals.length ? literals[literal] : skeleton[index]
  }
  return text
}

interface Depths {
  paren: number
  bracket: number
  brace: number
}

function updateDepths(depths: Depths, character: string): void {
  if (character === '(') depths.paren += 1
  else if (character === ')') depths.paren = Math.max(0, depths.paren - 1)
  else if (character === '[') depths.bracket += 1
  else if (character === ']') depths.bracket = Math.max(0, depths.bracket - 1)
  else if (character === '{') depths.brace += 1
  else if (character === '}') depths.brace = Math.max(0, depths.brace - 1)
}

const atTopLevel = (depths: Depths) => depths.paren === 0 && depths.bracket === 0 && depths.brace === 0

/** Returns the formula with the frac(...) inner-product commas fixed, and whether anything changed. */
export function repairTypstFormula(text: string): { text: string; repaired: boolean } {
  if (!text.includes('frac(')) return { text, repaired: false }
  let skeleton: string
  let literals: string[]
  try {
    ({ skeleton, literals } = protectLiterals(text))
  } catch {
    return { text, repaired: false }
  }

  let repaired = false
  let output = ''
  let index = 0
  while (index < skeleton.length) {
    const start = skeleton.indexOf('frac(', index)
    if (start < 0) {
      output += skeleton.slice(index)
      break
    }
    // Skip longer identifiers such as myfrac(.
    if (start > 0 && IDENTIFIER_CHARACTER.test(skeleton[start - 1])) {
      output += skeleton.slice(index, start + 5)
      index = start + 5
      continue
    }
    let depth = 1
    let end = start + 5
    while (end < skeleton.length && depth > 0) {
      if (skeleton[end] === '(') depth += 1
      else if (skeleton[end] === ')') depth -= 1
      end += 1
    }
    if (depth !== 0) {
      output += skeleton.slice(index, start + 5)
      index = start + 5
      continue
    }

    const inner = skeleton.slice(start + 5, end - 1)
    let topLevelCommas = 0
    const commaDepths: Depths = { paren: 0, bracket: 0, brace: 0 }
    for (const character of inner) {
      updateDepths(commaDepths, character)
      if (character === ',' && atTopLevel(commaDepths)) topLevelCommas += 1
    }

    if (topLevelCommas > 1) {
      const escaped = new Set<number>()
      let chevronDepth = 0
      const depths: Depths = { paren: 0, bracket: 0, brace: 0 }
      for (let position = 0; position < inner.length; position += 1) {
        updateDepths(depths, inner[position])
        if (!atTopLevel(depths)) continue
        const boundary = position === 0 || !IDENTIFIER_CHARACTER.test(inner[position - 1])
        if (inner.startsWith('chevron.l', position) && boundary) {
          chevronDepth += 1
          position += 8
        } else if (inner.startsWith('chevron.r', position) && boundary) {
          chevronDepth = Math.max(0, chevronDepth - 1)
          position += 8
        } else if (inner[position] === ',' && chevronDepth > 0) {
          escaped.add(position)
        }
      }
      if (escaped.size > 0 && topLevelCommas - escaped.size === 1) {
        let fixed = ''
        for (let position = 0; position < inner.length; position += 1) {
          fixed += escaped.has(position) ? ' comma' : inner[position]
        }
        output += skeleton.slice(index, start + 5) + fixed + ')'
        repaired = true
        index = end
        continue
      }
    }

    output += skeleton.slice(index, start + 5)
    index = start + 5
  }

  return repaired ? { text: restoreLiterals(output, literals), repaired } : { text, repaired }
}
