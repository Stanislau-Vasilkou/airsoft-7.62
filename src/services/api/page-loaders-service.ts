import axios, { AxiosRequestConfig } from 'axios'

import qs from 'qs'
import { Category, Product, ProductDetailsAndArticle } from '../../models/types'
import {
  parseCategories,
  parseProductDetailsData,
  parseProductsData,
} from '../../utils'
import { messageApi } from '../antd-message-service'
import { userConfigService } from '../localStorage-service'

let requestQueue = Promise.resolve()
let nextRequestAt = 0

const waitForRequestInterval = async () => {
  let release: () => void = () => undefined
  const previousRequest = requestQueue
  requestQueue = new Promise<void>((resolve) => {
    release = resolve
  })

  await previousRequest
  try {
    const config = userConfigService.obtain()
    const min = Math.max(0, Math.floor(config?.requestIntervalMin ?? 0))
    const max = Math.max(min, Math.floor(config?.requestIntervalMax ?? 0))
    const wait = Math.max(0, nextRequestAt - Date.now())
    if (wait) {
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
    const intervalSeconds = min + Math.floor(Math.random() * (max - min + 1))
    nextRequestAt = Date.now() + intervalSeconds * 1000
  } finally {
    release()
  }
}

const axiosConfig: AxiosRequestConfig = {
  baseURL: '/site-proxy/',
  responseType: 'text',
  paramsSerializer: (params) => qs.stringify(params, { indices: false }),
}

const instance = axios.create(axiosConfig)
export type ProductsPageResult = {
  products: Product[]
  failedPage?: number
}

instance.interceptors.response.use(
  (response) => response.data,
  (err) => {
    return Promise.reject(err.response)
  },
)

export const getAllPaginatedProductsDataFromPage = async (
  path: string,
  page = 1,
  acc: Product[] = [],
): Promise<ProductsPageResult> => {
  try {
    await waitForRequestInterval()
    const response = await instance.get<string, string>(path + '/', {
      params: {
        _: Date.now(),
        page,
      },
    })
    const parser = new DOMParser()

    const document = parser.parseFromString(response, 'text/html')
    const parsedProduct = parseProductsData(document, path)

    if (parsedProduct?.length) {
      acc.push(...parsedProduct)
      if (parsedProduct.length === 30) {
        return await getAllPaginatedProductsDataFromPage(path, page + 1, acc)
      }
    }

    return { products: acc }
  } catch (err) {
    messageApi.error(`Ошибка при запросе к странице ${page} категории ${path}`)
    return { products: acc, failedPage: page }
  }
}

export const getProductDetailsFromPage = async (
  id: string,
): Promise<ProductDetailsAndArticle | void> => {
  try {
    await waitForRequestInterval()
    const response = await instance.get<string, string>(id + '/')
    const parser = new DOMParser()
    const document = parser.parseFromString(response, 'text/html')

    return parseProductDetailsData(document)
  } catch (err) {
    messageApi.error(`Ошибка при запросе к продукту id: ${id}`)
  }
}

export const getCategoriesFromPage = async (): Promise<Category[] | void> => {
  try {
    await waitForRequestInterval()
    const response = await instance.get<string, string>('')
    const parser = new DOMParser()
    const document = parser.parseFromString(response, 'text/html')

    return parseCategories(document)
  } catch (err) {
    messageApi.error(`Ошибка при получении каталога товаров`)
  }
}
