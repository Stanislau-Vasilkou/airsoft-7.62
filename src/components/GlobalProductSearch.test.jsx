/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { GlobalProductSearch } from './GlobalProductSearch'

const mockNavigate = jest.fn()

jest.mock(
  'react-router-dom',
  () => ({
    useNavigate: () => mockNavigate,
    useSearchParams: () => [
      new URLSearchParams('search=ABC&searchByArticle=true'),
    ],
  }),
  { virtual: true },
)
jest.mock('@ant-design/icons', () => ({ SearchOutlined: () => null }))
jest.mock('antd', () => {
  const React = jest.requireActual('react')
  return {
    Flex: ({ children }) => React.createElement('div', null, children),
    Input: ({ value, onChange, onKeyDown }) =>
      React.createElement('input', { value, onChange, onKeyDown }),
    Button: ({ children, onClick }) =>
      React.createElement('button', { onClick }, children),
  }
})

test('searches without an article-only checkbox or URL parameter', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  jest.useFakeTimers()
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(async () => root.render(<GlobalProductSearch />))

  expect(container.querySelector('input[type="checkbox"]')).toBeNull()
  await act(async () => {
    container.querySelector('button').click()
    jest.advanceTimersByTime(300)
  })
  expect(mockNavigate).toHaveBeenCalledWith('/?search=ABC')

  await act(async () => root.unmount())
  jest.useRealTimers()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})
