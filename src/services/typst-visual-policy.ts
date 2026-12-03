// Formula checks from the TypLens V2-Pro browser example (browser/visual-policy.js
// at GitHub revision df9ca50, schema visual-formula-output-policy-v2). A draft
// passes only if it is plain Typst math: no code, no calls to functions other
// than formula functions, and balanced delimiters. The checks do not compile the
// formula or judge whether it matches the image.
//
// With the typst.ts renderer, which runs the full Typst compiler, code in a
// formula has effects: `#import "@preview/…"` downloads a package and
// `#eval(…)` runs code. Image to Typst inserts a draft only once it passes.

import { protectLiterals } from './typst-formula-repair'

export const VISUAL_POLICY_SCHEMA = 'visual-formula-output-policy-v2'

/** The functions a formula may call, as upstream lists them. */
export const VISUAL_CALLS: ReadonlySet<string> = new Set((
  'acute arrow arrow.l arrow.r arrow.l.r attach bar bb bold breve cal cancel caron cases class ' +
  'diaer dot dot.double dot.triple dot.quad floor ceil frac frak grave hat limits lr macron mat ' +
  'mid norm op overbrace overbracket overline overshell root round sans serif sqrt stretch tilde ' +
  'underbrace underbracket underline undershell upright vec abs binom accent ' +
  'sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth sech csch ' +
  'log ln exp min max lim limsup liminf sup inf det dim gcd lcm mod Pr arg ker hom deg ' +
  'tr Tr Re Im div grad curl rank diag span supp sgn sign dif ' +
  'italic mono display inline script sscript scripts ' +
  'quad wide thin med thick in in.not subset subset.eq supset supset.eq ' +
  'plus.minus minus.plus times dot.op ast.op star.op circle.small circle.tiny ' +
  'partial nabla ell infinity dagger dagger.double bar.v bar.v.double chevron.l chevron.r ' +
  'approx equiv prop tilde.op tilde.eq simeq cong forall exists and or not union sect perp parallel ' +
  'CC RR NN ZZ QQ EE PP HH ' +
  'alpha beta gamma delta epsilon epsilon.alt zeta eta theta theta.alt iota kappa lambda mu nu xi ' +
  'pi pi.alt rho rho.alt sigma sigma.alt tau upsilon phi phi.alt chi psi omega ' +
  'Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega'
).split(' '))

// The only code a formula may contain: `#none` after `delim:`, and an
// alignment after `align:`.
const CODE_LITERALS = new Set(['#center', '#left', '#none', '#right'])
const MAX_CODE_POINTS = 8192
const CLOSING_DELIMITERS = new Map([[')', '('], [']', '['], ['}', '{']])

// A name directly followed by `(` is a call; with a space, `quad (x)` is a
// symbol and a group. Upstream starts a name only where no letter, digit, `_`,
// or `.` precedes it, and lets names contain `-`. In math, though,
// `x_eval("…")`, `2eval("…")`, and `2.eval("…")` all call eval, which upstream
// misses, while `x-f(y)` calls f, not `x-f`. So here a name starts after any
// character but a letter, and it ends at `-`.
const CALL = /(?<![A-Za-z])([A-Za-z][A-Za-z0-9.]*)\(/g

export type VisualPolicyIssue =
  | 'empty-or-too-long'
  | 'invalid-literal'
  | 'forbidden-code-literal'
  | 'code-literal-context'
  | 'code-marker'
  | 'unbalanced-delimiters'
  | 'unapproved-call'

export type VisualPolicyResult =
  | { accepted: true; reason: 'policy-passed' }
  | {
      accepted: false
      reason: VisualPolicyIssue
      /**
       * The text that failed: a code literal, a code marker, a delimiter, or the
       * name of a call, which upstream appends to its reason as
       * `unapproved-call:name`.
       */
      detail?: string
    }

function reject(reason: VisualPolicyIssue, detail?: string): VisualPolicyResult {
  return detail === undefined ? { accepted: false, reason } : { accepted: false, reason, detail }
}

/** Checks that a recognized formula is plain Typst math before it reaches the editor. */
export function checkVisualFormulaText(text: string): VisualPolicyResult {
  if (!text.trim() || [...text].length > MAX_CODE_POINTS) return reject('empty-or-too-long')
  let skeleton: string
  try {
    ({ skeleton } = protectLiterals(text))
  } catch {
    return reject('invalid-literal')
  }

  for (const literal of new Set(skeleton.match(/#[A-Za-z][A-Za-z0-9_.-]*/g) ?? [])) {
    if (!CODE_LITERALS.has(literal)) return reject('forbidden-code-literal', literal)
    const key = literal === '#none' ? 'delim' : 'align'
    const context = new RegExp(`\\b${key}\\s*:\\s*${literal}\\b`, 'g')
    if (!context.test(skeleton)) return reject('code-literal-context', literal)
    skeleton = skeleton.replace(context, `${key}: `)
  }

  // In math, `{ … }` are literal braces, not a code block. These are not text:
  // `#` starts code, `$` ends the equation, `@` makes a reference, a backtick
  // starts raw text, and the rest are comment delimiters.
  const marker = /[#$@`]|\/\/|\/\*|\*\//.exec(skeleton)
  if (marker) return reject('code-marker', marker[0])

  const open: string[] = []
  for (const character of skeleton) {
    if (character === '(' || character === '[' || character === '{') {
      open.push(character)
    } else if (CLOSING_DELIMITERS.has(character) && open.pop() !== CLOSING_DELIMITERS.get(character)) {
      return reject('unbalanced-delimiters', character)
    }
  }
  if (open.length) return reject('unbalanced-delimiters', open[open.length - 1])

  for (const [, name] of skeleton.matchAll(CALL)) {
    if (name.length > 1 && !VISUAL_CALLS.has(name)) return reject('unapproved-call', name)
  }
  return { accepted: true, reason: 'policy-passed' }
}
