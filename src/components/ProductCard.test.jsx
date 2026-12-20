/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ProductCard } from './ProductCard'

const previewHtml =
  '<html><head><link rel="stylesheet" href="/assets/site.css"><base href="https://example.com/"></head><body><header>Header</header><main class="wrapper"><nav>Navigation</nav><div class="content"><aside>Sidebar</aside><article class="product_page"><h1>Product</h1><img src="/images/product.jpg"></article></div></main><footer>Footer</footer></body></html>'
const response = (html = previewHtml, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => html,
})
const product = {
  id: 'product/example',
  title: 'Example product',
  category: 'Category',
  parentCategory: 'Parent',
  path: '/category/example',
  price: '10',
  image: '',
}
const originalFetch = globalThis.fetch

beforeEach(() => {
  globalThis.fetch = jest.fn().mockResolvedValue(response())
})

afterEach(() => {
  globalThis.fetch = originalFetch
})

jest.mock('antd', () => {
  const React = jest.requireActual('react')
  const Container = ({ children }) => React.createElement('div', null, children)
  Container.displayName = 'Container'
  const MockButton = ({ children, onClick }) =>
    React.createElement('button', { onClick }, children)
  MockButton.displayName = 'MockButton'
  const MockCol = ({ children, xs, lg, className }) =>
    React.createElement(
      'div',
      { 'data-col': true, 'data-xs': xs, 'data-lg': lg, className },
      children,
    )
  MockCol.displayName = 'MockCol'
  const MockForm = ({ children }) => React.createElement('form', null, children)
  MockForm.displayName = 'MockForm'
  const MockFormItem = () => null
  MockFormItem.displayName = 'MockFormItem'
  const MockFormList = () => null
  MockFormList.displayName = 'MockFormList'
  const MockInput = ({ value, onChange }) =>
    React.createElement('input', { value: value ?? '', onChange })
  MockInput.displayName = 'MockInput'
  const MockTextArea = () => null
  MockTextArea.displayName = 'MockTextArea'
  const MockDescriptions = ({ items }) =>
    React.createElement(
      'div',
      null,
      items.map(({ key, label, children }) =>
        React.createElement('div', { key }, label, children),
      ),
    )
  MockDescriptions.displayName = 'MockDescriptions'
  const MockEmpty = ({ description }) =>
    React.createElement('div', null, description)
  MockEmpty.displayName = 'MockEmpty'
  const MockSpin = () => React.createElement('div', { 'data-spin': true })
  MockSpin.displayName = 'MockSpin'
  const MockLink = ({ children, ...props }) =>
    React.createElement('a', props, children)
  MockLink.displayName = 'MockLink'
  const Form = MockForm
  Form.Item = MockFormItem
  Form.List = MockFormList
  const Input = MockInput
  Input.TextArea = MockTextArea

  return {
    Button: MockButton,
    Col: MockCol,
    Descriptions: MockDescriptions,
    Empty: MockEmpty,
    Flex: Container,
    Form,
    Input,
    Row: Container,
    Spin: MockSpin,
    Typography: {
      Link: MockLink,
      Text: Container,
    },
  }
})

test('shows the last update date or a placeholder in product details', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)

  await act(async () => {
    root.render(
      <ProductCard
        product={{ ...product, updatedAt: '2025-01-02T12:00:00' }}
        onSubmit={jest.fn()}
      />,
    )
  })
  expect(container.textContent).toContain(
    'Дата последнего обновления02.01.2025',
  )

  await act(async () => {
    root.render(<ProductCard product={product} onSubmit={jest.fn()} />)
  })
  expect(container.textContent).toContain('Дата последнего обновления—')
  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('loads the preview with a spinner until the framed content is ready', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)

  await act(async () => {
    root.render(<ProductCard product={product} onSubmit={jest.fn()} />)
  })

  const iframe = container.querySelector('iframe')
  expect(iframe).not.toBeNull()
  expect(container.textContent).not.toContain('Просмотреть тут')
  const detailsColumn = container.querySelector('form').closest('[data-col]')
  const previewColumn = iframe.closest('[data-col]')
  expect(detailsColumn.parentElement).toBe(previewColumn.parentElement)
  expect(detailsColumn.nextElementSibling).toBe(previewColumn)
  expect(previewColumn.dataset.xs).toBe('24')
  expect(previewColumn.dataset.lg).toBe('12')
  expect(detailsColumn.className).toBe('product-card-details')
  expect(previewColumn.className).toBe('product-card-preview')
  expect(iframe.parentElement.style.height).toBe('100%')
  expect(iframe.style.height).toBe('100%')
  expect(iframe.style.display).toBe('block')
  expect(iframe.style.visibility).toBe('hidden')
  expect(container.querySelector('[data-spin]')).not.toBeNull()
  expect(globalThis.fetch).toHaveBeenCalledWith(
    '/site-proxy/product/example/',
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  )
  expect(iframe.getAttribute('sandbox')).toBe('allow-same-origin')

  const frameDocument = new DOMParser().parseFromString(
    iframe.getAttribute('srcdoc'),
    'text/html',
  )
  const article = frameDocument.querySelector('article.product_page')
  expect(article.closest('main.wrapper > div.content')).not.toBeNull()
  expect(article.querySelector('h1').textContent).toBe('Product')
  expect(frameDocument.querySelector('main').style.display).toBe('')
  for (const selector of ['header', 'nav', 'aside', 'footer']) {
    const style = frameDocument.querySelector(selector).style
    expect(style.display).toBe('none')
    expect(style.getPropertyPriority('display')).toBe('important')
  }
  expect(frameDocument.querySelector('link').href).toBe(
    'https://7-62.ru/assets/site.css',
  )
  expect(article.querySelector('img').src).toBe(
    'https://7-62.ru/images/product.jpg',
  )
  expect(frameDocument.querySelector('base').href).toBe(
    'https://7-62.ru/product/example/',
  )
  expect(
    frameDocument.querySelector('meta[http-equiv="Content-Security-Policy"]')
      .content,
  ).toContain("default-src 'none'")

  await act(async () => iframe.dispatchEvent(new Event('load')))
  expect(container.querySelector('[data-spin]')).toBeNull()
  expect(iframe.style.visibility).toBe('visible')

  await act(async () => {
    root.render(
      <ProductCard
        product={{
          ...product,
          id: 'product/another',
          title: 'Another product',
        }}
        onSubmit={jest.fn()}
      />,
    )
  })
  expect(globalThis.fetch).toHaveBeenCalledWith(
    '/site-proxy/product/another/',
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  )

  await act(async () => {
    root.render(<ProductCard product={{}} onSubmit={jest.fn()} />)
  })
  expect(container.querySelector('iframe')).toBeNull()

  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('shows specific placeholders for request failures and missing products, with retry', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)
  const error = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  globalThis.fetch
    .mockResolvedValueOnce(response('', 500))
    .mockResolvedValueOnce(response('', 404))
    .mockResolvedValueOnce(response('<html><body>Not a product</body></html>'))
    .mockResolvedValueOnce(response())

  await act(async () => {
    root.render(<ProductCard product={product} onSubmit={jest.fn()} />)
  })
  expect(container.textContent).toContain(
    'Не удалось загрузить предпросмотр товара',
  )
  expect(container.querySelector('iframe')).toBeNull()
  expect(error).toHaveBeenCalled()

  const retry = async () => {
    const button = Array.from(container.querySelectorAll('button')).find(
      (item) => item.textContent === 'Попробовать снова',
    )
    expect(button).toBeDefined()
    await act(async () => button.click())
  }
  await retry()
  expect(container.textContent).toContain('Карточка товара на сайте не найдена')
  await retry()
  expect(container.textContent).toContain('Карточка товара на сайте не найдена')
  await retry()
  expect(container.querySelector('[data-spin]')).not.toBeNull()
  await act(async () =>
    container.querySelector('iframe').dispatchEvent(new Event('load')),
  )
  expect(container.querySelector('[data-spin]')).toBeNull()

  await act(async () => root.unmount())
  error.mockRestore()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('aborts a timed-out preview and ignores late responses', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  jest.useFakeTimers()
  const container = document.createElement('div')
  const root = createRoot(container)
  let resolveResponse
  globalThis.fetch.mockReturnValueOnce(
    new Promise((resolve) => {
      resolveResponse = resolve
    }),
  )
  await act(async () => {
    root.render(<ProductCard product={product} onSubmit={jest.fn()} />)
  })
  const signal = globalThis.fetch.mock.calls[0][1].signal
  expect(container.querySelector('[data-spin]')).not.toBeNull()
  expect(container.querySelector('iframe')).toBeNull()

  await act(async () => jest.advanceTimersByTime(30000))
  expect(signal.aborted).toBe(true)
  expect(container.querySelector('[data-spin]')).toBeNull()
  expect(container.textContent).toContain(
    'Не удалось загрузить предпросмотр товара',
  )
  await act(async () => resolveResponse(response()))
  expect(container.querySelector('iframe')).toBeNull()

  await act(async () => root.unmount())
  jest.useRealTimers()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('shows an error when the preview frame does not finish loading', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  jest.useFakeTimers()
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(async () => {
    root.render(<ProductCard product={product} onSubmit={jest.fn()} />)
  })
  expect(container.querySelector('[data-spin]')).not.toBeNull()
  await act(async () => jest.advanceTimersByTime(30000))
  expect(container.querySelector('[data-spin]')).toBeNull()
  expect(container.querySelector('iframe')).toBeNull()
  expect(container.textContent).toContain(
    'Не удалось загрузить предпросмотр товара',
  )
  await act(async () => root.unmount())
  jest.useRealTimers()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('cancels the previous request when the product changes', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)
  let resolveFirst
  globalThis.fetch.mockReturnValueOnce(
    new Promise((resolve) => {
      resolveFirst = resolve
    }),
  )
  await act(async () => {
    root.render(<ProductCard product={product} onSubmit={jest.fn()} />)
  })
  const firstSignal = globalThis.fetch.mock.calls[0][1].signal
  await act(async () => {
    root.render(
      <ProductCard
        product={{ ...product, id: 'product/another' }}
        onSubmit={jest.fn()}
      />,
    )
  })
  expect(firstSignal.aborted).toBe(true)
  await act(async () => resolveFirst(response()))
  const frameDocument = new DOMParser().parseFromString(
    container.querySelector('iframe').getAttribute('srcdoc'),
    'text/html',
  )
  expect(frameDocument.querySelector('base').href).toBe(
    'https://7-62.ru/product/another/',
  )
  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('validates the current article while leaving price optional', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)
  const ref = React.createRef()

  await act(async () => {
    root.render(
      <ProductCard
        ref={ref}
        product={{
          id: 'product/example',
          title: 'Example',
          category: 'Category',
          parentCategory: 'Parent',
          path: '/category',
          article: ' ',
          price: '',
          image: '',
        }}
        onSubmit={jest.fn()}
      />,
    )
  })

  let missing
  await act(async () => {
    missing = ref.current.validateRequiredFields()
  })
  expect(missing).toEqual(['Артикул'])
  expect(container.textContent).toContain('Укажите артикул')

  const input = container.querySelector('input')
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    ).set.call(input, 'A123')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => {
    missing = ref.current.validateRequiredFields()
  })
  expect(missing).toEqual([])
  expect(container.textContent).not.toContain('Укажите артикул')

  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})
