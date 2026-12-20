/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { useProductTableColumns } from './useProductTableColumns'

jest.mock('@ant-design/icons', () => ({
  DeleteOutlined: () => null,
  EyeOutlined: () => null,
  LineChartOutlined: () => null,
  RollbackOutlined: () => null,
}))
jest.mock('antd', () => ({
  Button: ({ children, onClick, ...props }) => (
    <button
      onClick={onClick}
      aria-label={props['aria-label']}
      title={props.title}
    >
      {children}
    </button>
  ),
  Flex: ({ children }) => <div>{children}</div>,
  Image: () => null,
  Typography: { Text: ({ children }) => <span>{children}</span> },
}))
jest.mock('../providers/UserConfigProvider', () => ({
  UserConfigContext: jest.requireActual('react').createContext({
    exchangeRate: 4,
    deliveryRate: 0,
  }),
}))

test.each([false, true])(
  'history action opens the selected product (deleted: %s)',
  async (deleted) => {
    const product = { id: 'p', title: 'Товар', deleted }
    const onHistory = jest.fn()
    const onView = () => jest.fn()
    const onDelete = () => jest.fn()
    const onRepair = () => jest.fn()
    const RowActions = () => {
      const columns = useProductTableColumns({
        onHistory,
        onView,
        onDelete,
        onRepair,
      })
      return columns[0].render(product.id, product, 0)
    }
    const container = document.createElement('div')
    const root = createRoot(container)
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    await act(async () => root.render(<RowActions />))
    const button = container.querySelector('button[aria-label="История цен"]')
    expect(button).not.toBeNull()
    await act(async () => button.click())
    expect(onHistory).toHaveBeenCalledWith(product)
    await act(async () => root.unmount())
    delete globalThis.IS_REACT_ACT_ENVIRONMENT
  },
)

test.each([
  ['2025-01-02T12:00:00', '02.01.2025'],
  [undefined, '—'],
  ['invalid', 'Некорректная дата'],
])(
  'renders the last update date in the product table',
  async (value, expected) => {
    const DateCell = () => {
      const columns = useProductTableColumns({
        onHistory: jest.fn(),
        onView: () => jest.fn(),
        onDelete: () => jest.fn(),
        onRepair: () => jest.fn(),
      })
      const column = columns.find((item) => item.dataIndex === 'updatedAt')
      return <div>{column.render(value, {}, 0)}</div>
    }
    const container = document.createElement('div')
    const root = createRoot(container)
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    await act(async () => root.render(<DateCell />))
    expect(container.textContent).toBe(expected)
    await act(async () => root.unmount())
    delete globalThis.IS_REACT_ACT_ENVIRONMENT
  },
)
