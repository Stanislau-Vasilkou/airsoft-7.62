import { UserConfig } from '../models/types'

export const PARSED_SITE_URL = 'https://7-62.ru'
export const APP_HOST = 'http://localhost:3000'
export const CATEGORY_PATH = 'category/'

export const SELECTORS = {
  ARTICLE: '.artnumber',
  CATEGORIES_LIST: '.side_menu_categories ul.menu > li',
  CATEGORY: '.link > a',
  IMAGE: '.image_wrap img',
  OLD_PRICE: '.compare-at-price',
  PRICE: '.price-new',
  PRODUCT: '.product',
  PRODUCT_DETAILS_NAME: '.name',
  PRODUCT_DETAILS_TABLE_ROWS: '#product-features > tbody > tr',
  PRODUCT_DETAILS_VALUE: '.value',
  PRODUCT_ID: '.purchase input',
  PRODUCT_NAME: '.product_name',
  SUB_CATEGORIES_LIST_ITEMS: '.submenu > ul.level2 > li',
  SUB_SUB_CATEGORIES_LIST_ITEMS: '.submenu > ul.level3 > li',
}

export const requiredFieldMessage = 'Обязательно к заполнению'

export const initialConfigState: UserConfig = {
  deliveryRate: 5,
  excelFileId: '',
  excelFileName: 'pars_7_62',
  excelSheetName: 'goods',
  exchangeRate: 4,
  googleFolderId: '',
  googleClientId: '',
}

export const EXCEL_COLUMNS = {
  id: { width: 5 },
  name: { width: 5 },
  price: { width: 5 },
  text: { width: 5 },
  preview: { width: 5 },
  images: { width: 5 },
  tags: { width: 5 },
  sklad: { width: 5 },
  corner: { width: 5 },
  weight: { width: 5 },
  weightPath_id: { width: 5 },
}

export const ROUTES = {
  products: '/category/:parent/:sub_parent?/:product',
}

export const MIME_TYPES = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  googleFolder: 'application/vnd.google-apps.folder',
}
