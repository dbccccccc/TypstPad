import { describe, expect, it } from 'vitest'
import { checkVisualFormulaText, VISUAL_CALLS, VISUAL_POLICY_SCHEMA } from './typst-visual-policy'

describe('checkVisualFormulaText', () => {
  it('ports visual-formula-output-policy-v2', () => {
    expect(VISUAL_POLICY_SCHEMA).toBe('visual-formula-output-policy-v2')
    expect(VISUAL_CALLS.size).toBe(202)
    for (const name of ['frac', 'sqrt', 'cases', 'mat', 'arrow.l.r', 'dot.op', 'lr', 'Omega']) {
      expect(VISUAL_CALLS.has(name), name).toBe(true)
    }
    for (const name of ['eval', 'read', 'import', 'image', 'plugin', 'json', 'text', 'calc.pow']) {
      expect(VISUAL_CALLS.has(name), name).toBe(false)
    }
  })

  it.each([
    // Upstream's own test cases.
    'mat(delim: #none, align: #center, x; y)',
    'f(x) = cases(x^2 + 1 &"if" x >= 0, -sin(x) &"if" x < 0)',
    'A = {w in M: M models rho(w, overline(a))}',
    'bar(x) + arg(z) + tr(A) + quad (x + 1)',
    // Piecewise definitions.
    'abs(x) = cases(x & "if" x >= 0, -x & "otherwise")',
    'f(x) = cases(1 &"if" x in QQ, 0 &"if" x in RR without QQ)',
    // Multi-line derivations.
    'nabla dot bold(E) &= rho / epsilon_0 \\\n nabla times bold(B) &= mu_0 bold(J) + mu_0 epsilon_0 (partial bold(E)) / (partial t)',
    '(a + b)^2 & = a^2 + 2 a b + b^2 \\ & <= 2 (a^2 + b^2)',
    'L(theta) &= sum_(i=1)^n log p(x_i | theta) \\ &approx 1/n sum_i ell(f(x_i), y_i)',
    // The code literals upstream allows, in their contexts.
    'mat(align: #left, a, b; c, d)',
    'mat(align: #right, 1; 10)',
    'vec(delim: #none, a, b, c)',
    'mat(delim: #none, align: #left, 1, 2; 3, 4)',
    // Calls, groups, and escapes.
    'sum_(k=0)^infinity binom(n, k) x^k',
    'integral_0^1 e^(-x^2) dif x = sqrt(pi) / 2 "erf"(1)',
    'lim_(x -> 0) frac(sin(x), x) = 1',
    'x_max(a) + 2sin(x) + x-sin(y) + op("Var")(X)',
    'arrow.l.r(x) + dot.double(y) + overbrace(a + b, n)',
    '\\[0, 1\\) union \\{x\\}',
    // Markers inside strings or escaped are text, not code.
    '"#import" + \\# + \\$ + "// comment" + "x @ y"',
  ])('accepts %j', (text) => {
    expect(checkVisualFormulaText(text)).toEqual({ accepted: true, reason: 'policy-passed' })
  })

  it.each([
    ['#import "@preview/cetz:0.3.0": *', 'forbidden-code-literal', '#import'],
    ['#eval("1 + 1")', 'forbidden-code-literal', '#eval'],
    ['#read("secret.txt")', 'forbidden-code-literal', '#read'],
    ['x + #let y = 1', 'forbidden-code-literal', '#let'],
    ['#show math.equation: set text(red)', 'forbidden-code-literal', '#show'],
    ['#left.x', 'forbidden-code-literal', '#left.x'],
    ['x #left y', 'code-literal-context', '#left'],
    ['mat(align: #none, x)', 'code-literal-context', '#none'],
    ['mat(delim: #left, x)', 'code-literal-context', '#left'],
    ['mat(delim: #none, x) #none', 'code-marker', '#'],
    ['#{1 + 1}', 'code-marker', '#'],
    ['#(1 + 1)', 'code-marker', '#'],
    ['x $ #import "@preview/a:1.0.0" $', 'forbidden-code-literal', '#import'],
    ['a $ b', 'code-marker', '$'],
    ['x @label', 'code-marker', '@'],
    ['`raw`', 'code-marker', '`'],
    ['x + y // note', 'code-marker', '//'],
    ['x /* hidden */ y', 'code-marker', '/*'],
    ['x */ y', 'code-marker', '*/'],
    ['sqrt( x + 1', 'unbalanced-delimiters', '('],
    ['frac(a, b', 'unbalanced-delimiters', '('],
    ['(a + b]', 'unbalanced-delimiters', ']'],
    ['x)', 'unbalanced-delimiters', ')'],
    ['{x', 'unbalanced-delimiters', '{'],
    ['[0, 1)', 'unbalanced-delimiters', ')'],
    ['eval("1 + 1")', 'unapproved-call', 'eval'],
    ['read("secret.txt")', 'unapproved-call', 'read'],
    ['image("a.png")', 'unapproved-call', 'image'],
    ['calc.pow(2, 3)', 'unapproved-call', 'calc.pow'],
    ['myfrac(a, b)', 'unapproved-call', 'myfrac'],
    // Upstream misses calls right after `_`, a digit, or `.`, which Typst still makes.
    ['x_eval("1 + 1")', 'unapproved-call', 'eval'],
    ['2eval("1 + 1")', 'unapproved-call', 'eval'],
    ['2.eval("1 + 1")', 'unapproved-call', 'eval'],
    ['x^2 + y_read("a")', 'unapproved-call', 'read'],
  ])('rejects %j as %s', (text, reason, detail) => {
    expect(checkVisualFormulaText(text)).toEqual({ accepted: false, reason, detail })
  })

  it('rejects unreadable literals and empty or very long drafts', () => {
    expect(checkVisualFormulaText('x + "unterminated')).toEqual({ accepted: false, reason: 'invalid-literal' })
    expect(checkVisualFormulaText('x + ')).toEqual({ accepted: false, reason: 'invalid-literal' })
    expect(checkVisualFormulaText('')).toEqual({ accepted: false, reason: 'empty-or-too-long' })
    expect(checkVisualFormulaText(' \n\t')).toEqual({ accepted: false, reason: 'empty-or-too-long' })
    expect(checkVisualFormulaText('x'.repeat(8192)).accepted).toBe(true)
    expect(checkVisualFormulaText('x'.repeat(8193))).toEqual({ accepted: false, reason: 'empty-or-too-long' })
    // The limit counts code points, as upstream does.
    expect(checkVisualFormulaText('𝑥'.repeat(8192)).accepted).toBe(true)
  })
})
