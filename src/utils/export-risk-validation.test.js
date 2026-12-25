/* eslint-env jest */
import { parseRubPrice, validateExport } from './export-risk-validation'

const product = {
  id: '1',
  title: 'Привод',
  price: '1 000 руб.',
}
const baseline = (price) => ({
  prices: new Map([['1', price]]),
  date: '2026-01-01',
})

test('finds a large drop compared with the same product in RUB', () => {
  const { risks, uncomparedCount } = validateExport(
    [product],
    baseline(30000),
    50,
    2,
  )
  expect(risks).toHaveLength(1)
  expect(risks[0].reason).toContain('снизилась')
  expect(risks[0].previousPrice).toBe(30000)
  expect(uncomparedCount).toBe(0)
})

test.each([
  [2000, true],
  [1999, false],
  [500, true],
  [501, false],
])('checks threshold for prior price %i', (previous, flagged) => {
  const result = validateExport([product], baseline(previous), 50, 2)
  expect(result.risks.length > 0).toBe(flagged)
  expect(result.uncomparedCount).toBe(0)
})

test('counts missing history and ambiguous prices without creating risks', () => {
  const products = [product, { ...product, id: '2', price: '1 000,50 руб.' }]
  expect(validateExport(products, null, 50, 2)).toEqual({
    risks: [],
    uncomparedCount: 2,
  })
  expect(validateExport(products, baseline(1000), 50, 2)).toEqual({
    risks: [],
    uncomparedCount: 1,
  })
  expect(parseRubPrice('30\u00a0000 ₽')).toBe(30000)
  expect(parseRubPrice('-100 руб.')).toBeNull()
})

test('reports price jumps and unavailable comparisons independently', () => {
  const result = validateExport(
    [product, { ...product, id: '2' }],
    baseline(30000),
    50,
    2,
  )
  expect(result.risks).toHaveLength(1)
  expect(result.risks[0].product.id).toBe('1')
  expect(result.uncomparedCount).toBe(1)
})

test('rejects invalid comparison thresholds', () => {
  expect(() => validateExport([product], null, 100, 2)).toThrow(
    'Некорректные пороги',
  )
})
