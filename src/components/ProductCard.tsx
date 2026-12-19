import {
  Button,
  Col,
  Descriptions,
  Flex,
  Form,
  Input,
  Row,
  Typography,
} from 'antd'
import React, {
  forwardRef,
  SyntheticEvent,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react'
import { PARSED_SITE_URL } from '../constansts'
import { Product } from '../models/types'
import { Text } from './Text'
import type { DescriptionsProps } from 'antd'

type Props = {
  product: Product
  onSubmit: (data: {
    article: string
    price: string
    details: Required<Product>['details']
  }) => void
}

export type ProductCardRef = {
  validateArticle: () => boolean
}

const handleProductPreviewLoad = (event: SyntheticEvent<HTMLIFrameElement>) => {
  const frameDocument = event.currentTarget.contentDocument
  if (!frameDocument?.body) {
    return
  }

  const productPage = frameDocument.querySelector('article.product_page')
  frameDocument.body.replaceChildren(...(productPage ? [productPage] : []))
  frameDocument.body.style.margin = '0'
}

export const ProductCard = forwardRef<ProductCardRef, Props>(
  ({ product, onSubmit }, ref) => {
    const [showProductPreview, setShowProductPreview] = useState(false)
    const [article, setArticle] = useState(product.article || '')
    const [articleError, setArticleError] = useState(false)
    const [price, setPrice] = useState(product.price)

    useImperativeHandle(
      ref,
      () => ({
        validateArticle: () => {
          const isValid = Boolean(article.trim())
          setArticleError(!isValid)
          return isValid
        },
      }),
      [article],
    )

    useEffect(() => {
      setShowProductPreview(false)
      setArticle(product.article || '')
      setArticleError(false)
      setPrice(product.price)
    }, [product.id, product.article, product.price])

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
      ]
    }, [article, articleError, product, price])

    const handleFormFinish = (data: {
      details: Required<Product>['details']
    }) => {
      const normalizedArticle = article.trim()
      if (!normalizedArticle) {
        setArticleError(true)
        return
      }

      onSubmit({
        article: normalizedArticle,
        price: price.trim(),
        details: data.details,
      })
    }

    return (
      <Flex vertical gap={16}>
        <Typography.Link
          href={PARSED_SITE_URL + '/' + product.id}
          target={'_blank'}
        >
          Открыть на сайте
        </Typography.Link>
        <Descriptions column={2} bordered size="small" items={items} />
        <Flex gap={8}>
          <Button
            size="small"
            onClick={() => setShowProductPreview((visible) => !visible)}
          >
            {showProductPreview ? 'Скрыть' : 'Просмотреть тут'}
          </Button>
        </Flex>
        {showProductPreview && (
          <div
            style={{
              width: '100%',
              height: 400,
              overflow: 'hidden',
              border: '1px solid #d9d9d9',
              borderRadius: 4,
            }}
          >
            <iframe
              title={`Просмотр товара ${product.title}`}
              src={`/site-proxy/${product.id}`}
              sandbox="allow-same-origin"
              onLoad={handleProductPreviewLoad}
              style={{
                width: '125%',
                height: 500,
                border: 0,
              }}
            />
          </div>
        )}
        <Form
          name="basic"
          layout="vertical"
          initialValues={{ details: product.details }}
          onFinish={handleFormFinish}
          autoComplete="off"
        >
          <Form.List name="details">
            {(fields) => (
              <Row gutter={4}>
                {fields.map(({ key, name, ...rest }) => {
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
                          <Input.TextArea autoSize />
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
    )
  },
)

ProductCard.displayName = 'ProductCard'
