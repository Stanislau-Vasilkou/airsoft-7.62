/* eslint-env jest */
import dayjs from 'dayjs'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { loadPriceHistory } from '../services/price-history-service'
import { invalidatePriceHistory } from '../services/price-history-cache'
import { PriceHistoryModal } from './PriceHistoryModal'

jest.mock('@ant-design/plots', () => ({
  Line: ({ data }) => <div data-chart={JSON.stringify(data)} />,
}))
jest.mock('antd', () => {
  const React = jest.requireActual('react')
  const dayjs = jest.requireActual('dayjs')
  const Container = ({ children }) => <div>{children}</div>
  return {
    Alert: ({ message, description, action }) => (
      <div role="alert">
        {message}
        {description}
        {action}
      </div>
    ),
    Button: ({ children, onClick }) => (
      <button onClick={onClick}>{children}</button>
    ),
    DatePicker: {
      RangePicker: ({ onChange }) => (
        <button
          onClick={() => onChange([dayjs('2025-01-02'), dayjs('2025-01-02')])}
        >
          Выбрать период
        </button>
      ),
    },
    Empty: ({ description }) => <div>{description}</div>,
    Flex: Container,
    Modal: Container,
    Segmented: ({ options, onChange }) =>
      options.map((option) => (
        <button key={option} onClick={() => onChange(option)}>
          {option}
        </button>
      )),
    Spin: ({ tip }) => <div>{tip}</div>,
    Typography: { Text: Container },
  }
})
jest.mock('../providers/UserConfigProvider', () => ({
  UserConfigContext: jest.requireActual('react').createContext({
    googleBackupFolderId: 'old-folder',
    exchangeRate: 4,
  }),
}))
jest.mock('../services/localStorage-service', () => ({
  userConfigService: {
    obtain: () => ({ googleBackupFolderId: 'current-folder' }),
  },
}))
jest.mock('../services/price-history-service', () => ({
  loadPriceHistory: jest.fn(),
}))
jest.mock('../services/price-history-cache', () => ({
  invalidatePriceHistory: jest.fn().mockResolvedValue(undefined),
}))

let container
let root

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

const product = { id: 'p', title: 'Товар' }
const date = (value) => dayjs(value).toISOString()
const click = async (label) => {
  const button = Array.from(container.querySelectorAll('button')).find(
    (item) => item.textContent === label,
  )
  expect(button).toBeDefined()
  await act(async () => button.click())
}
const chartPrices = () =>
  JSON.parse(container.querySelector('[data-chart]').dataset.chart).map(
    ({ price }) => price,
  )

test('switches currencies using snapshot and legacy rates and filters whole days', async () => {
  loadPriceHistory.mockResolvedValue({
    points: [
      {
        fileId: '1',
        date: date('2025-01-01T23:59:59'),
        rubPrice: 1500,
        exchangeRate: null,
      },
      {
        fileId: '2',
        date: date('2025-01-02T00:00:00'),
        rubPrice: 2000,
        exchangeRate: 4.5,
      },
      {
        fileId: '3',
        date: date('2025-01-02T23:59:59'),
        rubPrice: 1000,
        exchangeRate: 0,
      },
      {
        fileId: '4',
        date: date('2025-01-03T00:00:00'),
        rubPrice: 3000,
        exchangeRate: 5,
      },
    ],
    issues: [],
    fileCount: 4,
  })
  await act(async () =>
    root.render(<PriceHistoryModal product={product} onClose={jest.fn()} />),
  )
  expect(loadPriceHistory.mock.calls[0].slice(0, 2)).toEqual([
    'current-folder',
    'p',
  ])
  expect(chartPrices()).toEqual([1500, 2000, 1000, 3000])
  await click('BYN')
  expect(chartPrices()).toEqual([60, 90, 0, 150])
  expect(container.textContent).toContain(
    'Для старых резервных копий используется текущий курс',
  )
  await click('Выбрать период')
  expect(chartPrices()).toEqual([90, 0])
  expect(container.textContent).not.toContain(
    'Для старых резервных копий используется текущий курс',
  )
})

test('shows partial failures and retries, and cancels pending requests on unmount', async () => {
  loadPriceHistory.mockResolvedValueOnce({
    points: [
      { fileId: '1', date: date('2025-01-01'), rubPrice: 100, exchangeRate: 5 },
    ],
    issues: [{ fileName: 'bad.json', reason: 'Некорректная цена товара' }],
    fileCount: 2,
  })
  let resolvePending
  loadPriceHistory.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolvePending = resolve
      }),
  )
  await act(async () =>
    root.render(<PriceHistoryModal product={product} onClose={jest.fn()} />),
  )
  expect(container.querySelector('[role="alert"]').textContent).toContain(
    'bad.json: Некорректная цена товара',
  )
  expect(chartPrices()).toEqual([100])
  await click('Повторить загрузку')
  expect(invalidatePriceHistory).toHaveBeenCalledWith('current-folder')
  const signal = loadPriceHistory.mock.calls[1][2]
  expect(signal.aborted).toBe(false)
  await act(async () => root.unmount())
  expect(signal.aborted).toBe(true)
  resolvePending({ points: [], issues: [], fileCount: 0 })
  root = createRoot(container)
})

test('refreshes cached backups on demand', async () => {
  loadPriceHistory.mockResolvedValue({
    points: [],
    issues: [],
    fileCount: 0,
  })
  await act(async () =>
    root.render(<PriceHistoryModal product={product} onClose={jest.fn()} />),
  )
  await click('Обновить данные')
  expect(invalidatePriceHistory).toHaveBeenCalledWith('current-folder')
  expect(loadPriceHistory).toHaveBeenCalledTimes(2)
})

test('applies the selected period to the pending history without reloading', async () => {
  let resolveFirst
  loadPriceHistory.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveFirst = resolve
      }),
  )
  await act(async () =>
    root.render(<PriceHistoryModal product={product} onClose={jest.fn()} />),
  )
  const firstSignal = loadPriceHistory.mock.calls[0][2]
  await click('Выбрать период')
  expect(firstSignal.aborted).toBe(false)
  expect(loadPriceHistory).toHaveBeenCalledTimes(1)

  await act(async () => {
    resolveFirst({
      points: [
        {
          fileId: 'within',
          date: date('2025-01-02T12:00:00'),
          rubPrice: 999,
          exchangeRate: 4,
        },
        {
          fileId: 'outside',
          date: date('2025-01-03T12:00:00'),
          rubPrice: 200,
          exchangeRate: 4,
        },
      ],
      issues: [],
      fileCount: 2,
    })
  })
  expect(chartPrices()).toEqual([999])
})

test('shows current deletion date before a new backup in both currencies', async () => {
  const deletedAt = date('2025-01-02T10:00:00')
  loadPriceHistory.mockResolvedValue({
    points: [
      {
        fileId: 'old',
        date: date('2025-01-01T10:00:00'),
        rubPrice: 100,
        exchangeRate: 4,
      },
    ],
    issues: [],
    fileCount: 1,
  })
  await act(async () =>
    root.render(
      <PriceHistoryModal
        product={{ ...product, deleted: true, deletedAt }}
        onClose={jest.fn()}
      />,
    ),
  )
  expect(chartPrices()).toEqual([100, 0])
  const data = JSON.parse(container.querySelector('[data-chart]').dataset.chart)
  expect(data[1].time).toBe(Date.parse(deletedAt))
  expect(data[1].dateLabel).toContain('удаление')
  await click('BYN')
  expect(chartPrices()).toEqual([4, 0])
  await click('Выбрать период')
  expect(chartPrices()).toEqual([0])
})

test('does not duplicate a current deletion already present in a backup', async () => {
  const deletedAt = date('2025-01-02T10:00:00')
  loadPriceHistory.mockResolvedValue({
    points: [
      {
        fileId: 'old:deletion',
        date: deletedAt,
        rubPrice: 0,
        exchangeRate: null,
        event: 'deletion',
      },
    ],
    issues: [],
    fileCount: 1,
  })
  await act(async () =>
    root.render(
      <PriceHistoryModal
        product={{ ...product, deleted: true, deletedAt }}
        onClose={jest.fn()}
      />,
    ),
  )
  expect(chartPrices()).toEqual([0])
})

test('retains a deletion point after restoration without a new backup', async () => {
  const deletedAt = date('2025-01-02T10:00:00')
  loadPriceHistory.mockResolvedValue({
    points: [
      {
        fileId: 'old',
        date: date('2025-01-01T10:00:00'),
        rubPrice: 100,
        exchangeRate: 4,
      },
    ],
    issues: [],
    fileCount: 1,
  })
  await act(async () =>
    root.render(
      <PriceHistoryModal
        product={{ ...product, deleted: false, deletionHistory: [deletedAt] }}
        onClose={jest.fn()}
      />,
    ),
  )
  expect(chartPrices()).toEqual([100, 0])
})

test('shows a current deletion point even when backups cannot be loaded', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  loadPriceHistory.mockRejectedValue(new Error('Ошибка Google Drive'))
  await act(async () =>
    root.render(
      <PriceHistoryModal
        product={{
          ...product,
          deleted: true,
          deletedAt: date('2025-01-02T10:00:00'),
        }}
        onClose={jest.fn()}
      />,
    ),
  )
  expect(container.querySelector('[role="alert"]').textContent).toContain(
    'Ошибка Google Drive',
  )
  expect(chartPrices()).toEqual([0])
  log.mockRestore()
})
