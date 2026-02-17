import { Flex, Modal, Progress, Spin, Typography } from 'antd'
import React, { FC } from 'react'

const getPercent = (count: number, countEx: number) =>
  Math.round((countEx / count) * 100)

const getFormat = (count: number, countEx: number) => () =>
  `${countEx} из ${count}`

const { Text } = Typography

type Props = {
  show: boolean
  categoriesCount: number
  categoriesCountEx: number
  productDetailsCount: number
  productDetailsCountEx: number
  isSaveDbLoading: boolean
}

export const ParseProductsProgressModal: FC<Props> = ({
  show,
  categoriesCount,
  categoriesCountEx,
  productDetailsCount,
  productDetailsCountEx,
  isSaveDbLoading,
}) => {
  return (
    <Modal open={show} closable={false} footer={null} destroyOnHidden>
      <Flex gap={20} justify="center" align="center" vertical>
        {categoriesCount > 0 && (
          <Flex gap={8} vertical>
            <Text strong>Загрузка информации о категориях</Text>
            <Progress
              percent={getPercent(categoriesCount, categoriesCountEx)}
              format={getFormat(categoriesCount, categoriesCountEx)}
              showInfo
              size={[300, 20]}
            />
          </Flex>
        )}

        {productDetailsCount > 0 && (
          <Flex gap={8} vertical>
            <Text strong>Загрузка информации о продуктах</Text>
            <Progress
              percent={getPercent(productDetailsCount, productDetailsCountEx)}
              format={getFormat(productDetailsCount, productDetailsCountEx)}
              showInfo
              size={[300, 20]}
            />
          </Flex>
        )}

        <Spin
          spinning={isSaveDbLoading}
          tip={<Text strong>Сохранение данных в базу...</Text>}
        />
      </Flex>
    </Modal>
  )
}
