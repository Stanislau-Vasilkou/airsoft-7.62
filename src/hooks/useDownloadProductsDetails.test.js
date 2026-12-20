/* eslint-env jest */
import React, { act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { getProductDetailsFromPage } from '../services/api/page-loaders-service'
import { useDownloadProductsDetails } from './useDownloadProductsDetails'

jest.mock('p-limit', () => () => (task) => task())
jest.mock('../services/api/page-loaders-service', () => ({
  getProductDetailsFromPage: jest.fn(),
}))

test('retries failed details and reports failures while preserving base products', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const root = createRoot(document.createElement('div'))
  let hook
  const Test = () => {
    const value = useDownloadProductsDetails()
    useEffect(() => {
      hook = value
    })
    return null
  }
  await act(async () => root.render(React.createElement(Test)))
  getProductDetailsFromPage
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce({ article: 'A', details: [] })
    .mockResolvedValueOnce(undefined)
  let result
  await act(async () => {
    result = await hook.getProductsDetailsList([
      { id: 'recovered' },
      { id: 'failed' },
    ])
  })

  expect(result).toEqual({
    products: [
      { id: 'recovered', article: 'A', details: [] },
      { id: 'failed' },
    ],
    failedIds: ['failed'],
    duplicateCount: 0,
  })
  expect(getProductDetailsFromPage.mock.calls.map(([id]) => id)).toEqual([
    'recovered',
    'failed',
    'recovered',
    'failed',
  ])
  expect(hook.failedRequestsCount).toBe(2)
  expect(hook.countExecuted).toBe(2)
  expect(hook.initialFailedCount).toBe(2)
  expect(hook.failedRequestsExecuted).toBe(2)
  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('updates progress for failed attempts before the remaining requests finish', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const root = createRoot(document.createElement('div'))
  let hook
  const Test = () => {
    const value = useDownloadProductsDetails()
    useEffect(() => {
      hook = value
    })
    return null
  }
  await act(async () => root.render(React.createElement(Test)))

  let finishSecond
  let finishRetry
  getProductDetailsFromPage
    .mockResolvedValueOnce(undefined)
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finishSecond = resolve
      }),
    )
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finishRetry = resolve
      }),
    )

  let result
  await act(async () => {
    result = hook.getProductsDetailsList([{ id: 'a' }, { id: 'b' }])
    await Promise.resolve()
  })
  expect(hook.countExecuted).toBe(1)
  expect(hook.initialFailedCount).toBe(1)
  expect(hook.failedRequestsCount).toBe(0)

  await act(async () => {
    finishSecond({ article: 'B', details: [] })
    await Promise.resolve()
  })
  expect(hook.countExecuted).toBe(2)
  expect(hook.failedRequestsCount).toBe(1)
  expect(hook.failedRequestsExecuted).toBe(0)

  await act(async () => {
    finishRetry(undefined)
    await result
  })
  expect(hook.failedRequestsExecuted).toBe(1)
  expect((await result).failedIds).toEqual(['a'])
  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('counts and downloads each product id once, keeping the last listing', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const root = createRoot(document.createElement('div'))
  let hook
  const Test = () => {
    const value = useDownloadProductsDetails()
    useEffect(() => {
      hook = value
    })
    return null
  }
  await act(async () => root.render(React.createElement(Test)))

  let resolveDetails
  const pendingDetails = new Promise((resolve) => {
    resolveDetails = resolve
  })
  getProductDetailsFromPage
    .mockReturnValueOnce(pendingDetails)
    .mockResolvedValueOnce({ article: 'B', details: [] })

  let result
  await act(async () => {
    result = hook.getProductsDetailsList([
      { id: 'a', path: '/first' },
      { id: 'b', path: '/first' },
      { id: 'a', path: '/last' },
    ])
    await Promise.resolve()
  })

  expect(hook.count).toBe(2)
  expect(hook.duplicateCount).toBe(1)
  expect(getProductDetailsFromPage.mock.calls.map(([id]) => id)).toEqual([
    'a',
    'b',
  ])
  await act(async () => {
    resolveDetails({ article: 'A', details: [] })
    await result
  })
  expect(await result).toEqual({
    products: [
      { id: 'a', path: '/last', article: 'A', details: [] },
      { id: 'b', path: '/first', article: 'B', details: [] },
    ],
    failedIds: [],
    duplicateCount: 1,
  })
  expect(hook.countExecuted).toBe(2)
  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})
