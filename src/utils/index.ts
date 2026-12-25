import * as XLSX from 'xlsx'
import {
  APP_HOST,
  PARSED_SITE_URL,
  CATEGORY_PATH,
  SELECTORS,
} from '../constansts'
import {
  BackupFile,
  Category,
  ExcelCategoryMapping,
  ExcelColumn,
  FlattenCategory,
  Product,
  ProductDetailsAndArticle,
  UserConfig,
} from '../models/types'

export const parseProductsData = (page: Document, path: string): Product[] => {
  const products: Product[] = []

  const productElements = page.querySelectorAll(SELECTORS.PRODUCT)

  productElements.forEach((item) => {
    const title =
      item.querySelector(SELECTORS.PRODUCT_NAME)?.textContent?.trim() || ''
    const price = item.querySelector(SELECTORS.PRICE)?.textContent?.trim() || ''
    const id =
      (item.querySelector(SELECTORS.PRODUCT_ID) as HTMLInputElement)?.value ||
      ''
    const image =
      (item.querySelector(SELECTORS.IMAGE) as HTMLImageElement)?.src || ''

    const parts = path.replace(`/${CATEGORY_PATH}`, '').split('/')

    if (title && id) {
      products.push({
        id,
        title,
        price,
        category: parts[parts.length - 1],
        parentCategory: parts[0],
        path,
        image: image ? `${PARSED_SITE_URL}${image.replace(APP_HOST, '')}` : '',
      })
    }
  })
  return products
}

export const parseProductDetailsData = (
  page: Document,
): ProductDetailsAndArticle => {
  const article =
    page.querySelector(SELECTORS.ARTICLE)?.textContent?.trim() || ''
  const detailsTableRows = page.querySelectorAll(
    SELECTORS.PRODUCT_DETAILS_TABLE_ROWS,
  )

  const details: Product['details'] = []

  if (detailsTableRows?.length) {
    detailsTableRows.forEach((item) => {
      const name =
        item
          .querySelector(SELECTORS.PRODUCT_DETAILS_NAME)
          ?.textContent?.trim() || ''
      const value =
        item
          .querySelector(SELECTORS.PRODUCT_DETAILS_VALUE)
          ?.textContent?.trim() || ''
      if (name && value) {
        details.push({ name, value })
      }
    })
  }

  return {
    article,
    details,
  }
}

export const parseCategories = (page: Document): Category[] => {
  const categories: Category[] = []

  const categoriesElements = page.querySelectorAll(SELECTORS.CATEGORIES_LIST)

  categoriesElements.forEach((categoryEl) => {
    const el = categoryEl.querySelector(SELECTORS.CATEGORY) as HTMLAnchorElement
    const title = el?.textContent?.trim() || ''
    const id = getCategoryId(el?.href)
    const path = getCategoryUrl(el?.href)

    if (title && id) {
      let subCategories: Category[] = []
      const subCategoriesElements = categoryEl.querySelectorAll(
        SELECTORS.SUB_CATEGORIES_LIST_ITEMS,
      )

      if (subCategoriesElements.length > 0) {
        subCategoriesElements.forEach((subCategoryEl) => {
          const el = subCategoryEl.querySelector(
            SELECTORS.CATEGORY,
          ) as HTMLAnchorElement
          const title = el?.textContent?.trim() || ''
          const id = getCategoryId(el?.href)
          const path = getCategoryUrl(el?.href)

          if (title && id) {
            let subSubCategories: Category[] = []
            const subSubCategoriesElements = subCategoryEl.querySelectorAll(
              SELECTORS.SUB_SUB_CATEGORIES_LIST_ITEMS,
            )

            if (subSubCategoriesElements.length > 0) {
              subSubCategoriesElements.forEach((subSubCategoryEl) => {
                const el = subSubCategoryEl.querySelector(
                  SELECTORS.CATEGORY,
                ) as HTMLAnchorElement
                const title = el?.textContent?.trim() || ''
                const id = getCategoryId(el?.href)
                const path = getCategoryUrl(el?.href)

                if (title && id) {
                  subSubCategories.push({ title, id, path, subCategories: [] })
                }
              })
            }

            subCategories.push({
              title,
              id,
              path,
              subCategories: subSubCategories,
            })
            subSubCategories = []
          }
        })
      }

      categories.push({ title, id, path, subCategories })
      subCategories = []
    }
  })
  return categories
}

export const isWeightDetail = ({ name }: { name: string }): boolean =>
  ['вес', 'масса'].includes(name?.toLowerCase())

export const getProductWeight = (
  details: Product['details'],
): number | null => {
  const weightDetail = details?.find(isWeightDetail)

  if (weightDetail?.value) {
    const rawValue = weightDetail.value.trim()
    if (/^\d+(?:[,.]\d+)?$/.test(rawValue)) {
      return parseFloat(rawValue.replace(',', '.'))
    }

    const regex = /([\d,.]+)\s*(гр\.?|г|кг\.?)/i
    const m = weightDetail?.value.match(regex)
    if (!m) {
      return null
    }

    const value = parseFloat(m[1].replace(',', '.'))
    const unit = m[2].replace(/\.$/, '').toLowerCase()

    if (value > 1000 || ['гр', 'г'].includes(unit)) {
      return +value / 1000
    }

    return +value
  }

  return null
}

export const getCategoryUrl = (href: string): string => {
  return href?.replace(/\/+$/, '').replace(APP_HOST, '') || ''
}

export const getCategoryId = (href: string): string => {
  const path =
    href?.replace(/\/+$/, '').replace(APP_HOST + CATEGORY_PATH, '') || ''
  const parts = path.split('/')
  return parts?.[parts.length - 1]
}

export const getAllProductsLeafsPaths = (category: Category): string[] => {
  if (!category.subCategories?.length) {
    return [category.path]
  }

  return category.subCategories.flatMap(getAllProductsLeafsPaths)
}

export const createProductsExcelFile = (
  data: Product[],
  {
    exchangeRate,
    deliveryRate,
    excelSheetName,
  }: Pick<UserConfig, 'exchangeRate' | 'deliveryRate' | 'excelSheetName'>,
  columns: ExcelColumn[],
  categoryMappings: ExcelCategoryMapping[] = [],
) => {
  const categoryValues = new Map(
    categoryMappings.map(({ path, value }) => [path, value]),
  )
  const excelData = data.map((product) => {
    const { article, details, price } = product
    const weight = details?.length ? getProductWeight(details) : 1
    return columns.map((column) => {
      let value: string | number | boolean
      if (column.source === 'static') {
        value = column.staticValue ?? ''
      } else {
        const { field } = column
        switch (field) {
          case 'prefixedArticle':
            value = 'z' + article
            break
          case 'convertedPrice':
            value =
              getProductPrice(price, exchangeRate) +
              getDeliveryPrice(weight, deliveryRate)
            break
          case 'details':
            value = details?.length ? getProductDetailsString(details) : ''
            break
          case 'weight':
            value = weight ?? ''
            break
          case 'deleted':
            value = Boolean(product.deleted)
            break
          case 'empty':
            value = ''
            break
          case 'stock':
            value = 0
            break
          case 'deliveryTime':
            value = '3-6 недель'
            break
          case 'category':
            value = categoryValues.get(product.path) ?? product.category
            break
          case 'id':
          case 'article':
          case 'title':
          case 'price':
          case 'parentCategory':
          case 'path':
          case 'image':
            value = product[field] ?? ''
            break
          default:
            value =
              details?.find(({ name }) => name === field.slice(7))?.value || ''
            break
        }
      }
      if (column.searchValue) {
        const stringValue = String(value)
        if (stringValue.includes(column.searchValue)) {
          return stringValue
            .split(column.searchValue)
            .join(column.replaceValue ?? '')
        }
      }
      return value
    })
  })

  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.aoa_to_sheet([
    columns.map(({ name }) => name),
    ...excelData,
  ])
  worksheet['!cols'] = columns.map(({ width }) => ({ width: width * 10 }))

  XLSX.utils.book_append_sheet(workbook, worksheet, excelSheetName)

  return workbook
}

export const getDeliveryPrice = (weight: number | null, rate: number) => {
  if (weight === null) {
    return 0
  }
  return Number(weight > 1 ? Math.ceil(weight * rate) : 0)
}
export const getProductPrice = (value: string, rate: number) => {
  const sum = value.replace(/\D/g, '')
  return Math.ceil((+sum * rate) / 100)
}

export const getProductDetailsString = (
  details: Required<Product>['details'],
) => details.map(({ value, name }) => `${name}: ${value}`).join('\n')

export function flattenCategories(root: Category): FlattenCategory[] {
  const out: FlattenCategory[] = []
  function traverse(node: Category): void {
    const { subCategories, ...rest } = node
    out.push(rest as FlattenCategory)
    subCategories?.forEach((child) => traverse(child))
  }

  traverse(root)
  return out
}

export const createDbBackupFile = (
  products: Product[],
  categories: Category[],
  excel: BackupFile['excel'],
  parserConfig?: BackupFile['parserConfig'],
  exchangeRate?: BackupFile['exchangeRate'],
  userConfig?: BackupFile['userConfig'],
): string => {
  const dbObject = {
    categories,
    products,
    excel,
    parserConfig,
    exchangeRate,
    userConfig,
  }
  return JSON.stringify(dbObject)
}
