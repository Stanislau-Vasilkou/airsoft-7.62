export type Product = {
  article?: string
  category: string
  createdAt?: string
  deleted?: boolean
  deletedAt?: string
  deletionHistory?: string[]
  details?: { value: string; name: string }[]
  id: string
  image: string
  parentCategory: string
  path: string
  price: string
  title: string
  updatedAt?: string
}

export type ProductDetailsAndArticle = Pick<Product, 'article' | 'details'>

export type Category = {
  counts?: {
    active?: number
    all: number
    deleted?: number
  }
  id: string
  path: string
  selected?: boolean
  subCategories: Category[]
  title: string
}

export type FlattenCategory = Pick<Category, 'title' | 'id' | 'path'>

export type UserConfig = {
  deliveryRate: number
  exchangeRate: number
  excelFileId: string
  excelFileName: string
  excelSheetName: string
  googleFolderId: string
  googleBackupFolderId: string
  parserConcurrency: number
  requestIntervalMin: number
  requestIntervalMax: number
  priceDropPercent?: number
  priceIncreaseFactor?: number
}

export type ParserConfig = Pick<
  UserConfig,
  'parserConcurrency' | 'requestIntervalMin' | 'requestIntervalMax'
>

export type ExcelField =
  | 'article'
  | 'category'
  | 'convertedPrice'
  | 'deliveryTime'
  | 'deleted'
  | 'details'
  | 'empty'
  | 'id'
  | 'image'
  | 'parentCategory'
  | 'path'
  | 'prefixedArticle'
  | 'price'
  | 'stock'
  | 'title'
  | 'weight'
  | `detail:${string}`

type ExcelColumnBase = {
  name: string
  searchValue?: string
  replaceValue?: string
  width: number
}

export type ExcelColumn = ExcelColumnBase &
  (
    | { source?: 'field'; field: ExcelField; staticValue?: string }
    | { source: 'static'; field?: ExcelField; staticValue?: string }
  )

export type ExcelCategoryMapping = {
  path: string
  value: string
}

export type ExcelConfig = {
  id: 'config'
  columns: ExcelColumn[]
  categoryMappings?: ExcelCategoryMapping[]
}

export type BackupFile = {
  products: Product[]
  categories: Category[]
  excel?: ExcelConfig[]
  parserConfig?: ParserConfig
  exchangeRate?: number
  userConfig?: UserConfig
}

export enum QueryParams {
  CATEGORIES = 'categories',
  SEARCH = 'search',
  UNAUTHORIZED = 'unauthorized',
}
