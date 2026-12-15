import axios, { AxiosRequestConfig } from 'axios'

import qs from 'qs'
import { PARSED_SITE_URL } from '../../constansts'
import { Category, Product, ProductDetailsAndArticle } from '../../models/types'
import {
  parseCategories,
  parseProductDetailsData,
  parseProductsData,
} from '../../utils'
import { messageApi } from '../antd-message-service'

// const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const axiosConfig: AxiosRequestConfig = {
  baseURL: PARSED_SITE_URL,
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
    const response = await instance.get<string, string>('')
    const parser = new DOMParser()
    const document = parser.parseFromString(response, 'text/html')

    return parseCategories(document)
  } catch (err) {
    messageApi.error(`Ошибка при получении каталога товаров`)
  }
}
