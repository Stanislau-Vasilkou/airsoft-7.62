import {
  Button,
  Flex,
  Form,
  Input,
  InputNumber,
  message,
  Modal,
  Tooltip,
  Typography,
} from 'antd'
import React, { FC, useEffect, useState } from 'react'
import { initialConfigState, requiredFieldMessage } from '../constansts'
import { UserConfig } from '../models/types'
import { ExcelConfigModal } from './ExcelConfigModal'

type Props = {
  closable?: boolean
  onCancel?: () => void
  onSubmit: (data: UserConfig) => void
  onExcelSaved?: () => void
  open: boolean
  initialState?: UserConfig
}

const { Link } = Typography

export const ConfigFormModal: FC<Props> = ({
  onSubmit,
  onExcelSaved,
  initialState,
  open,
  closable = false,
  onCancel,
}) => {
  const [form] = Form.useForm()
  const [showExcelConfig, setShowExcelConfig] = useState(false)
  const [messageApi, contextHolder] = message.useMessage()
  const excelFileId = Form.useWatch('excelFileId', form)
  const googleBackupFolderId = Form.useWatch('googleBackupFolderId', form)
  const googleFolderId = Form.useWatch('googleFolderId', form)

  useEffect(() => {
    if (open) {
      const state = initialState || initialConfigState
      form.setFieldsValue({
        ...state,
        priceDropPercent: state.priceDropPercent ?? 50,
        priceIncreaseFactor: state.priceIncreaseFactor ?? 2,
      })
    }
  }, [form, initialState, open])

  return (
    <Modal
      title="Настройки приложения"
      width={700}
      open={open}
      closable={closable}
      onCancel={() => {
        setShowExcelConfig(false)
        onCancel?.()
      }}
      footer={null}
    >
      {contextHolder}
      <Form
        name="basic"
        layout="vertical"
        initialValues={initialState || initialConfigState}
        onFinish={(data) => {
          setShowExcelConfig(false)
          onSubmit(data)
        }}
        autoComplete="off"
        form={form}
      >
        <Flex justify="space-between">
          <Form.Item<UserConfig>
            label={
              <Tooltip title="Стоимость доставки одного килограмма товара в BYN. Используется для расчёта стоимости доставки в таблице товаров.">
                Чемоданные
              </Tooltip>
            }
            name="deliveryRate"
            layout="horizontal"
            help="BYN за 1кг веса"
            rules={[{ required: true, message: requiredFieldMessage }]}
          >
            <InputNumber min={0} step={0.5} />
          </Form.Item>
          <Form.Item<UserConfig>
            label={
              <Tooltip title="Курс российского рубля к белорусскому рублю: сколько BYN стоит 100 RUB. Используется для пересчёта цен товаров.">
                Курс
              </Tooltip>
            }
            name="exchangeRate"
            layout="horizontal"
            help="BYN за 100 RUB"
            rules={[{ required: true, message: requiredFieldMessage }]}
          >
            <InputNumber min={0} step={0.1} />
          </Form.Item>
        </Flex>

        <Flex gap={20}>
          <Form.Item<UserConfig>
            name="priceDropPercent"
            label="Падение цены, %"
            tooltip="Порог предупреждения относительно исходной цены в последней резервной копии."
            rules={[
              { required: true, message: requiredFieldMessage },
              { type: 'number', min: 0.01, max: 99.99 },
            ]}
          >
            <InputNumber min={0.01} max={99.99} />
          </Form.Item>
          <Form.Item<UserConfig>
            name="priceIncreaseFactor"
            label="Рост цены, раз"
            tooltip="Во сколько раз должна вырасти исходная цена для предупреждения."
            rules={[
              { required: true, message: requiredFieldMessage },
              { type: 'number', min: 1.01 },
            ]}
          >
            <InputNumber min={1.01} step={0.1} />
          </Form.Item>
        </Flex>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.4fr) repeat(2, minmax(0, 1fr))',
            gap: 12,
          }}
        >
          <Form.Item<UserConfig>
            label={
              <Tooltip title="Максимальное количество запросов парсера, выполняемых одновременно.">
                Одновременные запросы парсера
              </Tooltip>
            }
            name="parserConcurrency"
            rules={[
              { required: true, message: requiredFieldMessage },
              { type: 'integer', min: 1, message: 'Укажите целое число от 1' },
            ]}
          >
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item<UserConfig>
            label="Мин. интервал (сек.)"
            name="requestIntervalMin"
            rules={[
              { required: true, message: requiredFieldMessage },
              { type: 'integer', min: 0, message: 'Укажите целое число от 0' },
            ]}
          >
            <InputNumber min={0} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item<UserConfig>
            label="Макс. интервал (сек.)"
            name="requestIntervalMax"
            dependencies={['requestIntervalMin']}
            rules={[
              { required: true, message: requiredFieldMessage },
              { type: 'integer', min: 0, message: 'Укажите целое число от 0' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (
                    value === undefined ||
                    value >= getFieldValue('requestIntervalMin')
                  ) {
                    return Promise.resolve()
                  }
                  return Promise.reject(
                    new Error(
                      'Максимальный интервал не может быть меньше минимального',
                    ),
                  )
                },
              }),
            ]}
          >
            <InputNumber min={0} precision={0} style={{ width: '100%' }} />
          </Form.Item>
        </div>

        <Form.Item<UserConfig>
          label={
            <Tooltip title="ID основной папки Google Drive, в которую приложение загружает Excel-файл с товарами. Скопируйте идентификатор из URL папки после /folders/.">
              Идентификатор основной папки в Google Диск
            </Tooltip>
          }
          name="googleFolderId"
          rules={[{ required: true, message: requiredFieldMessage }]}
        >
          <Input
            suffix={
              <span>
                {googleFolderId && (
                  <Link
                    href={`https://drive.google.com/drive/folders/${googleFolderId}`}
                    target="_blank"
                  >
                    Проверить
                  </Link>
                )}
              </span>
            }
          />
        </Form.Item>

        <Form.Item<UserConfig>
          label={
            <Tooltip title="ID Excel-файла в Google Drive, который приложение обновляет при выгрузке товаров. Скопируйте значение из URL файла или используйте ссылку «Проверить».">
              Идентификатор Excel-файла в Google Диск
            </Tooltip>
          }
          name="excelFileId"
          rules={[{ required: true, message: requiredFieldMessage }]}
        >
          <Input
            suffix={
              <span>
                {excelFileId && (
                  <Link
                    href={`https://drive.google.com/open?id=${excelFileId}`}
                    target="_blank"
                  >
                    Проверить
                  </Link>
                )}
              </span>
            }
          />
        </Form.Item>

        <Flex justify="flex-end" style={{ marginBottom: 12 }}>
          <Button
            color="green"
            variant="solid"
            onClick={() => setShowExcelConfig(true)}
          >
            Конфигурация Excel файла
          </Button>
        </Flex>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 12,
          }}
        >
          <Form.Item<UserConfig>
            label={
              <Tooltip title="Имя локального Excel-файла, который будет скачан при экспорте товаров. Расширение .xlsx добавляется автоматически.">
                Имя Excel файла
              </Tooltip>
            }
            name="excelFileName"
            rules={[{ required: true, message: requiredFieldMessage }]}
          >
            <Input />
          </Form.Item>

          <Form.Item<UserConfig>
            label={
              <Tooltip title="Название листа Excel-файла, в который записываются товары при формировании выгрузки.">
                Имя страницы товаров Excel файла
              </Tooltip>
            }
            name="excelSheetName"
            rules={[{ required: true, message: requiredFieldMessage }]}
          >
            <Input />
          </Form.Item>
        </div>

        <Form.Item<UserConfig>
          label={
            <Tooltip title="ID папки Google Drive для резервных копий данных приложения. В неё сохраняются резервные JSON-файлы перед или после выгрузки товаров.">
              Идентификатор резервной папки в Google Диск
            </Tooltip>
          }
          name="googleBackupFolderId"
          rules={[{ required: true, message: requiredFieldMessage }]}
        >
          <Input
            suffix={
              <span>
                {googleBackupFolderId && (
                  <Link
                    href={`https://drive.google.com/drive/folders/${googleBackupFolderId}`}
                    target="_blank"
                  >
                    Проверить
                  </Link>
                )}
              </span>
            }
          />
        </Form.Item>

        <Flex justify="flex-end">
          <Form.Item label={null}>
            <Button type="primary" htmlType="submit">
              Сохранить
            </Button>
          </Form.Item>
        </Flex>
      </Form>
      {open && showExcelConfig && (
        <ExcelConfigModal
          onCancel={() => setShowExcelConfig(false)}
          onSaved={() => {
            setShowExcelConfig(false)
            if (onExcelSaved) {
              onExcelSaved()
            } else {
              messageApi.success('Настройки Excel сохранены')
            }
          }}
        />
      )}
    </Modal>
  )
}
