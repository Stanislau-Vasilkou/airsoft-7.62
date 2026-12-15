import { HolderOutlined } from '@ant-design/icons'
import {
  Alert,
  Button,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Spin,
  Typography,
  message,
} from 'antd'
import React, { FC, useContext, useEffect, useRef, useState } from 'react'
import { ExcelColumn } from '../models/types'
import { IndexedDbContext } from '../providers/IndexedDbProvider'
import {
  EXCEL_STORE_NAME,
  PRODUCTS_STORE_NAME,
} from '../services/indexedDb-service'
import {
  EXCEL_FIELDS,
  DEFAULT_EXCEL_WIDTH,
  getExcelColumns,
  isValidExcelColumns,
} from '../utils/excel-config'

type Props = {
  onCancel: () => void
  onSaved: () => void
}

export const ExcelConfigModal: FC<Props> = ({ onCancel, onSaved }) => {
  const db = useContext(IndexedDbContext)
  const [form] = Form.useForm<{ columns: ExcelColumn[] }>()
  const [messageApi, contextHolder] = message.useMessage()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [detailNames, setDetailNames] = useState<string[]>([])
  const draggedKey = useRef<number | null>(null)
  const [dropTarget, setDropTarget] = useState<number | null>(null)
  const [moveAnnouncement, setMoveAnnouncement] = useState('')
  const columns = Form.useWatch('columns', form) || []

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const [savedColumns, products] = await Promise.all([
          getExcelColumns(db),
          db.getAll(PRODUCTS_STORE_NAME),
        ])
        if (!active) {
          return
        }
        const names = new Set<string>()
        products.forEach(({ details }) =>
          details?.forEach(({ name }) => {
            if (name?.trim()) {
              names.add(name)
            }
          }),
        )
        setDetailNames(Array.from(names).sort((a, b) => a.localeCompare(b)))
        form.setFieldsValue({ columns: savedColumns })
      } catch (error) {
        console.error(error)
        if (active) {
          setLoadError(true)
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [db, form])

  const detailOptions = new Set(detailNames)
  columns.forEach(({ field }) => {
    if (field?.startsWith('detail:')) {
      detailOptions.add(field.slice(7))
    }
  })
  const options = [
    ...EXCEL_FIELDS,
    ...Array.from(detailOptions).map((name) => ({
      value: `detail:${name}`,
      label: `Характеристика: ${name}`,
    })),
  ]

  const handleSave = async ({
    columns: values,
  }: {
    columns: ExcelColumn[]
  }) => {
    if (!isValidExcelColumns(values)) {
      messageApi.error('Проверьте настройки колонок Excel')
      return
    }
    setSaving(true)
    try {
      await db.put(EXCEL_STORE_NAME, { id: 'config', columns: values })
      onSaved()
    } catch (error) {
      console.error(error)
      messageApi.error('Не удалось сохранить настройки Excel')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Конфигурация Excel файла"
      open
      width={900}
      onCancel={onCancel}
      closable={!saving}
      maskClosable={!saving}
      keyboard={!saving}
      footer={null}
    >
      {contextHolder}
      {loadError ? (
        <Alert type="error" message="Не удалось загрузить настройки Excel" />
      ) : (
        <Spin spinning={loading}>
          <Typography.Paragraph>
            Ширина задаётся в единицах от 1 до 10, одна единица — примерно 10
            символов. Перетаскивайте колонки за значок или перемещайте их
            стрелками вверх и вниз с клавиатуры.
          </Typography.Paragraph>
          <span
            role="status"
            style={{
              position: 'absolute',
              width: 1,
              height: 1,
              overflow: 'hidden',
              clipPath: 'inset(50%)',
            }}
          >
            {moveAnnouncement}
          </span>
          <Form
            form={form}
            onFinish={handleSave}
            layout="vertical"
            disabled={saving}
          >
            <Row gutter={8}>
              <Col span={8}>Имя колонки</Col>
              <Col span={10}>Значение из БД</Col>
              <Col span={6}>Ширина</Col>
            </Row>
            <Form.List name="columns">
              {(fields, { add, remove, move }) => (
                <>
                  {fields.map(({ key, name, ...rest }) => {
                    const draggedIndex = fields.findIndex(
                      (field) => field.key === draggedKey.current,
                    )
                    const markDrop = dropTarget === key && draggedIndex !== name
                    const moveColumn = (from: number, to: number) => {
                      if (
                        from >= 0 &&
                        to >= 0 &&
                        to < fields.length &&
                        from !== to
                      ) {
                        move(from, to)
                        setMoveAnnouncement(
                          `Колонка перемещена на позицию ${to + 1}`,
                        )
                      }
                    }
                    return (
                      <Row
                        gutter={8}
                        key={key}
                        wrap={false}
                        style={{
                          boxShadow: markDrop
                            ? `inset 0 ${draggedIndex < name ? '-2px' : '2px'} #1677ff`
                            : undefined,
                        }}
                        onDragOver={(event) => {
                          if (draggedKey.current !== null) {
                            event.preventDefault()
                            event.dataTransfer.dropEffect = 'move'
                            setDropTarget(key)
                          }
                        }}
                        onDrop={(event) => {
                          if (draggedKey.current !== null) {
                            event.preventDefault()
                            moveColumn(
                              fields.findIndex(
                                (field) => field.key === draggedKey.current,
                              ),
                              name,
                            )
                            draggedKey.current = null
                            setDropTarget(null)
                          }
                        }}
                      >
                        <Col span={8} style={{ display: 'flex', gap: 4 }}>
                          <Button
                            aria-label={`Переместить колонку ${name + 1}`}
                            title="Перетащите колонку или используйте стрелки вверх и вниз"
                            icon={<HolderOutlined />}
                            draggable={!saving && fields.length > 1}
                            disabled={saving || fields.length <= 1}
                            style={{ cursor: 'grab' }}
                            onDragStart={(event) => {
                              draggedKey.current = key
                              event.dataTransfer.effectAllowed = 'move'
                              event.dataTransfer.setData(
                                'text/plain',
                                String(key),
                              )
                            }}
                            onDragEnd={() => {
                              draggedKey.current = null
                              setDropTarget(null)
                            }}
                            onKeyDown={(event) => {
                              if (
                                event.key === 'ArrowUp' ||
                                event.key === 'ArrowDown'
                              ) {
                                event.preventDefault()
                                moveColumn(
                                  name,
                                  name + (event.key === 'ArrowUp' ? -1 : 1),
                                )
                              }
                            }}
                          />
                          <Form.Item
                            {...rest}
                            name={[name, 'name']}
                            style={{ flex: 1 }}
                            rules={[
                              {
                                required: true,
                                whitespace: true,
                                message: 'Укажите имя',
                              },
                            ]}
                          >
                            <Input aria-label={`Имя колонки ${name + 1}`} />
                          </Form.Item>
                        </Col>
                        <Col span={10}>
                          <Form.Item
                            {...rest}
                            name={[name, 'field']}
                            rules={[{ required: true }]}
                          >
                            <Select
                              aria-label={`Значение колонки ${name + 1}`}
                              options={options}
                              showSearch
                              optionFilterProp="label"
                            />
                          </Form.Item>
                        </Col>
                        <Col span={6} style={{ display: 'flex', gap: 4 }}>
                          <Form.Item
                            {...rest}
                            name={[name, 'width']}
                            rules={[
                              {
                                required: true,
                                type: 'integer',
                                min: 1,
                                message: 'Укажите целое число от 1',
                              },
                            ]}
                            style={{ flex: 1 }}
                          >
                            <InputNumber
                              aria-label={`Ширина колонки ${name + 1}`}
                              min={1}
                              precision={0}
                              style={{ width: '100%' }}
                            />
                          </Form.Item>
                          <Button
                            aria-label={`Удалить колонку ${name + 1}`}
                            disabled={fields.length <= 1}
                            onClick={() => remove(name)}
                          >
                            ×
                          </Button>
                        </Col>
                      </Row>
                    )
                  })}
                  <Button
                    onClick={() =>
                      add({
                        name: '',
                        field: 'title',
                        width: DEFAULT_EXCEL_WIDTH,
                      })
                    }
                  >
                    Добавить колонку
                  </Button>
                </>
              )}
            </Form.List>
            <div style={{ textAlign: 'right', marginTop: 16 }}>
              <Button
                type="primary"
                htmlType="submit"
                loading={saving}
                disabled={loading}
              >
                Сохранить
              </Button>
            </div>
          </Form>
        </Spin>
      )}
    </Modal>
  )
}
