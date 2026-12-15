/* eslint-env jest */
import React, { act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { getAllPaginatedProductsDataFromPage } from '../services/api/page-loaders-service'
import { useDownloadProductsInCategory } from './useDownloadProductsInCategory'

jest.mock('p-limit', () => () => (task) => task())
jest.mock('../services/api/page-loaders-service', () => ({
  getAllPaginatedProductsDataFromPage: jest.fn(),
}))

test('waits for the first wave and retries the failed page before returning', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)
  let hook
  let resolveRetry
  const partial = [{ id: 'first' }]
  const complete = [{ id: 'second' }]
  const retry = new Promise((resolve) => {
    resolveRetry = resolve
  })
  getAllPaginatedProductsDataFromPage
    .mockResolvedValueOnce({ products: partial, failedPage: 2 })
    .mockResolvedValueOnce({ products: complete })
    .mockReturnValueOnce(retry)

  const Test = () => {
    const value = useDownloadProductsInCategory()
    useEffect(() => {
      hook = value
    })
    return null
  }
  await act(async () => root.render(React.createElement(Test)))

  let result
  let finished = false
  await act(async () => {
    result = hook.getProductsListByCategories(['/a', '/b'])
    result.then(() => {
      finished = true
    })
    await Promise.resolve()
  })

  expect(getAllPaginatedProductsDataFromPage).toHaveBeenNthCalledWith(
    3,
    '/a',
    2,
    partial,
  )
  expect(finished).toBe(false)
  expect(hook.failedRequestsCount).toBe(1)
  expect(hook.isLoading).toBe(true)

  const recovered = [...partial, { id: 'third' }]
  await act(async () => {
    resolveRetry({ products: recovered })
    await result
  })
  expect(await result).toEqual([
    { products: recovered },
    { products: complete },
  ])
  expect(hook.failedRequestsExecuted).toBe(1)
  expect(hook.isLoading).toBe(false)

  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})
