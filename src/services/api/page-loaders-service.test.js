/* eslint-env jest */
import axios from 'axios'
import { parseProductsData } from '../../utils'
import { messageApi } from '../antd-message-service'
import { getAllPaginatedProductsDataFromPage } from './page-loaders-service'

jest.mock('axios', () => {
  const instance = {
    get: jest.fn(),
    interceptors: { response: { use: jest.fn() } },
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
})

test('preserves products and the failed page when pagination fails again after a retry', async () => {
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
})
