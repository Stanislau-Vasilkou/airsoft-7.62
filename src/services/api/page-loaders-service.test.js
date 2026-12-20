/* eslint-env jest */
import axios from 'axios'
import { initialConfigState } from '../../constansts'
import { parseProductsData } from '../../utils'
import { messageApi } from '../antd-message-service'
import {
  getAllPaginatedProductsDataFromPage,
  getProductDetailsFromPage,
} from './page-loaders-service'

jest.mock('axios', () => {
  const instance = {
    get: jest.fn(),
    interceptors: {
      response: {
        use: (onSuccess, onError) => {
          instance.onError = onError
        },
      },
    },
  }
  return {
    create: (config) => {
      if (config) {
        instance.config = config
      }
      return instance
    },
  }
})
jest.mock('../../utils', () => ({
  parseCategories: jest.fn(),
  parseProductDetailsData: jest.fn(),
  parseProductsData: jest.fn(),
}))
jest.mock('../antd-message-service', () => ({
  messageApi: { error: jest.fn() },
}))

test('loads site pages through the same-origin proxy', () => {
  expect(axios.create().config.baseURL).toBe('/site-proxy/')
  expect(axios.create().config.timeout).toBe(12000)
})

test('preserves the original error when the request times out without a response', async () => {
  const instance = axios.create()
  const error = Object.assign(new Error('timeout of 12000ms exceeded'), {
    code: 'ECONNABORTED',
  })

  await expect(instance.onError(error)).rejects.toBe(error)
  instance.get.mockRejectedValueOnce(error)
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  try {
    await expect(getProductDetailsFromPage('product')).resolves.toBeUndefined()
    expect(log).toHaveBeenCalledWith(
      'Ошибка при запросе к продукту id: product',
      error,
    )
    expect(messageApi.error).toHaveBeenCalled()
  } finally {
    log.mockRestore()
  }
})

test('aborts a product request without reporting it as a failed page', async () => {
  const instance = axios.create()
  const controller = new AbortController()
  controller.abort()

  await expect(
    getProductDetailsFromPage('product', controller.signal),
  ).rejects.toHaveProperty('name', 'AbortError')
  expect(instance.get).not.toHaveBeenCalled()
  expect(messageApi.error).not.toHaveBeenCalled()
})

test('preserves products and the failed page when pagination fails again after a retry', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  const instance = axios.create()
  const firstPage = Array.from({ length: 30 }, (_, index) => ({
    id: `first-${index}`,
  }))
  const secondPage = Array.from({ length: 30 }, (_, index) => ({
    id: `second-${index}`,
  }))
  instance.get
    .mockResolvedValueOnce('<html></html>')
    .mockRejectedValueOnce(new Error('page 2'))
    .mockResolvedValueOnce('<html></html>')
    .mockRejectedValueOnce(new Error('page 3'))
  parseProductsData
    .mockReturnValueOnce(firstPage)
    .mockReturnValueOnce(secondPage)

  const first = await getAllPaginatedProductsDataFromPage('/category/a')
  expect(first).toEqual({ products: firstPage, failedPage: 2 })

  const retry = await getAllPaginatedProductsDataFromPage(
    '/category/a',
    first.failedPage,
    first.products,
  )

  expect(retry).toEqual({
    products: [...firstPage, ...secondPage],
    failedPage: 3,
  })
  expect(
    instance.get.mock.calls.map(([, options]) => options.params.page),
  ).toEqual([1, 2, 2, 3])
  expect(messageApi.error).toHaveBeenCalledTimes(2)
  log.mockRestore()
})

test('spaces site requests by the configured random interval', async () => {
  jest.useFakeTimers('modern')
  localStorage.setItem(
    'user-config',
    JSON.stringify({
      ...initialConfigState,
      requestIntervalMin: 1,
      requestIntervalMax: 1,
    }),
  )
  const instance = axios.create()
  instance.get.mockResolvedValue('<html></html>')

  try {
    await getProductDetailsFromPage('first')
    const secondRequest = getProductDetailsFromPage('second')
    await Promise.resolve()

    expect(instance.get).toHaveBeenCalledTimes(1)
    jest.advanceTimersByTime(1000)
    await secondRequest
    expect(instance.get).toHaveBeenCalledTimes(2)
  } finally {
    localStorage.clear()
    jest.useRealTimers()
  }
})
