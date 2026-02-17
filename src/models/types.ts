export type Product = {
  article?: string
  category: string
  deleted?: boolean
  details?: { value: string; name: string }[]
  id: string
  image: string
  parentCategory: string
  path: string
  price: string
  title: string
}

export type ProductDetailsAndArticle = Pick<Product, 'article' | 'details'>

export type Category = {
  count?: number
  id: string
  path: string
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
  googleClientId: string
  googleFolderId: string
}

export type BackupFile = {
  products: Product[]
  categories: Category[]
}

export enum QueryParams {
  UNAUTHORIZED = 'unauthorized',
}
