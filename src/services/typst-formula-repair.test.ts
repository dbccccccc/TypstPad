import { describe, expect, it } from 'vitest'
import { repairTypstFormula } from './typst-formula-repair'

describe('repairTypstFormula', () => {
  it.each([
    // The upstream browser example's test case.
    ['frac(| chevron.l f, phi_k chevron.r |^2, lambda_k)',
      'frac(| chevron.l f comma phi_k chevron.r |^2, lambda_k)'],
    ['frac(chevron.l x, y chevron.r, chevron.l u, v chevron.r)',
      'frac(chevron.l x comma y chevron.r, chevron.l u comma v chevron.r)'],
    ['frac(chevron.l x, y, z chevron.r, 2)', 'frac(chevron.l x comma y comma z chevron.r, 2)'],
    ['frac(chevron.l x, y chevron.r, 2) + frac(chevron.l a, b chevron.r, 3)',
      'frac(chevron.l x comma y chevron.r, 2) + frac(chevron.l a comma b chevron.r, 3)'],
    ['sqrt(frac(chevron.l x, y chevron.r, 2)) + frac(1, 2)',
      'sqrt(frac(chevron.l x comma y chevron.r, 2)) + frac(1, 2)'],
    // Strings keep their commas.
    ['frac(chevron.l "a, b", c chevron.r, 2)', 'frac(chevron.l "a, b" comma c chevron.r, 2)'],
  ])('writes the inner-product comma in %s as comma', (input, expected) => {
    expect(repairTypstFormula(input)).toEqual({ text: expected, repaired: true })
  })

  it.each([
    'frac(a + b, c) + chevron.l f, g chevron.r',
    'myfrac(chevron.l x, y chevron.r, 2)',
    'frac(f(chevron.l x, y chevron.r), 2)',
    'frac(chevron.l x \\, y chevron.r, 2)',
    'frac(chevron.l x, y chevron.r, 2',
    'frac(chevron.l x, y chevron.r, 2, 3)',
    'frac(chevron.l "unterminated, x chevron.r, 2)',
    'x + y',
  ])('leaves %s unchanged', (input) => {
    expect(repairTypstFormula(input)).toEqual({ text: input, repaired: false })
  })
})
