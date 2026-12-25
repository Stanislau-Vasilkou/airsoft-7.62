import { UserConfig } from '../models/types'

export const PARSED_SITE_URL = 'https://7-62.ru'
export const APP_HOST = location.origin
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
  googleBackupFolderId: '',
  googleFolderId: '',
  parserConcurrency: 10,
  requestIntervalMin: 0,
  requestIntervalMax: 0,
  priceDropPercent: 50,
  priceIncreaseFactor: 2,
}

export const ROUTES = {
  category: '/category/:parent/:sub_parent?',
  invalidProducts: '/products/invalid',
  products: '/category/:parent/:sub_parent?/:product',
}

export const MIME_TYPES = {
  json: 'application/json',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  googleFolder: 'application/vnd.google-apps.folder',
}
