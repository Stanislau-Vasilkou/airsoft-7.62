import { Col, Row, Statistic } from 'antd'
import React, { FC, useState } from 'react'

type Props = {
  productsCount: {
    all: number;
    active: number
  }
}

export const Statistics: FC<Props> = ({ productsCount }) => {
  const [updateDate, setUpdateDate] = useState(new Date().toLocaleString('ru'))

  return (
    <Row style={{ filter: 'invert(1)' }}>
      <Col span={8}>
        <Statistic title="Дата обновления" value={updateDate || 'Пусто'} />
      </Col>
      <Col span={8}>
        <Statistic title="Активных товаров" value={productsCount.active} />
      </Col>
      <Col span={8}>
        <Statistic title="Всего товаров" value={productsCount.all} />
      </Col>
    </Row>
  )
}
