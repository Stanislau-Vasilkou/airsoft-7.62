import { Button, Col, Descriptions, Flex, Form, Input, Row } from 'antd'
import React, { FC, useMemo, useState } from 'react'
import { Product } from '../models/types'
import { Text } from './Text'
import type { DescriptionsProps } from 'antd'

type Props = {
  product: Product
  onSubmit: (data: { details: Required<Product>['details'] }) => void
}

export const ProductCard: FC<Props> = ({ product, onSubmit }) => {
  const [editedMode, setEditedMode] = useState(false)

  const items: DescriptionsProps['items'] = useMemo(() => {
    const { id, article, path, category, price } = product

    return [
      {
        key: '1',
        label: 'ID',
        children: id,
      },
      {
        key: '2',
        label: 'Артикул',
        children: article,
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
        children: price,
      },
    ]
  }, [product])

  const detailsItems = useMemo(() => {
    const { details } = product

    return (
      details?.map(({ name, value }, i) => ({
        key: name + i,
        label: name,
        children: value,
      })) || []
    )
  }, [product])

  const handleEditClick = () => setEditedMode(true)
  const handleCancelEdit = () => setEditedMode(false)

  return (
    <Flex vertical gap={16}>
      <Descriptions column={2} bordered size="small" items={items} />
      {editedMode ? (
        <Form
          name="basic"
          layout="vertical"
          initialValues={{ details: product.details }}
          onFinish={onSubmit}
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
              <Button onClick={handleCancelEdit}>Отменить</Button>
            </Flex>
          </Flex>
        </Form>
      ) : (
        <Descriptions
          title="Детальная информация"
          column={2}
          bordered
          size="small"
          items={detailsItems}
          extra={<Button onClick={handleEditClick}>Редактировать</Button>}
        />
      )}
    </Flex>
  )
}
