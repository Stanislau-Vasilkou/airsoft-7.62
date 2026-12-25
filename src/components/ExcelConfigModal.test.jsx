/* eslint-env jest */
import 'core-js/stable/structured-clone'
import 'fake-indexeddb/auto'
import { deleteDB, openDB } from 'idb'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import * as XLSX from 'xlsx'
import { initialConfigState } from '../constansts'
import { IndexedDbContext } from '../providers/IndexedDbProvider'
import { createProductsExcelFile } from '../utils'
import { ConfigFormModal } from './ConfigFormModal'

jest.mock(
  '@rc-component/picker/locale/en_US',
  () => jest.requireActual('@rc-component/picker/lib/locale/en_US'),
  { virtual: true },
)
jest.mock('antd', () => {
  const component = (name) => jest.requireActual(`antd/lib/${name}`).default
  return {
    Alert: component('alert'),
    Button: component('button'),
    Col: component('grid/col'),
    Flex: component('flex'),
    Form: component('form'),
    Input: component('input'),
    InputNumber: component('input-number'),
    message: component('message'),
    Modal: component('modal'),
    Row: component('grid/row'),
    Select: component('select'),
    Spin: component('spin'),
    Switch: component('switch'),
    Tabs: component('tabs'),
    Tooltip: component('tooltip'),
    Typography: component('typography'),
  }
})
jest.mock('../providers/IndexedDbProvider', () => ({
  IndexedDbContext: jest.requireActual('react').createContext(null),
}))

const wait = () => new Promise((resolve) => setTimeout(resolve, 50))

test('opens Excel settings, edits a column and saves it to IndexedDB', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  globalThis.MessageChannel = class {
    constructor() {
      this.port1 = {}
      this.port2 = {
        postMessage: () => setTimeout(() => this.port1.onmessage(), 0),
      }
    }
  }
  globalThis.ResizeObserver = class {
    observe() {
      return undefined
    }
    unobserve() {
      return undefined
    }
    disconnect() {
      return undefined
    }
  }
  window.matchMedia = () => ({
    matches: false,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })
  const db = await openDB('excel-modal-test', 1, {
    upgrade(database) {
      database.createObjectStore('products', { keyPath: 'id' })
      database.createObjectStore('excel', { keyPath: 'id' })
      database.createObjectStore('categories', { keyPath: 'id' })
    },
  })
  await db.put('products', {
    id: '1',
    details: [{ name: 'Материал', value: 'Сталь' }],
  })
  await db.put('categories', {
    id: 'pistols',
    title: 'Пистолеты',
    path: '/category/pistols',
    subCategories: [
      {
        id: 'gas',
        title: 'Газовые',
        path: '/category/pistols/gas',
        subCategories: [],
      },
    ],
  })
  await db.put('excel', {
    id: 'config',
    columns: [
      { name: 'Старое имя', field: 'title', width: 3 },
      { name: 'Код', field: 'id', searchValue: '.jpg', width: 5 },
      { name: 'Путь', field: 'path', width: 4 },
    ],
  })
  let resolveSave
  const savedPromise = new Promise((resolve) => {
    resolveSave = resolve
  })
  const contextDb = {
    get: (...args) => db.get(...args),
    getAll: (...args) => db.getAll(...args),
    put: (...args) => {
      const request = db.put(...args)
      request.then(resolveSave, resolveSave)
      return request
    },
  }

  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const onExcelSaved = jest.fn()
  try {
    const renderConfig = (open, backupFolderId) => (
      <IndexedDbContext.Provider value={contextDb}>
        <ConfigFormModal
          open={open}
          initialState={{
            ...initialConfigState,
            googleBackupFolderId: backupFolderId,
          }}
          onSubmit={jest.fn()}
          onExcelSaved={onExcelSaved}
        />
      </IndexedDbContext.Provider>
    )
    await act(async () => {
      root.render(renderConfig(true, 'old-folder'))
      await wait()
    })
    expect(document.querySelector('#basic_googleBackupFolderId').value).toBe(
      'old-folder',
    )
    await act(async () => {
      root.render(renderConfig(false, 'old-folder'))
      await wait()
    })
    await act(async () => {
      root.render(renderConfig(true, 'current-folder'))
      await wait()
    })
    expect(document.querySelector('#basic_googleBackupFolderId').value).toBe(
      'current-folder',
    )
    const openButton = Array.from(document.querySelectorAll('button')).find(
      (button) => button.textContent.includes('Конфигурация Excel файла'),
    )
    expect(openButton).toBeDefined()
    await act(async () => {
      openButton.click()
      await wait()
    })
    const input = document.querySelector('[aria-label="Имя колонки 1"]')
    expect(input.value).toBe('Старое имя')
    const field = document.querySelector('[aria-label="Значение колонки 1"]')
    const width = document.querySelector('[aria-label="Ширина колонки 1"]')
    const formattingButtons = () =>
      document.querySelectorAll('[aria-label="Правила форматирования"]')
    expect(formattingButtons()[0].classList.contains('ant-btn-primary')).toBe(
      false,
    )
    expect(formattingButtons()[1].classList.contains('ant-btn-primary')).toBe(
      true,
    )
    await act(async () => {
      formattingButtons()[0].click()
      await wait()
    })
    const searchInput = document.querySelector(
      'input[placeholder=".jpeg, руб, .480."]',
    )
    const setSearchValue = async (value) => {
      await act(async () => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          'value',
        ).set.call(searchInput, value)
        searchInput.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    await setSearchValue(' ')
    expect(formattingButtons()[0].classList.contains('ant-btn-primary')).toBe(
      true,
    )
    await setSearchValue('')
    expect(formattingButtons()[0].classList.contains('ant-btn-primary')).toBe(
      false,
    )
    await act(async () => {
      Array.from(document.querySelectorAll('button'))
        .find((button) => button.textContent === 'Готово')
        .click()
      await wait()
    })
    expect(field.getAttribute('role')).toBe('combobox')
    expect(width.getAttribute('role')).toBe('spinbutton')
    expect(width.value).toBe('3')
    expect(
      input.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      field.compareDocumentPosition(width) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      ).set
      setter.call(input, 'Название товара')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const selectOption = async (label, text) => {
      const selector = document.querySelector(`[aria-label="${label}"]`)
      await act(async () => {
        selector.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
        selector.click()
        await wait()
      })
      if (text.startsWith('Характеристика:')) {
        await act(async () => {
          Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            'value',
          ).set.call(selector, 'Материал')
          selector.dispatchEvent(new Event('input', { bubbles: true }))
          await wait()
        })
      }
      const option = Array.from(
        document.querySelectorAll('.ant-select-item-option'),
      ).find((item) => item.textContent === text)
      expect(option).toBeDefined()
      await act(async () => {
        option.click()
        await wait()
      })
    }
    await selectOption('Значение колонки 1', 'Характеристика: Материал')
    const form = input.closest('form')
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      ).set.call(width, '0')
      width.dispatchEvent(new Event('input', { bubbles: true }))
      width.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    })
    expect(width.value).toBe('1')
    expect((await db.get('excel', 'config')).columns[0].width).toBe(3)
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      ).set.call(width, '7')
      width.dispatchEvent(new Event('input', { bubbles: true }))
      width.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    })
    const addButton = Array.from(document.querySelectorAll('button')).find(
      (button) => button.textContent.includes('Добавить колонку'),
    )
    await act(async () => addButton.click())
    expect(
      document.querySelector('[aria-label="Ширина колонки 4"]').value,
    ).toBe('2')
    const removeButton = document.querySelector(
      '[aria-label="Удалить колонку 4"]',
    )
    expect(removeButton).not.toBeNull()
    await act(async () => removeButton.click())
    const dataTransfer = {
      setData: jest.fn(),
      effectAllowed: '',
      dropEffect: '',
    }
    const dragEvent = (type) => {
      const event = new Event(type, { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
      return event
    }
    const source = document.querySelector(
      '[aria-label="Переместить колонку 1"]',
    )
    const target = document.querySelector('[aria-label="Имя колонки 3"]')
    await act(async () => {
      source.dispatchEvent(dragEvent('dragstart'))
      source.dispatchEvent(dragEvent('dragend'))
      target.dispatchEvent(dragEvent('drop'))
    })
    expect(document.querySelector('[aria-label="Имя колонки 1"]').value).toBe(
      'Название товара',
    )
    await act(async () => {
      source.dispatchEvent(dragEvent('dragstart'))
      target.dispatchEvent(dragEvent('dragover'))
    })
    expect(dataTransfer.effectAllowed).toBe('move')
    expect(dataTransfer.dropEffect).toBe('move')
    await act(async () => target.dispatchEvent(dragEvent('drop')))
    expect(document.querySelector('[aria-label="Имя колонки 1"]').value).toBe(
      'Код',
    )
    expect(document.querySelector('[aria-label="Имя колонки 3"]').value).toBe(
      'Название товара',
    )
    expect((await db.get('excel', 'config')).columns[0].name).toBe('Старое имя')
    await act(async () => {
      document
        .querySelector('[aria-label="Переместить колонку 2"]')
        .dispatchEvent(dragEvent('dragstart'))
      document
        .querySelector('[aria-label="Имя колонки 1"]')
        .dispatchEvent(dragEvent('dragover'))
    })
    await act(async () => {
      document
        .querySelector('[aria-label="Имя колонки 1"]')
        .dispatchEvent(dragEvent('drop'))
    })
    expect(document.querySelector('[aria-label="Имя колонки 1"]').value).toBe(
      'Путь',
    )
    const keyboardHandle = document.querySelector(
      '[aria-label="Переместить колонку 3"]',
    )
    await act(async () => {
      keyboardHandle.focus()
      keyboardHandle.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }),
      )
    })
    expect(document.activeElement).toBe(keyboardHandle)
    expect(document.querySelector('[aria-label="Имя колонки 2"]').value).toBe(
      'Название товара',
    )
    expect(formattingButtons()[2].classList.contains('ant-btn-primary')).toBe(
      true,
    )
    await act(async () => {
      Array.from(document.querySelectorAll('[role="tab"]'))
        .find((tab) => tab.textContent === 'Категории')
        .click()
      await wait()
    })
    await act(async () => {
      Array.from(document.querySelectorAll('button'))
        .find((button) => button.textContent === 'Добавить категорию')
        .click()
      await wait()
    })
    await selectOption('Категория в базе 1', 'Пистолеты / Газовые')
    const categoryName = document.querySelector(
      '[aria-label="Имя категории в Excel 1"]',
    )
    expect(categoryName.value).toBe('gas')
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      ).set.call(categoryName, 'pistols-gas')
      categoryName.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => {
      Array.from(document.querySelectorAll('[role="tab"]'))
        .find((tab) => tab.textContent === 'Таблица')
        .click()
      await wait()
    })
    await act(async () => {
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      )
      await savedPromise
      await wait()
    })
    expect(onExcelSaved).toHaveBeenCalledTimes(1)
    expect(await db.get('excel', 'config')).toEqual({
      id: 'config',
      columns: [
        { name: 'Путь', field: 'path', width: 4 },
        {
          name: 'Название товара',
          field: 'detail:Материал',
          searchValue: '',
          width: 7,
        },
        { name: 'Код', field: 'id', searchValue: '.jpg', width: 5 },
      ],
      categoryMappings: [
        { path: '/category/pistols/gas', value: 'pistols-gas' },
      ],
    })
    const saved = await db.get('excel', 'config')
    const workbook = createProductsExcelFile(
      [
        {
          id: '1',
          path: '/catalog',
          details: [{ name: 'Материал', value: 'Сталь' }],
        },
      ],
      { exchangeRate: 4, deliveryRate: 5, excelSheetName: 'goods' },
      saved.columns,
    )
    expect(
      XLSX.utils.sheet_to_json(workbook.Sheets.goods, { header: 1 }),
    ).toEqual([
      ['Путь', 'Название товара', 'Код'],
      ['/catalog', 'Сталь', '1'],
    ])
    expect(workbook.Sheets.goods['!cols']).toEqual([
      { width: 40 },
      { width: 70 },
      { width: 50 },
    ])
    await act(async () => {
      openButton.click()
      await wait()
    })
    expect(document.querySelector('[aria-label="Имя колонки 1"]').value).toBe(
      'Путь',
    )
    expect(document.querySelector('[aria-label="Имя колонки 2"]').value).toBe(
      'Название товара',
    )
    expect(formattingButtons()[2].classList.contains('ant-btn-primary')).toBe(
      true,
    )
    await act(async () => {
      Array.from(document.querySelectorAll('[role="tab"]'))
        .find((tab) => tab.textContent === 'Категории')
        .click()
      await wait()
    })
    expect(
      document.querySelector('[aria-label="Имя категории в Excel 1"]').value,
    ).toBe('pistols-gas')
    await act(async () => {
      Array.from(document.querySelectorAll('[role="tab"]'))
        .find((tab) => tab.textContent === 'Таблица')
        .click()
      await wait()
    })
    await selectOption('Значение колонки 1', 'Категория')
    expect(
      document.querySelector('[aria-label="Информация о категориях Excel"]'),
    ).not.toBeNull()
  } finally {
    await act(async () => root.unmount())
    container.remove()
    db.close()
    await deleteDB('excel-modal-test')
    delete globalThis.IS_REACT_ACT_ENVIRONMENT
    delete globalThis.MessageChannel
    delete globalThis.ResizeObserver
  }
}, 20000)
