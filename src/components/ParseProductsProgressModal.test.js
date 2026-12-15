/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ParseProductsProgressModal } from './ParseProductsProgressModal'

jest.mock('antd', () => {
  const React = jest.requireActual('react')
  const Container = ({ children }) => React.createElement('div', null, children)
  return {
    Flex: Container,
    Modal: ({ open, children }) =>
      open ? React.createElement('div', null, children) : null,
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
