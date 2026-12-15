import { Button, Col, Flex, Form, Input, Row } from 'antd'
import { FC } from 'react'

type Props = {
  onSubmit: (data: any) => void
}

export const CategoriesConfigModal: FC<Props> = ({ onSubmit }) => {
  return (
    <Flex vertical gap={16}>
      <Form
        name="basic"
        layout="vertical"
        initialValues={{ details: [] }}
        onFinish={onSubmit}
        autoComplete="off"
      >
        <Form.List name="details">
          {(fields) => (
            <Row gutter={4}>
              {fields.map(({ key, name, ...rest }) => {
                return (
                  <Col span={8} key={key}>
                    <Flex vertical>
                      <Form.Item
                        {...rest}
                        label="Код категории"
                        name={[name, 'parsed_category']}
                        layout="vertical"
                        style={{
                          marginBottom: 0,
                        }}
                      >
                        <Input />
                      </Form.Item>
                      <Form.Item
                        {...rest}
                        label="Название категории в магазине"
                        name={[name, 'name']}
                        layout="vertical"
                        style={{
                          marginBottom: 0,
                        }}
                      >
                        <Input />
                      </Form.Item>
                      <Form.Item
                        {...rest}
                        label="Код категории в магазине"
                        name={[name, 'store_category']}
                        layout="vertical"
                        style={{
                          marginBottom: 0,
                        }}
                      >
                        <Input />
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
      )
    </Flex>
  )
}
