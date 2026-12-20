import {
  DeleteOutlined,
  EyeOutlined,
  LineChartOutlined,
  RollbackOutlined,
} from '@ant-design/icons'
import { Button, Flex, Image, TableColumnsType, Typography } from 'antd'
import React, { useContext, useMemo } from 'react'
import { Product } from '../models/types'
import { UserConfigContext } from '../providers/UserConfigProvider'
import { getDeliveryPrice, getProductPrice, getProductWeight } from '../utils'
import { formatProductDate } from '../utils/product-lifecycle'

type Props = {
  onView: (record: Product) => () => void
  onHistory: (record: Product) => void
  onDelete: (id: string) => () => void
  onRepair: (id: string) => () => void
  searchTerm?: string
}

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const formatAmount = (value: number) =>
  new Intl.NumberFormat('ru-RU').format(value)

const HighlightedText = ({
  value,
  searchTerm,
}: {
  value: string | number
  searchTerm: string
}) => {
  const text = String(value)
  const searchTerms = searchTerm
    .toLocaleLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  if (!searchTerms.length) {
    return <Typography.Text>{text}</Typography.Text>
  }

  const searchPattern = searchTerms.map(escapeRegExp).join('|')
  const parts = text.split(new RegExp(`(${searchPattern})`, 'gi'))

  return (
    <Typography.Text>
      {parts?.map((part, index) =>
        index % 2 === 1 ? <mark key={`${part}-${index}`}>{part}</mark> : part,
      )}
    </Typography.Text>
  )
}

export const useProductTableColumns = ({
  onView,
  onHistory,
  onRepair,
  onDelete,
  searchTerm = '',
}: Props) => {
  const { exchangeRate, deliveryRate } = useContext(UserConfigContext)
  return useMemo<TableColumnsType<Product>>(
    () => [
      {
        title: null,
        dataIndex: 'id',
        render: (value, record) => (
          <Flex gap={4}>
            {record.deleted ? (
              <Button
                onClick={onRepair(value)}
                icon={<RollbackOutlined />}
                title="Восстановить"
              ></Button>
            ) : (
              <Button
                onClick={onDelete(value)}
                icon={<DeleteOutlined />}
                title="Удалить"
              ></Button>
            )}
            <Button
              onClick={onView(record)}
              icon={<EyeOutlined />}
              title="Просмотреть"
            ></Button>
            <Button
              onClick={() => onHistory(record)}
              icon={<LineChartOutlined />}
              title="История цен"
              aria-label="История цен"
            />
          </Flex>
        ),
        width: 130,
      },
      {
        title: 'Дата обновления',
        dataIndex: 'updatedAt',
        render: formatProductDate,
        width: 120,
      },
      {
        title: 'Изображение',
        dataIndex: 'image',
        render: (value) => <Image height={50} alt="title" src={value} />,
        width: 130,
      },
      {
        title: 'Артикул',
        dataIndex: 'article',
        render: (value) => (
          <HighlightedText value={String(value)} searchTerm={searchTerm} />
        ),
        width: 120,
      },
      {
        title: 'Наименование',
        dataIndex: 'title',
        render: (value) => (
          <HighlightedText value={String(value)} searchTerm={searchTerm} />
        ),
      },
      {
        title: 'Цена в 7.62',
        dataIndex: 'price',
        render: (value) => (
          <HighlightedText value={String(value)} searchTerm={searchTerm} />
        ),
        width: 90,
      },
      {
        title: 'Цена в Политех',
        dataIndex: 'price',
        render: (value) => {
          const price =
            formatAmount(getProductPrice(value, exchangeRate)) + ' BYN'
          return <HighlightedText value={price} searchTerm={searchTerm} />
        },
        width: 120,
      },
      {
        title: 'Вес',
        dataIndex: 'details',
        render: (_, record) => {
          const weight = getProductWeight(record.details) ?? 'Не указан'
          return <HighlightedText value={weight} searchTerm={searchTerm} />
        },
        width: 120,
      },
      {
        title: 'Стоимость доставки',
        dataIndex: 'details',
        render: (_, record) => {
          const deliveryPrice =
            formatAmount(
              getDeliveryPrice(getProductWeight(record.details), deliveryRate),
            ) + ' BYN'
          return (
            <HighlightedText value={deliveryPrice} searchTerm={searchTerm} />
          )
        },
        width: 120,
      },
    ],
    [
      deliveryRate,
      exchangeRate,
      onDelete,
      onView,
      onHistory,
      onRepair,
      searchTerm,
    ],
  )
}
