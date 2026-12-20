/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { getProductWeight } from '../utils'
import { ProductCard } from './ProductCard'

jest.mock(
  '@rc-component/picker/locale/en_US',
  () => jest.requireActual('@rc-component/picker/lib/locale/en_US'),
  { virtual: true },
)
jest.mock('antd', () => {
  const component = (name) => jest.requireActual(`antd/lib/${name}`).default
  return {
    Button: component('button'),
    Col: component('grid/col'),
    Descriptions: component('descriptions'),
    Empty: component('empty'),
    Flex: component('flex'),
    Form: component('form'),
    Input: component('input'),
    Row: component('grid/row'),
    Spin: component('spin'),
    Typography: component('typography'),
  }
})

const originalFetch = globalThis.fetch
let container
let root

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  globalThis.fetch = jest.fn(() => new Promise(() => undefined))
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
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  globalThis.fetch = originalFetch
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
  delete globalThis.MessageChannel
  delete globalThis.ResizeObserver
})

test.each([
  {
    label: 'adds a missing weight',
    details: [{ name: 'Материал', value: 'Сталь' }],
    weight: '2 кг.',
    expected: [
      { name: 'Вес', value: '2 кг.' },
      { name: 'Материал', value: 'Сталь' },
    ],
    kilograms: 2,
  },
  {
    label: 'edits an existing mass without duplication',
    details: [
      { name: 'Материал', value: 'Сталь' },
      { name: 'Масса', value: '500 г' },
    ],
    weight: '750 г',
    expected: [
      { name: 'Материал', value: 'Сталь' },
      { name: 'Масса', value: '750 г' },
    ],
    kilograms: 0.75,
  },
  {
    label: 'leaves a missing weight optional',
    details: [{ name: 'Материал', value: 'Сталь' }],
    weight: '',
    expected: [{ name: 'Материал', value: 'Сталь' }],
    kilograms: null,
  },
  {
    label: 'leaves weight optional when the product has no details',
    details: undefined,
    weight: '',
    expected: [],
    kilograms: null,
  },
  {
    label: 'treats a number without units as kilograms',
    details: [],
    weight: '1,5',
    expected: [{ name: 'Вес', value: '1,5' }],
    kilograms: 1.5,
  },
  {
    label: 'accepts kilograms without a trailing period',
    details: [{ name: 'Вес', value: '1 кг.' }],
    weight: '2 кг',
    expected: [{ name: 'Вес', value: '2 кг' }],
    kilograms: 2,
  },
  {
    label: 'allows zero weight',
    details: [],
    weight: '0',
    expected: [{ name: 'Вес', value: '0' }],
    kilograms: 0,
  },
])('$label', async ({ details, weight, expected, kilograms }) => {
  const onSubmit = jest.fn()
  const ref = React.createRef()
  await act(async () => {
    root.render(
      <ProductCard
        ref={ref}
        product={{
          id: '123',
          title: 'Товар',
          article: 'A123',
          price: '10',
          category: 'Категория',
          parentCategory: 'Категория',
          path: '/category',
          image: '',
          details,
        }}
        onSubmit={onSubmit}
      />,
    )
  })

  const input = container.querySelector('textarea[aria-label="Вес"]')
  expect(input).not.toBeNull()
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      'value',
    ).set.call(input, weight)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  let missing
  await act(async () => {
    missing = ref.current.validateRequiredFields()
  })
  expect(missing).toEqual([])
  await act(async () => {
    container
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
  expect(onSubmit).toHaveBeenCalledTimes(1)
  expect(onSubmit.mock.calls[0][0].details).toEqual(expected)
  expect(getProductWeight(onSubmit.mock.calls[0][0].details)).toBe(kilograms)
})
