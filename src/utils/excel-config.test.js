/* eslint-env jest */
import 'core-js/stable/structured-clone'
import 'fake-indexeddb/auto'
import { deleteDB, openDB } from 'idb'
import * as XLSX from 'xlsx'
import {
  DEFAULT_EXCEL_COLUMNS,
  getExcelCategoryOptions,
  getExcelColumns,
  getExcelConfig,
  isValidExcelCategoryMappings,
  isValidExcelColumns,
} from './excel-config'
import { createProductsExcelFile } from './index'

const config = { exchangeRate: 4, deliveryRate: 5, excelSheetName: 'goods' }
const product = {
  id: '123',
  title: 'Товар',
  article: 'A1',
  price: '2 000 руб.',
  category: 'Категория',
  parentCategory: 'Родитель',
  path: '/catalog',
  image: 'image.jpg',
  details: [
    { name: 'Вес', value: '2 кг.' },
    { name: 'Материал', value: 'Сталь' },
  ],
}

test('preserves the default Excel headers and values', () => {
  const book = createProductsExcelFile([product], config, DEFAULT_EXCEL_COLUMNS)
  expect(book.Sheets.goods['!cols']).toEqual(
    Array(DEFAULT_EXCEL_COLUMNS.length).fill({ width: 20 }),
  )
  expect(XLSX.utils.sheet_to_json(book.Sheets.goods, { header: 1 })).toEqual([
    [
      'id',
      'name',
      'price',
      'price_rus',
      'text',
      'preview',
      'images',
      'tags',
      'sklad',
      'corner',
      'weight',
      'Path_id',
    ],
    [
      'zA1',
      'Товар',
      90,
      '2 000 руб.',
      'Вес: 2 кг.\nМатериал: Сталь',
      'image.jpg',
      '',
      'Категория',
      0,
      '3-6 недель',
      2,
      '123',
    ],
  ])
  const file = XLSX.write(book, { type: 'array', bookType: 'xlsx' })
  const restored = XLSX.read(file, { type: 'array' }).Sheets.goods
  expect(XLSX.utils.sheet_to_json(restored, { header: 1 })[1][4]).toBe(
    'Вес: 2 кг.\nМатериал: Сталь',
  )
})

test('exports configured columns, detail values, duplicate names and widths', () => {
  const columns = [
    { name: 'Данные', field: 'detail:Материал', width: 3 },
    { name: 'Данные', field: 'id', width: 7 },
    { name: 'Путь', field: 'path', width: 1 },
    { name: 'Нет', field: 'detail:Отсутствует', width: 10 },
  ]
  const book = createProductsExcelFile([product], config, columns)
  const sheet = book.Sheets.goods
  expect(XLSX.utils.sheet_to_json(sheet, { header: 1 })).toEqual([
    ['Данные', 'Данные', 'Путь', 'Нет'],
    ['Сталь', '123', '/catalog', ''],
  ])
  expect(sheet['!cols']).toEqual([
    { width: 30 },
    { width: 70 },
    { width: 10 },
    { width: 100 },
  ])
  const file = XLSX.write(book, { type: 'array', bookType: 'xlsx' })
  const restored = XLSX.read(file, { type: 'array', cellStyles: true }).Sheets
    .goods
  expect(XLSX.utils.sheet_to_json(restored, { header: 1 })).toEqual([
    ['Данные', 'Данные', 'Путь', 'Нет'],
    ['Сталь', '123', '/catalog', ''],
  ])
  expect(restored['!cols'].map(({ width }) => width)).toEqual([30, 70, 10, 100])
  const empty = createProductsExcelFile([], config, columns).Sheets.goods
  expect(XLSX.utils.sheet_to_json(empty, { header: 1 })).toEqual([
    ['Данные', 'Данные', 'Путь', 'Нет'],
  ])
})

test('exports static text and applies plain substring replacements', () => {
  const columns = [
    {
      name: 'Статично',
      source: 'static',
      staticValue: 'готово',
      width: 2,
    },
    {
      name: 'Изображение',
      field: 'image',
      searchValue: '.jpg',
      replaceValue: '.webp',
      width: 2,
    },
    {
      name: 'Цена',
      field: 'price',
      searchValue: 'руб',
      replaceValue: 'RUB',
      width: 2,
    },
  ]
  const sheet = createProductsExcelFile([product], config, columns).Sheets.goods
  expect(XLSX.utils.sheet_to_json(sheet, { header: 1 })).toEqual([
    ['Статично', 'Изображение', 'Цена'],
    ['готово', 'image.webp', '2 000 RUB.'],
  ])
})

test('maps category by full path before applying column replacements', () => {
  const columns = [
    {
      name: 'Категория',
      field: 'category',
      searchValue: 'gas',
      replaceValue: 'GAS',
      width: 2,
    },
    { name: 'Родитель', field: 'parentCategory', width: 2 },
    { name: 'Статично', source: 'static', staticValue: 'gas', width: 2 },
  ]
  const products = [
    { ...product, category: 'gas', path: '/category/pistols/gas' },
    { ...product, id: '2', category: 'gas', path: '/category/rifles/gas' },
    {
      ...product,
      id: '3',
      category: 'spring',
      path: '/category/pistols/spring',
    },
  ]
  const mappings = [
    { path: '/category/pistols/gas', value: 'pistols-gas' },
    { path: '/category/rifles/gas', value: 'rifles-gas' },
  ]
  const workbook = createProductsExcelFile(products, config, columns, mappings)
  const restored = XLSX.read(
    XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }),
    { type: 'array' },
  )
  expect(
    XLSX.utils.sheet_to_json(restored.Sheets.goods, { header: 1 }),
  ).toEqual([
    ['Категория', 'Родитель', 'Статично'],
    ['pistols-GAS', 'Родитель', 'gas'],
    ['rifles-GAS', 'Родитель', 'gas'],
    ['spring', 'Родитель', 'gas'],
  ])
})

test('builds category selectors with Russian ancestor names and leaf codes', () => {
  const options = getExcelCategoryOptions([
    {
      title: 'Пистолеты',
      path: '/category/pistols',
      subCategories: [
        {
          title: 'Пистолеты',
          path: '/category/pistols/pistols',
          subCategories: [
            {
              title: 'Газовые',
              path: '/category/pistols/pistols/gas',
              subCategories: [],
            },
          ],
        },
      ],
    },
  ])
  expect(options).toEqual([
    { value: '/category/pistols', label: 'Пистолеты', code: 'pistols' },
    {
      value: '/category/pistols/pistols',
      label: 'Пистолеты / Пистолеты',
      code: 'pistols',
    },
    {
      value: '/category/pistols/pistols/gas',
      label: 'Пистолеты / Пистолеты / Газовые',
      code: 'gas',
    },
  ])
})

test.each([
  [[{ path: '/a', value: ' ' }]],
  [[{ path: ' ', value: 'name' }]],
  [
    [
      { path: '/a', value: 'one' },
      { path: '/a', value: 'two' },
    ],
  ],
  [[{ path: '/a', value: 123 }]],
])('rejects invalid category mappings %j', (mappings) => {
  expect(isValidExcelCategoryMappings(mappings)).toBe(false)
})

test('accepts static columns without a database field', () => {
  expect(
    isValidExcelColumns([
      { name: 'Статично', source: 'static', staticValue: 'готово', width: 2 },
    ]),
  ).toBe(true)
})

test('loads defaults only if no settings have been saved', async () => {
  const db = await openDB('excel-config-test', 1, {
    upgrade(database) {
      database.createObjectStore('excel', { keyPath: 'id' })
    },
  })
  try {
    expect(await getExcelColumns(db)).toEqual(DEFAULT_EXCEL_COLUMNS)
    const columns = [{ name: 'Код', field: 'id', width: 5 }]
    await db.put('excel', { id: 'config', columns })
    expect(await getExcelColumns(db)).toEqual(columns)
    expect(await getExcelConfig(db)).toEqual({ id: 'config', columns })
    await db.put('excel', {
      id: 'config',
      columns,
      categoryMappings: [{ path: '/a', value: '' }],
    })
    await expect(getExcelConfig(db)).rejects.toThrow()
    await db.put('excel', { id: 'config', columns: [] })
    await expect(getExcelColumns(db)).rejects.toThrow()
  } finally {
    db.close()
    await deleteDB('excel-config-test')
  }
})

test.each([
  [[]],
  [[{ name: ' ', field: 'id', width: 1 }]],
  [[{ name: 'x', field: 'unknown', width: 1 }]],
  [[{ name: 'x', field: 'detail:', width: 1 }]],
  [[{ name: 'x', field: 'id', width: 0 }]],
  [[{ name: 'x', field: 'id', width: 1.5 }]],
  [[{ name: 'x', field: 'id', width: 11 }]],
  [[{ name: 'x', field: 'id', source: 'other', width: 1 }]],
  [[{ name: 'x', field: 'id', staticValue: 1, width: 1 }]],
])('rejects invalid Excel configuration %j', (columns) => {
  expect(isValidExcelColumns(columns)).toBe(false)
})
