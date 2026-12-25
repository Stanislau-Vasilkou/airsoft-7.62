import {
  FormatPainterOutlined,
  HolderOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons'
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
  Switch,
  Tabs,
  Tooltip,
  Typography,
  message,
} from 'antd'
import React, { FC, useContext, useEffect, useRef, useState } from 'react'
import { ExcelCategoryMapping, ExcelColumn } from '../models/types'
import { IndexedDbContext } from '../providers/IndexedDbProvider'
import {
  CATEGORIES_STORE_NAME,
  EXCEL_STORE_NAME,
  PRODUCTS_STORE_NAME,
} from '../services/indexedDb-service'
import {
  EXCEL_FIELDS,
  DEFAULT_EXCEL_WIDTH,
  EXCEL_FIELD_EXAMPLES,
  getExcelCategoryOptions,
  getExcelConfig,
  isValidExcelCategoryMappings,
  isValidExcelColumns,
} from '../utils/excel-config'

type Props = {
  onCancel: () => void
  onSaved: () => void
}

export const ExcelConfigModal: FC<Props> = ({ onCancel, onSaved }) => {
  const db = useContext(IndexedDbContext)
  const [form] = Form.useForm<{
    columns: ExcelColumn[]
    categoryMappings: ExcelCategoryMapping[]
  }>()
  const [messageApi, contextHolder] = message.useMessage()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [fieldExamples, setFieldExamples] = useState(EXCEL_FIELD_EXAMPLES)
  const [detailExamples, setDetailExamples] = useState<Record<string, string>>(
    {},
  )
  const [categoryOptions, setCategoryOptions] = useState<
    ReturnType<typeof getExcelCategoryOptions>
  >([])
  const draggedKey = useRef<number | null>(null)
  const [dropTarget, setDropTarget] = useState<number | null>(null)
  const [moveAnnouncement, setMoveAnnouncement] = useState('')
  const [formattingColumnIndex, setFormattingColumnIndex] = useState<
    number | null
  >(null)
  const columns = Form.useWatch('columns', { form, preserve: true }) || []
  const categoryMappings =
    Form.useWatch('categoryMappings', { form, preserve: true }) || []

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const [savedConfig, products, categories] = await Promise.all([
          getExcelConfig(db),
          db.getAll(PRODUCTS_STORE_NAME),
          db.getAll(CATEGORIES_STORE_NAME),
        ])
        if (!active) {
          return
        }
        const fieldExampleValues = { ...EXCEL_FIELD_EXAMPLES }
        const sampleProductFields = [
          'id',
          'article',
          'title',
          'price',
          'category',
          'parentCategory',
          'path',
          'image',
        ] as const
        sampleProductFields.forEach((field) => {
          const value = products.find((product) => product[field]?.trim())?.[
            field
          ]
          if (value) {
            fieldExampleValues[field] = value
          }
        })
        const article = products.find((product) =>
          product.article?.trim(),
        )?.article
        if (article) {
          fieldExampleValues.prefixedArticle = `z${article}`
        }
        setFieldExamples(fieldExampleValues)
        const examples: Record<string, string> = {}
        products.forEach(({ details }) =>
          details?.forEach(({ name, value }) => {
            if (name?.trim()) {
              if (!examples[name]) {
                examples[name] = value?.trim() ? value : ''
              }
            }
          }),
        )
        setDetailExamples(examples)
        setCategoryOptions(getExcelCategoryOptions(categories))
        form.setFieldsValue({
          columns: savedConfig.columns,
          categoryMappings: savedConfig.categoryMappings ?? [],
        })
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

  const detailOptions = new Set(Object.keys(detailExamples))
  columns.forEach(({ field }) => {
    if (field?.startsWith('detail:')) {
      detailOptions.add(field.slice(7))
    }
  })
  const options = [
    ...EXCEL_FIELDS.map((option) => ({
      ...option,
      example: fieldExamples[option.value],
    })),
    ...Array.from(detailOptions).map((name) => ({
      value: `detail:${name}`,
      label: `Характеристика: ${name}`,
      example: detailExamples[name],
    })),
  ]
  const formattingColumn =
    formattingColumnIndex === null ? undefined : columns[formattingColumnIndex]
  const formattingOption = formattingColumn
    ? options.find(({ value }) => value === formattingColumn.field)
    : undefined

  const handleSave = async () => {
    const values = form.getFieldValue('columns')
    if (!isValidExcelColumns(values)) {
      messageApi.error('Проверьте настройки колонок Excel')
      return
    }
    const mappings = form.getFieldValue('categoryMappings') ?? []
    if (!isValidExcelCategoryMappings(mappings)) {
      messageApi.error(
        'Проверьте категории: заполните значения и исключите повторы',
      )
      return
    }
    setSaving(true)
    try {
      await db.put(EXCEL_STORE_NAME, {
        id: 'config',
        columns: values,
        categoryMappings: mappings,
      })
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
          <Form
            form={form}
            onFinish={handleSave}
            layout="vertical"
            disabled={saving}
          >
            <Tabs
              items={[
                {
                  key: 'table',
                  label: 'Таблица',
                  children: (
                    <>
                      <Typography.Paragraph>
                        Ширина задаётся в единицах от 1 до 10, одна единица —
                        примерно 10 символов. Перетаскивайте колонки за значок
                        или перемещайте их стрелками вверх и вниз с клавиатуры.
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
                      <Row
                        gutter={0}
                        align="middle"
                        style={{ border: '1px solid #d9d9d9', fontWeight: 600 }}
                      >
                        <Col
                          span={8}
                          style={{
                            borderRight: '1px solid #d9d9d9',
                            padding: 8,
                          }}
                        >
                          Имя колонки
                        </Col>
                        <Col
                          span={12}
                          style={{
                            borderRight: '1px solid #d9d9d9',
                            padding: 8,
                          }}
                        >
                          Значение из БД
                        </Col>
                        <Col span={4} style={{ padding: 8 }}>
                          Ширина
                        </Col>
                      </Row>
                      <Form.List name="columns">
                        {(fields, { add, remove, move }) => (
                          <>
                            {fields.map(({ key, name, ...rest }) => {
                              const draggedIndex = fields.findIndex(
                                (field) => field.key === draggedKey.current,
                              )
                              const markDrop =
                                dropTarget === key && draggedIndex !== name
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
                                  gutter={0}
                                  align="middle"
                                  key={key}
                                  wrap={false}
                                  style={{
                                    boxShadow: markDrop
                                      ? `inset 0 ${draggedIndex < name ? '-2px' : '2px'} #1677ff`
                                      : undefined,
                                    borderLeft: '1px solid #d9d9d9',
                                    borderRight: '1px solid #d9d9d9',
                                    borderBottom: '1px solid #d9d9d9',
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
                                          (field) =>
                                            field.key === draggedKey.current,
                                        ),
                                        name,
                                      )
                                      draggedKey.current = null
                                      setDropTarget(null)
                                    }
                                  }}
                                >
                                  <Col
                                    span={8}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 4,
                                      padding: 8,
                                      borderRight: '1px solid #d9d9d9',
                                    }}
                                  >
                                    <Button
                                      aria-label={`Переместить колонку ${name + 1}`}
                                      title="Перетащите колонку или используйте стрелки вверх и вниз"
                                      icon={<HolderOutlined />}
                                      draggable={!saving && fields.length > 1}
                                      disabled={saving || fields.length <= 1}
                                      style={{ cursor: 'grab' }}
                                      onDragStart={(event) => {
                                        draggedKey.current = key
                                        event.dataTransfer.effectAllowed =
                                          'move'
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
                                            name +
                                              (event.key === 'ArrowUp'
                                                ? -1
                                                : 1),
                                          )
                                        }
                                      }}
                                    />
                                    <Form.Item
                                      {...rest}
                                      name={[name, 'name']}
                                      style={{ flex: 1, marginBottom: 0 }}
                                      rules={[
                                        {
                                          required: true,
                                          whitespace: true,
                                          message: 'Укажите имя',
                                        },
                                      ]}
                                    >
                                      <Input
                                        aria-label={`Имя колонки ${name + 1}`}
                                      />
                                    </Form.Item>
                                  </Col>
                                  <Col
                                    span={12}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 8,
                                      minWidth: 0,
                                      padding: 8,
                                      borderRight: '1px solid #d9d9d9',
                                    }}
                                  >
                                    <Form.Item
                                      {...rest}
                                      name={[name, 'source']}
                                      getValueProps={(
                                        source: string | undefined,
                                      ) => ({
                                        checked: source === 'static',
                                      })}
                                      getValueFromEvent={(checked: boolean) =>
                                        checked ? 'static' : 'field'
                                      }
                                      style={{ marginBottom: 0, flexShrink: 0 }}
                                    >
                                      <Switch
                                        aria-label={`Источник колонки ${name + 1}`}
                                        checkedChildren="Текст"
                                        unCheckedChildren="Из БД"
                                      />
                                    </Form.Item>
                                    {columns[name]?.source === 'static' ? (
                                      <Form.Item
                                        {...rest}
                                        name={[name, 'staticValue']}
                                        style={{
                                          flex: 1,
                                          minWidth: 0,
                                          marginBottom: 0,
                                        }}
                                      >
                                        <Input
                                          aria-label={`Статичный текст колонки ${name + 1}`}
                                          placeholder="Введите текст"
                                        />
                                      </Form.Item>
                                    ) : (
                                      <Form.Item
                                        {...rest}
                                        name={[name, 'field']}
                                        rules={[{ required: true }]}
                                        style={{
                                          flex: 1,
                                          minWidth: 0,
                                          marginBottom: 0,
                                        }}
                                      >
                                        <Select
                                          aria-label={`Значение колонки ${name + 1}`}
                                          options={options}
                                          showSearch
                                          optionFilterProp="label"
                                          style={{ width: '100%' }}
                                          optionRender={(option) => (
                                            <Tooltip
                                              title={
                                                <>
                                                  <div>Код: {option.value}</div>
                                                  <div>
                                                    Пример в БД:{' '}
                                                    {option.data.example ||
                                                      'пустое значение'}
                                                  </div>
                                                </>
                                              }
                                            >
                                              <span>{option.label}</span>
                                            </Tooltip>
                                          )}
                                        />
                                      </Form.Item>
                                    )}
                                    {columns[name]?.source !== 'static' &&
                                      columns[name]?.field === 'category' && (
                                        <Tooltip title="Значение категории в Excel можно изменить на вкладке «Категории».">
                                          <InfoCircleOutlined
                                            aria-label="Информация о категориях Excel"
                                            tabIndex={0}
                                          />
                                        </Tooltip>
                                      )}
                                    {columns[name]?.source !== 'static' && (
                                      <Button
                                        size="small"
                                        type={
                                          columns[name]?.searchValue
                                            ? 'primary'
                                            : 'default'
                                        }
                                        title="Правила форматирования"
                                        aria-label="Правила форматирования"
                                        icon={<FormatPainterOutlined />}
                                        style={{ flexShrink: 0 }}
                                        onClick={() =>
                                          setFormattingColumnIndex(name)
                                        }
                                      />
                                    )}
                                  </Col>
                                  <Col
                                    span={4}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 4,
                                      padding: 8,
                                    }}
                                  >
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
                                      style={{ flex: 1, marginBottom: 0 }}
                                    >
                                      <InputNumber
                                        aria-label={`Ширина колонки ${name + 1}`}
                                        min={1}
                                        max={10}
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
                      <Modal
                        title="Правила форматирования"
                        open={formattingColumnIndex !== null}
                        onCancel={() => setFormattingColumnIndex(null)}
                        onOk={() => setFormattingColumnIndex(null)}
                        okText="Готово"
                        cancelButtonProps={{ style: { display: 'none' } }}
                      >
                        {formattingColumnIndex !== null && (
                          <>
                            <Typography.Paragraph>
                              Поле:{' '}
                              {formattingOption
                                ? `${formattingOption.label} (${formattingColumn?.field})`
                                : formattingColumn?.field}
                            </Typography.Paragraph>
                            <Form.Item
                              name={[
                                'columns',
                                formattingColumnIndex,
                                'searchValue',
                              ]}
                              label="Искать в значении"
                            >
                              <Input placeholder=".jpeg, руб, .480." />
                            </Form.Item>
                            <Form.Item
                              name={[
                                'columns',
                                formattingColumnIndex,
                                'replaceValue',
                              ]}
                              label="Заменить на"
                            >
                              <Input />
                            </Form.Item>
                          </>
                        )}
                      </Modal>
                    </>
                  ),
                },
                {
                  key: 'categories',
                  label: 'Категории',
                  children: (
                    <>
                      <Typography.Paragraph>
                        Настройте название в Excel для конкретной категории. Без
                        настройки используется код категории из базы.
                      </Typography.Paragraph>
                      <Row gutter={16}>
                        <Col span={12}>Категория в базе</Col>
                        <Col span={12}>Имя категории в Excel</Col>
                      </Row>
                      <Form.List name="categoryMappings">
                        {(fields, { add, remove }) => (
                          <>
                            {fields.map(({ key, name, ...rest }) => {
                              const selectedPath = categoryMappings[name]?.path
                              const options = categoryOptions.map((option) => ({
                                value: option.value,
                                label: option.label,
                                disabled: categoryMappings.some(
                                  (mapping, index) =>
                                    index !== name &&
                                    mapping?.path === option.value,
                                ),
                              }))
                              if (
                                selectedPath &&
                                !options.some(
                                  (option) => option.value === selectedPath,
                                )
                              ) {
                                options.push({
                                  value: selectedPath,
                                  label: `${selectedPath} (нет в базе)`,
                                  disabled: false,
                                })
                              }
                              return (
                                <Row gutter={16} key={key} align="top">
                                  <Col span={12}>
                                    <Form.Item
                                      {...rest}
                                      name={[name, 'path']}
                                      rules={[
                                        {
                                          required: true,
                                          message: 'Выберите категорию',
                                        },
                                      ]}
                                    >
                                      <Select
                                        aria-label={`Категория в базе ${name + 1}`}
                                        placeholder="Выберите категорию"
                                        options={options}
                                        showSearch
                                        optionFilterProp="label"
                                        onChange={(path: string) => {
                                          const option = categoryOptions.find(
                                            (item) => item.value === path,
                                          )
                                          if (option) {
                                            form.setFieldValue(
                                              [
                                                'categoryMappings',
                                                name,
                                                'value',
                                              ],
                                              option.code,
                                            )
                                          }
                                        }}
                                      />
                                    </Form.Item>
                                  </Col>
                                  <Col
                                    span={12}
                                    style={{ display: 'flex', gap: 8 }}
                                  >
                                    <Form.Item
                                      {...rest}
                                      name={[name, 'value']}
                                      style={{ flex: 1 }}
                                      rules={[
                                        {
                                          required: true,
                                          whitespace: true,
                                          message: 'Укажите имя категории',
                                        },
                                      ]}
                                    >
                                      <Input
                                        aria-label={`Имя категории в Excel ${name + 1}`}
                                      />
                                    </Form.Item>
                                    <Button
                                      aria-label={`Удалить настройку категории ${name + 1}`}
                                      onClick={() => remove(name)}
                                    >
                                      ×
                                    </Button>
                                  </Col>
                                </Row>
                              )
                            })}
                            <Button onClick={() => add({ value: '' })}>
                              Добавить категорию
                            </Button>
                          </>
                        )}
                      </Form.List>
                    </>
                  ),
                },
              ]}
            />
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
