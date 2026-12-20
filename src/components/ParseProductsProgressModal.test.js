/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ParseProductsProgressModal } from './ParseProductsProgressModal'

jest.mock('antd', () => {
  const React = jest.requireActual('react')
  const Container = ({ children }) => React.createElement('div', null, children)
  return {
    Flex: Container,
    Modal: ({ open, children, footer }) =>
      open ? React.createElement('div', null, children, footer) : null,
    Button: ({ children, onClick }) =>
      React.createElement('button', { onClick }, children),
    Progress: ({ percent, format }) =>
      React.createElement('div', { 'data-percent': percent }, format()),
    Typography: { Text: Container },
  }
})

test('displays the number and percentage of committed products while saving', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)

  await act(async () => {
    root.render(
      React.createElement(ParseProductsProgressModal, {
        show: true,
        categoriesCount: 0,
        categoriesCountEx: 0,
        failedCategoriesCount: 0,
        failedCategoriesExecuted: 0,
        productDetailsCount: 0,
        productDetailsCountEx: 0,
        productDetailsFailedCount: 0,
        duplicateProductsCount: 12,
        failedRequestsCount: 0,
        failedRequestsExecuted: 0,
        isSaveDbLoading: true,
        saveCount: 205,
        saveCountExecuted: 200,
      }),
    )
  })

  expect(container.textContent).toContain('Сохранение товаров в базу данных')
  expect(container.textContent).toContain('200 из 205')
  expect(container.textContent).toContain(
    'Повторных карточек с одинаковым ID: 12',
  )
  expect(container.querySelector('[data-percent]').dataset.percent).toBe('98')
  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('shows a cancel action only for cancellable loading', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const onCancel = jest.fn()
  const container = document.createElement('div')
  const root = createRoot(container)

  await act(async () => {
    root.render(
      React.createElement(ParseProductsProgressModal, {
        show: true,
        categoriesCount: 1,
        categoriesCountEx: 0,
        failedCategoriesCount: 0,
        failedCategoriesExecuted: 0,
        productDetailsCount: 0,
        productDetailsCountEx: 0,
        productDetailsFailedCount: 0,
        duplicateProductsCount: 0,
        failedRequestsCount: 0,
        failedRequestsExecuted: 0,
        isSaveDbLoading: false,
        saveCount: 0,
        saveCountExecuted: 0,
        canCancel: true,
        onCancel,
      }),
    )
  })

  const cancelButton = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Отменить загрузку',
  )
  expect(cancelButton).toBeDefined()
  await act(async () => cancelButton.click())
  expect(onCancel).toHaveBeenCalledTimes(1)

  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('shows completed product requests and their first-attempt failures', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)

  await act(async () => {
    root.render(
      React.createElement(ParseProductsProgressModal, {
        show: true,
        categoriesCount: 0,
        categoriesCountEx: 0,
        failedCategoriesCount: 0,
        failedCategoriesExecuted: 0,
        productDetailsCount: 10,
        productDetailsCountEx: 5,
        productDetailsFailedCount: 2,
        duplicateProductsCount: 0,
        failedRequestsCount: 0,
        failedRequestsExecuted: 0,
        isSaveDbLoading: false,
        saveCount: 0,
        saveCountExecuted: 0,
      }),
    )
  })

  expect(container.textContent).toContain('5 из 10')
  expect(container.textContent).toContain('Ошибок при первой загрузке: 2')
  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})
