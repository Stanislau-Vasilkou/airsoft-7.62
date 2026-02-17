import {
  DeleteOutlined,
  EyeOutlined,
  RollbackOutlined,
} from '@ant-design/icons'
import { Button, Flex, Image, TableColumnsType } from 'antd'
import React, { useContext, useMemo } from 'react'
import { Product } from '../models/types'
import { UserConfigContext } from '../providers/UserConfigProvider'
import {
  getDeliveryPrice,
  getExchangeRate,
  getProductPrice,
  getProductWeight,
} from '../utils'

type Props = {
  onView: (record: Product) => () => void
  onDelete: (id: string) => () => void
  onRepair: (id: string) => () => void
}

export const useProductTableColumns = ({
  onView,
  onRepair,
  onDelete,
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
              <>
                <Button
                  onClick={onDelete(value)}
                  icon={<DeleteOutlined />}
                  title="Удалить"
                ></Button>
                <Button
                  onClick={onView(record)}
                  icon={<EyeOutlined />}
                  title="Просмотреть"
                ></Button>
              </>
            )}
          </Flex>
        ),
      },
      {
        title: 'Изображение',
        dataIndex: 'image',
        render: (value) => <Image height={50} alt="title" src={value} />,
      },
      { title: 'ID', dataIndex: 'id' },
      { title: 'Наименование', dataIndex: 'title' },
      { title: 'Цена в 7.62', dataIndex: 'price' },
      {
        title: 'Цена в Политех',
        dataIndex: 'price',
        render: (value) =>
          getProductPrice(value, getExchangeRate(exchangeRate)) + ' BYN',
      },
      {
        title: 'Вес',
        dataIndex: 'details',
        render: (_, record) => getProductWeight(record.details) || 'Не указан',
      },
      {
        title: 'Стоимость доставки',
        dataIndex: 'details',
        render: (value, record) =>
          getDeliveryPrice(getProductWeight(record.details), deliveryRate) +
          ' BYN',
      },
    ],
    [deliveryRate, exchangeRate, onDelete, onView, onRepair],
  )
}
