/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ProductCard } from './ProductCard'

jest.mock('antd', () => {
  const React = jest.requireActual('react')
  const Container = ({ children }) => React.createElement('div', null, children)
  Container.displayName = 'Container'
  const MockButton = ({ children, onClick }) =>
    React.createElement('button', { onClick }, children)
  MockButton.displayName = 'MockButton'
  const MockFormItem = () => null
  MockFormItem.displayName = 'MockFormItem'
  const MockFormList = () => null
  MockFormList.displayName = 'MockFormList'
  const MockInput = () => null
  MockInput.displayName = 'MockInput'
  const MockTextArea = () => null
  MockTextArea.displayName = 'MockTextArea'
  const MockDescriptions = () => null
  MockDescriptions.displayName = 'MockDescriptions'
  const MockLink = ({ children, ...props }) =>
    React.createElement('a', props, children)
  MockLink.displayName = 'MockLink'
  const Form = Container
  Form.Item = MockFormItem
  Form.List = MockFormList
  const Input = MockInput
  Input.TextArea = MockTextArea

  return {
    Button: MockButton,
    Col: Container,
    Descriptions: MockDescriptions,
    Flex: Container,
    Form,
    Input,
    Row: Container,
    Typography: {
      Link: MockLink,
      Text: Container,
    },
  }
})

test('loads the product preview immediately and shows only its article', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)

  await act(async () => {
    root.render(
      <ProductCard
        product={{
          id: 'product/example',
          title: 'Example product',
          category: 'Category',
          parentCategory: 'Parent',
          path: '/category/example',
          price: '10',
          image: '',
        }}
        onSubmit={jest.fn()}
      />,
    )
  })

  const iframe = container.querySelector('iframe')
  expect(iframe).not.toBeNull()
  expect(container.textContent).not.toContain('Просмотреть тут')
  expect(iframe.getAttribute('src')).toBe('/site-proxy/product/example')
  expect(iframe.getAttribute('sandbox')).toBe('allow-same-origin')

  const frameDocument = document.implementation.createHTMLDocument()
  Object.defineProperty(iframe, 'contentDocument', {
    configurable: true,
    value: frameDocument,
  })
  frameDocument.body.innerHTML =
    '<header>Header</header><article class="product_page"><h1>Product</h1></article><footer>Footer</footer>'
  await act(async () => iframe.dispatchEvent(new Event('load')))

  expect(frameDocument.body.children).toHaveLength(1)
  expect(
    frameDocument.body.firstElementChild.matches('article.product_page'),
  ).toBe(true)
  expect(frameDocument.body.textContent).toBe('Product')

  await act(async () => {
    root.render(
      <ProductCard
        product={{
          id: 'product/another',
          title: 'Another product',
          category: 'Category',
          parentCategory: 'Parent',
          path: '/category/example',
          price: '10',
          image: '',
        }}
        onSubmit={jest.fn()}
      />,
    )
  })
  expect(container.querySelector('iframe').getAttribute('src')).toBe(
    '/site-proxy/product/another',
  )

  await act(async () => {
    root.render(<ProductCard product={{}} onSubmit={jest.fn()} />)
  })
  expect(container.querySelector('iframe')).toBeNull()

  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})
