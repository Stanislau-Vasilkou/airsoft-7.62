import { Button, Flex, Form, Input, InputNumber, Modal } from 'antd'
import { FC } from 'react'
import { initialConfigState, requiredFieldMessage } from '../constansts'
import { UserConfig } from '../models/types'

type Props = {
  closable?: boolean
  onCancel?: () => void
  onSubmit: (data: UserConfig) => void
  open: boolean
  initialState?: UserConfig
}

export const ConfigFormModal: FC<Props> = ({
  onSubmit,
  initialState,
  open,
  closable = false,
  onCancel,
}) => {
  return (
    <Modal
      title="Настройки приложения"
      width={700}
      open={open}
      closable={closable}
      onCancel={onCancel}
      footer={null}
    >
      <Form
        name="basic"
        layout="vertical"
        initialValues={initialState || initialConfigState}
        onFinish={onSubmit}
        autoComplete="off"
      >
        <Flex justify="space-between">
          <Form.Item<UserConfig>
            label="Чемоданные"
            name="deliveryRate"
            layout="horizontal"
            help="BYN за 1кг веса"
            rules={[{ required: true, message: requiredFieldMessage }]}
          >
            <InputNumber min={0} step={0.5} />
          </Form.Item>
          <Form.Item<UserConfig>
            label="Курс"
            name="exchangeRate"
            layout="horizontal"
            help="BYN за 100 RUB"
            rules={[{ required: true, message: requiredFieldMessage }]}
          >
            <InputNumber min={0} step={0.1} />
          </Form.Item>
        </Flex>

        <Form.Item<UserConfig>
          label="Идентификатор папки в Google Диск"
          name="googleFolderId"
          rules={[{ required: true, message: requiredFieldMessage }]}
        >
          <Input />
        </Form.Item>

        <Form.Item<UserConfig>
          label="Идентификатор файла в Google Drive"
          name="excelFileId"
          rules={[{ required: true, message: requiredFieldMessage }]}
        >
          <Input />
        </Form.Item>

        <Form.Item<UserConfig>
          label="Имя Excel файла"
          name="excelFileName"
          rules={[{ required: true, message: requiredFieldMessage }]}
        >
          <Input />
        </Form.Item>

        <Form.Item<UserConfig>
          label="Имя страницы товаров Excel файла"
          name="excelSheetName"
          rules={[{ required: true, message: requiredFieldMessage }]}
        >
          <Input />
        </Form.Item>

        <Form.Item<UserConfig>
          label="Client_id (Google API)"
          name="googleClientId"
          rules={[{ required: true, message: requiredFieldMessage }]}
        >
          <Input />
        </Form.Item>

        <Flex justify="flex-end">
          <Form.Item label={null}>
            <Button type="primary" htmlType="submit">
              Сохранить
            </Button>
          </Form.Item>
        </Flex>
      </Form>
    </Modal>
  )
}
