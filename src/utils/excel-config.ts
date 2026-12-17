import { IDBPDatabase } from 'idb'
import { ExcelColumn, ExcelField } from '../models/types'
import { AppDatabase, EXCEL_STORE_NAME } from '../services/indexedDb-service'

type StandardExcelField = Exclude<ExcelField, `detail:${string}`>

export const EXCEL_FIELDS: { value: StandardExcelField; label: string }[] = [
  { value: 'id', label: 'ID товара' },
  { value: 'prefixedArticle', label: 'Артикул с префиксом z' },
  { value: 'article', label: 'Артикул' },
  { value: 'title', label: 'Название' },
  { value: 'price', label: 'Исходная цена' },
  { value: 'convertedPrice', label: 'Цена с пересчётом и доставкой' },
  { value: 'category', label: 'Категория' },
  { value: 'parentCategory', label: 'Родительская категория' },
  { value: 'path', label: 'Путь категории' },
  { value: 'image', label: 'Изображение' },
  { value: 'deleted', label: 'Удалён' },
  { value: 'details', label: 'Все характеристики' },
  { value: 'weight', label: 'Вес' },
  { value: 'empty', label: 'Пустое значение' },
  { value: 'stock', label: 'Остаток: 0' },
  { value: 'deliveryTime', label: 'Срок поставки: 3-6 недель' },
]

export const EXCEL_FIELD_EXAMPLES: Record<StandardExcelField, string> = {
  id: '123',
  prefixedArticle: 'zA1',
  article: 'A1',
  title: 'Товар',
  price: '2 000 руб.',
  convertedPrice: '90',
  category: 'Категория',
  parentCategory: 'Родитель',
  path: '/catalog',
  image: 'https://7-62.ru/image.jpg',
  deleted: 'false',
  details: 'Вес: 2 кг.\nМатериал: Сталь',
  weight: '2',
  empty: '',
  stock: '0',
  deliveryTime: '3-6 недель',
}

export const DEFAULT_EXCEL_WIDTH = 2

export const DEFAULT_EXCEL_COLUMNS: ExcelColumn[] = [
  { name: 'id', field: 'prefixedArticle', width: DEFAULT_EXCEL_WIDTH },
  { name: 'name', field: 'title', width: DEFAULT_EXCEL_WIDTH },
  { name: 'price', field: 'convertedPrice', width: DEFAULT_EXCEL_WIDTH },
  { name: 'price_rus', field: 'price', width: DEFAULT_EXCEL_WIDTH },
  { name: 'text', field: 'details', width: DEFAULT_EXCEL_WIDTH },
  { name: 'preview', field: 'image', width: DEFAULT_EXCEL_WIDTH },
  { name: 'images', field: 'empty', width: DEFAULT_EXCEL_WIDTH },
  { name: 'tags', field: 'category', width: DEFAULT_EXCEL_WIDTH },
  { name: 'sklad', field: 'stock', width: DEFAULT_EXCEL_WIDTH },
  { name: 'corner', field: 'deliveryTime', width: DEFAULT_EXCEL_WIDTH },
  { name: 'weight', field: 'weight', width: DEFAULT_EXCEL_WIDTH },
  { name: 'Path_id', field: 'id', width: DEFAULT_EXCEL_WIDTH },
]

export const isValidExcelColumns = (value: unknown): value is ExcelColumn[] => {
  if (!Array.isArray(value) || !value.length) {
    return false
  }
  return value.every((column) => {
    if (!column || typeof column !== 'object') {
      return false
    }
    const {
      name,
      field,
      source,
      staticValue,
      searchValue,
      replaceValue,
      width,
    } = column
    const hasValidField =
      typeof field === 'string' &&
      (EXCEL_FIELDS.some((option) => option.value === field) ||
        (field.startsWith('detail:') && field.slice(7).trim().length > 0))
    return (
      typeof name === 'string' &&
      name.trim().length > 0 &&
      (source === undefined || source === 'field' || source === 'static') &&
      (source === 'static'
        ? field === undefined || hasValidField
        : hasValidField) &&
      (staticValue === undefined || typeof staticValue === 'string') &&
      (searchValue === undefined || typeof searchValue === 'string') &&
      (replaceValue === undefined || typeof replaceValue === 'string') &&
      Number.isInteger(width) &&
      width >= 1 &&
      width <= 10
    )
  })
}

export const getExcelColumns = async (
  db: IDBPDatabase<AppDatabase>,
): Promise<ExcelColumn[]> => {
  const config = await db.get(EXCEL_STORE_NAME, 'config')
  if (!config) {
    return DEFAULT_EXCEL_COLUMNS.map((column) => ({ ...column }))
  }
  if (!isValidExcelColumns(config.columns)) {
    throw new Error('Некорректная конфигурация Excel')
  }
  return config.columns
}
