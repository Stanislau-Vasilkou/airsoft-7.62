import { Button, Flex, Modal, Progress, Typography } from 'antd'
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
  failedCategoriesCount: number
  failedCategoriesExecuted: number
  productDetailsCount: number
  productDetailsCountEx: number
  productDetailsFailedCount: number
  productDetailsLabel?: string
  duplicateProductsCount: number
  failedRequestsCount: number
  failedRequestsExecuted: number
  isSaveDbLoading: boolean
  saveCount: number
  saveCountExecuted: number
  canCancel?: boolean
  onCancel?: () => void
}

export const ParseProductsProgressModal: FC<Props> = ({
  show,
  categoriesCount,
  categoriesCountEx,
  failedCategoriesCount,
  failedCategoriesExecuted,
  productDetailsCount,
  productDetailsCountEx,
  productDetailsFailedCount,
  productDetailsLabel = 'Загрузка информации о продуктах',
  duplicateProductsCount,
  failedRequestsCount,
  failedRequestsExecuted,
  isSaveDbLoading,
  saveCount,
  saveCountExecuted,
  canCancel = false,
  onCancel,
}) => {
  return (
    <Modal
      open={show}
      closable={false}
      footer={
        canCancel ? (
          <Button danger onClick={onCancel}>
            Отменить загрузку
          </Button>
        ) : null
      }
      destroyOnHidden
    >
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

        {failedCategoriesCount > 0 && (
          <Flex gap={8} vertical>
            <Text strong>Повторная загрузка страниц категорий</Text>
            <Progress
              percent={getPercent(
                failedCategoriesCount,
                failedCategoriesExecuted,
              )}
              format={getFormat(
                failedCategoriesCount,
                failedCategoriesExecuted,
              )}
              showInfo
              size={[300, 20]}
            />
          </Flex>
        )}

        {productDetailsCount > 0 && (
          <Flex gap={8} vertical>
            <Text strong>{productDetailsLabel}</Text>
            <Progress
              percent={getPercent(productDetailsCount, productDetailsCountEx)}
              format={getFormat(productDetailsCount, productDetailsCountEx)}
              showInfo
              size={[300, 20]}
            />
            {productDetailsFailedCount > 0 && (
              <Text>{`Ошибок при первой загрузке: ${productDetailsFailedCount}`}</Text>
            )}
          </Flex>
        )}

        {duplicateProductsCount > 0 && (
          <Text>
            {`Повторных карточек с одинаковым ID: ${duplicateProductsCount}. Каждый товар сохраняется один раз.`}
          </Text>
        )}

        {failedRequestsCount > 0 && (
          <Flex gap={8} vertical>
            <Text strong>Догрузка ошибочных запросов</Text>
            <Progress
              percent={getPercent(failedRequestsCount, failedRequestsExecuted)}
              format={getFormat(failedRequestsCount, failedRequestsExecuted)}
              showInfo
              size={[300, 20]}
            />
          </Flex>
        )}

        {isSaveDbLoading && (
          <Flex gap={8} vertical>
            <Text strong>Сохранение товаров в базу данных</Text>
            <Progress
              percent={saveCount ? getPercent(saveCount, saveCountExecuted) : 0}
              format={getFormat(saveCount, saveCountExecuted)}
              showInfo
              size={[300, 20]}
            />
          </Flex>
        )}
      </Flex>
    </Modal>
  )
}
