import {
  Button,
  Col,
  Descriptions,
  Empty,
  Flex,
  Form,
  Input,
  Row,
  Spin,
  Typography,
} from 'antd'
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react'
import { PARSED_SITE_URL } from '../constansts'
import { Product } from '../models/types'
import { isWeightDetail } from '../utils'
import { formatProductDate } from '../utils/product-lifecycle'
import { Text } from './Text'
import type { DescriptionsProps } from 'antd'
import './ProductCard.css'

type Props = {
  product: Product
  onSubmit: (data: {
    article: string
    price: string
    details: Required<Product>['details']
  }) => void
}

export type ProductCardRef = {
  validateRequiredFields: () => string[]
}

type PreviewState = {
  productId: string
  status: 'loading' | 'ready' | 'not-found' | 'error'
  html?: string
}

const prepareProductPreview = (html: string, productId: string) => {
  const frameDocument = new DOMParser().parseFromString(html, 'text/html')
  const productPage = frameDocument.body.querySelector('article.product_page')
  if (!productPage) {
    return null
  }

  const upstreamUrl = new URL(PARSED_SITE_URL)
  upstreamUrl.pathname = `/${productId}/`
  const base = frameDocument.createElement('base')
  base.href = upstreamUrl.href
  const csp = frameDocument.createElement('meta')
  csp.httpEquiv = 'Content-Security-Policy'
  csp.content =
    "default-src 'none'; img-src https: data:; style-src https: 'unsafe-inline'; font-src https: data:"
  frameDocument.head.prepend(csp, base)

  let current: Element = productPage
  while (current.parentElement) {
    const parent = current.parentElement
    Array.from(parent.children).forEach((sibling) => {
      if (sibling !== current) {
        const existingStyle = sibling.getAttribute('style')
        sibling.setAttribute(
          'style',
          `${existingStyle ? `${existingStyle};` : ''}display:none!important`,
        )
      }
    })
    if (parent === frameDocument.body) {
      break
    }
    current = parent
  }
  frameDocument.body.style.margin = '0'
  return `<!DOCTYPE html>\n${frameDocument.documentElement.outerHTML}`
}

export const ProductCard = forwardRef<ProductCardRef, Props>(
  ({ product, onSubmit }, ref) => {
    const [article, setArticle] = useState(product.article || '')
    const [articleError, setArticleError] = useState(false)
    const [price, setPrice] = useState(product.price)
    const [preview, setPreview] = useState<PreviewState>({
      productId: product.id,
      status: 'loading',
    })
    const [previewAttempt, setPreviewAttempt] = useState(0)
    const hasWeight = product.details?.some(isWeightDetail) ?? false
    const initialDetails = hasWeight
      ? product.details
      : [{ name: 'Вес', value: '' }, ...(product.details || [])]

    const validateRequiredFields = useCallback(() => {
      const missingArticle = !article.trim()
      setArticleError(missingArticle)
      return missingArticle ? ['Артикул'] : []
    }, [article])

    useImperativeHandle(ref, () => ({ validateRequiredFields }), [
      validateRequiredFields,
    ])

    useEffect(() => {
      setArticle(product.article || '')
      setArticleError(false)
      setPrice(product.price)
    }, [product.id, product.article, product.price])

    useEffect(() => {
      const productId = product.id
      if (!productId) {
        return
      }

      const controller = new AbortController()
      let active = true
      setPreview({ productId, status: 'loading' })
      const timeout = window.setTimeout(() => {
        controller.abort()
        setPreview((current) =>
          current.productId === productId && current.status === 'loading'
            ? { productId, status: 'error' }
            : current,
        )
      }, 30000)

      const loadPreview = async () => {
        try {
          const response = await fetch(`/site-proxy/${productId}/`, {
            signal: controller.signal,
          })
          if (response.status === 404) {
            if (active && !controller.signal.aborted) {
              window.clearTimeout(timeout)
              setPreview({ productId, status: 'not-found' })
            }
            return
          }
          if (!response.ok) {
            throw new Error(`Ошибка загрузки предпросмотра: ${response.status}`)
          }
          const html = await response.text()
          if (!active || controller.signal.aborted) {
            return
          }
          const preparedHtml = prepareProductPreview(html, productId)
          if (!preparedHtml) {
            window.clearTimeout(timeout)
            setPreview({ productId, status: 'not-found' })
            return
          }
          setPreview({ productId, status: 'loading', html: preparedHtml })
        } catch (error) {
          if (active && !controller.signal.aborted) {
            window.clearTimeout(timeout)
            console.error('Не удалось загрузить предпросмотр товара', error)
            setPreview({ productId, status: 'error' })
          }
        }
      }

      void loadPreview()
      return () => {
        active = false
        controller.abort()
        window.clearTimeout(timeout)
      }
    }, [product.id, previewAttempt])

    const previewStatus =
      preview.productId === product.id ? preview.status : 'loading'

    const items: DescriptionsProps['items'] = useMemo(() => {
      const { id, path, category } = product

      return [
        {
          key: '1',
          label: 'ID',
          children: id,
        },
        {
          key: '2',
          label: 'Артикул',
          children: (
            <Flex vertical gap={4}>
              <Input
                value={article}
                status={articleError ? 'error' : undefined}
                onChange={(event) => {
                  setArticle(event.target.value)
                  setArticleError(false)
                }}
              />
              {articleError && (
                <Typography.Text type="danger">Укажите артикул</Typography.Text>
              )}
            </Flex>
          ),
        },
        {
          key: '3',
          label: 'Категория',
          children: category,
        },
        {
          key: '4',
          label: 'Путь',
          children: path,
        },
        {
          key: '5',
          label: 'Цена',
          children: (
            <Input
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          ),
        },
        {
          key: '6',
          label: 'Дата последнего обновления',
          children: formatProductDate(product.updatedAt),
        },
      ]
    }, [article, articleError, product, price])

    const handleFormFinish = (data: {
      details: Required<Product>['details']
    }) => {
      const normalizedArticle = article.trim()
      if (validateRequiredFields().length) {
        return
      }

      onSubmit({
        article: normalizedArticle,
        price: price.trim(),
        details:
          !hasWeight && !data.details[0]?.value?.trim()
            ? data.details.slice(1)
            : data.details,
      })
    }

    return (
      <Row className="product-card-layout" gutter={16}>
        <Col
          xs={24}
          lg={12}
          className="product-card-details"
          style={{ minWidth: 0 }}
        >
          <Flex vertical gap={16}>
            <Typography.Link
              href={PARSED_SITE_URL + '/' + product.id}
              target={'_blank'}
            >
              Открыть на сайте
            </Typography.Link>
            <Descriptions column={1} bordered size="small" items={items} />
            <Form
              key={product.id}
              name="basic"
              layout="vertical"
              initialValues={{ details: initialDetails }}
              onFinish={handleFormFinish}
              autoComplete="off"
            >
              <Form.List name="details">
                {(fields) => (
                  <Row gutter={4}>
                    {fields.map(({ key, name, ...rest }) => {
                      const weightDetail =
                        initialDetails?.[name] &&
                        isWeightDetail(initialDetails[name])
                      return (
                        <Col span={12} key={key}>
                          <Flex vertical>
                            <Form.Item
                              {...rest}
                              name={[name, 'name']}
                              layout="horizontal"
                              style={{
                                marginBottom: 0,
                              }}
                            >
                              <Text />
                            </Form.Item>
                            <Form.Item
                              {...rest}
                              name={[name, 'value']}
                              layout="vertical"
                              style={{
                                marginBottom: 0,
                              }}
                            >
                              <Input.TextArea
                                autoSize
                                aria-label={weightDetail ? 'Вес' : undefined}
                                placeholder={
                                  weightDetail
                                    ? 'Например, 2 (кг) или 500 г'
                                    : undefined
                                }
                              />
                            </Form.Item>
                          </Flex>
                        </Col>
                      )
                    })}
                  </Row>
                )}
              </Form.List>

              <Flex justify="flex-end" style={{ marginTop: '16px' }}>
                <Flex gap={8}>
                  <Form.Item label={null}>
                    <Button type="primary" htmlType="submit">
                      Сохранить
                    </Button>
                  </Form.Item>
                </Flex>
              </Flex>
            </Form>
          </Flex>
        </Col>
        {product.id && (
          <Col
            xs={24}
            lg={12}
            className="product-card-preview"
            style={{ minWidth: 0 }}
          >
            <div
              aria-busy={previewStatus === 'loading'}
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                boxSizing: 'border-box',
                overflow: 'hidden',
                border: '1px solid #d9d9d9',
                borderRadius: 4,
              }}
            >
              {previewStatus === 'loading' && (
                <Flex
                  align="center"
                  justify="center"
                  role="status"
                  aria-label="Загрузка предпросмотра товара"
                  style={{ position: 'absolute', inset: 0 }}
                >
                  <Spin size="large" />
                </Flex>
              )}
              {preview.productId === product.id &&
                preview.html &&
                (previewStatus === 'loading' || previewStatus === 'ready') && (
                  <iframe
                    title={`Просмотр товара ${product.title}`}
                    srcDoc={preview.html}
                    sandbox="allow-same-origin"
                    onLoad={() => {
                      setPreview((current) =>
                        current.productId === product.id &&
                        current.status === 'loading'
                          ? { ...current, status: 'ready' }
                          : current,
                      )
                    }}
                    onError={() => {
                      setPreview((current) =>
                        current.productId === product.id
                          ? { productId: product.id, status: 'error' }
                          : current,
                      )
                    }}
                    style={{
                      width: '100%',
                      height: '100%',
                      border: 0,
                      display: 'block',
                      visibility:
                        previewStatus === 'ready' ? 'visible' : 'hidden',
                    }}
                  />
                )}
              {(previewStatus === 'error' || previewStatus === 'not-found') && (
                <Flex
                  vertical
                  align="center"
                  justify="center"
                  style={{ height: '100%' }}
                >
                  <Empty
                    description={
                      previewStatus === 'not-found'
                        ? 'Карточка товара на сайте не найдена'
                        : 'Не удалось загрузить предпросмотр товара'
                    }
                  />
                  <Button
                    onClick={() => setPreviewAttempt((count) => count + 1)}
                  >
                    Попробовать снова
                  </Button>
                </Flex>
              )}
            </div>
          </Col>
        )}
      </Row>
    )
  },
)

ProductCard.displayName = 'ProductCard'
