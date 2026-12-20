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

const axiosConfig: AxiosRequestConfig = {
  baseURL: '/site-proxy/',
  responseType: 'text',
  timeout: 7000,
  paramsSerializer: (params) => qs.stringify(params, { indices: false }),
}

const instance = axios.create(axiosConfig)
export type ProductsPageResult = {
  products: Product[]
  failedPage?: number
}

const createAbortError = () => {
  const error = new Error('Загрузка отменена')
  error.name = 'AbortError'
  return error
}

const throwIfAborted = (signal?: AbortSignal) => {
  if (signal?.aborted) {
    throw createAbortError()
  }
}

const waitForAbortableDelay = (wait: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError())
      return
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', handleAbort)
      resolve()
    }, wait)
    const handleAbort = () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', handleAbort)
      reject(createAbortError())
    }
    signal?.addEventListener('abort', handleAbort, { once: true })
  })

instance.interceptors.response.use(
  (response) => response.data,
  (err) => {
    return Promise.reject(err)
  },
)

const waitForRequestInterval = async (signal?: AbortSignal) => {
  let release: () => void = () => undefined
  const previousRequest = requestQueue
  requestQueue = new Promise<void>((resolve) => {
    release = resolve
  })

  await previousRequest
  try {
    throwIfAborted(signal)
    const config = userConfigService.obtain()
    const min = Math.max(0, Math.floor(config?.requestIntervalMin ?? 0))
    const max = Math.max(min, Math.floor(config?.requestIntervalMax ?? 0))
    const wait = Math.max(0, nextRequestAt - Date.now())
    if (wait) {
      await waitForAbortableDelay(wait, signal)
    }
    throwIfAborted(signal)
    const intervalSeconds = min + Math.floor(Math.random() * (max - min + 1))
    nextRequestAt = Date.now() + intervalSeconds * 1000
  } finally {
    release()
  }
}

export const getAllPaginatedProductsDataFromPage = async (
  path: string,
  page = 1,
  acc: Product[] = [],
  signal?: AbortSignal,
): Promise<ProductsPageResult> => {
  try {
    await waitForRequestInterval(signal)
    throwIfAborted(signal)
    const response = await instance.get<string, string>(path + '/', {
      params: {
        _: Date.now(),
        page,
      },
      signal,
    })
    throwIfAborted(signal)
    const parser = new DOMParser()

    const document = parser.parseFromString(response, 'text/html')
    const parsedProduct = parseProductsData(document, path)

    if (parsedProduct?.length) {
      acc.push(...parsedProduct)
      if (parsedProduct.length === 30) {
        return await getAllPaginatedProductsDataFromPage(
          path,
          page + 1,
          acc,
          signal,
        )
      }
    }

    return { products: acc }
  } catch (err) {
    if (signal?.aborted) {
      throw createAbortError()
    }
    console.error(
      `Ошибка при запросе к странице ${page} категории ${path}`,
      err,
    )
    messageApi.error(`Ошибка при запросе к странице ${page} категории ${path}`)
    return { products: acc, failedPage: page }
  }
}

export const getProductDetailsFromPage = async (
  id: string,
  signal?: AbortSignal,
): Promise<ProductDetailsAndArticle | void> => {
  try {
    await waitForRequestInterval(signal)
    throwIfAborted(signal)
    const response = await instance.get<string, string>(id + '/', { signal })
    throwIfAborted(signal)
    const parser = new DOMParser()
    const document = parser.parseFromString(response, 'text/html')

    return parseProductDetailsData(document)
  } catch (err) {
    if (signal?.aborted) {
      throw createAbortError()
    }
    console.error(`Ошибка при запросе к продукту id: ${id}`, err)
    messageApi.error(`Ошибка при запросе к продукту id: ${id}`)
  }
}

export const getCategoriesFromPage = async (
  signal?: AbortSignal,
): Promise<Category[] | void> => {
  try {
    await waitForRequestInterval(signal)
    throwIfAborted(signal)
    const response = await instance.get<string, string>('', { signal })
    throwIfAborted(signal)
    const parser = new DOMParser()
    const document = parser.parseFromString(response, 'text/html')

    return parseCategories(document)
  } catch (err) {
    if (signal?.aborted) {
      throw createAbortError()
    }
    console.error('Ошибка при получении каталога товаров', err)
    messageApi.error(`Ошибка при получении каталога товаров`)
  }
}
