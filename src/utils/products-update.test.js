/* eslint-env jest */
import { prepareProductsUpdate } from './products-update'

const product = (id, path, extra = {}) => ({
  id,
  path,
  title: id,
  price: '100',
  image: '',
  category: 'category',
  parentCategory: 'parent',
  ...extra,
})

test('updates existing prices, identifies new products and marks absent products deleted', () => {
  const existing = product('existing', '/a', {
    article: 'local',
    details: [{ name: 'Weight', value: '1 kg' }],
  })
  const deleted = product('deleted', '/a', { deleted: true })
  const result = prepareProductsUpdate(
    [existing, product('missing', '/a'), deleted],
    ['/a'],
    [
      {
        products: [
          product('existing', '/a', { price: '200', title: 'remote' }),
          product('new', '/a', { price: '' }),
          product('deleted', '/a', { price: '300' }),
        ],
      },
    ],
  )

  expect(result.updatedProducts).toEqual([
    { ...existing, price: '200' },
    { ...deleted, price: '300' },
  ])
  expect(result.newProducts).toEqual([
    product('new', '/a', { price: '', deleted: true }),
  ])
  expect(result.deletedProducts).toEqual([
    product('missing', '/a', { deleted: true }),
  ])
})

test('does not delete missing products in categories with incomplete results', () => {
  const result = prepareProductsUpdate(
    [product('missing-a', '/a'), product('missing-b', '/b')],
    ['/a', '/b'],
    [{ products: [], failedPage: 2 }, { products: [] }],
  )

  expect(result.failedPaths).toEqual(new Set(['/a']))
  expect(result.deletedProducts).toEqual([
    product('missing-b', '/b', { deleted: true }),
  ])
})

test('handles a product appearing more than once without treating it as new twice', () => {
  const result = prepareProductsUpdate(
    [],
    ['/a', '/b'],
    [
      { products: [product('new', '/a')] },
      { products: [product('new', '/b')] },
    ],
  )

  expect(result.newProducts).toEqual([product('new', '/b')])
})
