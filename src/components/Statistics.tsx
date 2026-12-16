import { Col, Row, Statistic } from 'antd'
import dayjs from 'dayjs'
import React, { FC, useContext, useEffect, useState } from 'react'
import { UserConfigContext } from '../providers/UserConfigProvider'
import { getFileMetadataInDrive } from '../services/api/google-drive-service'

type Props = {
  productsCount: {
    all: number
    active: number
  }
}

const statisticStyle = {
  border: '1px solid #d9d9d9',
  borderRadius: 8,
  padding: '4px 8px',
}

export const Statistics: FC<Props> = ({ productsCount }) => {
  const [updateDate, setUpdateDate] = useState<string | undefined>(undefined)

  const userConfig = useContext(UserConfigContext)

  useEffect(() => {
    let active = true
    const handleGetFileMetadata = async (fileId: string) => {
      const resp = await getFileMetadataInDrive(fileId)
      if (active) {
        setUpdateDate(resp?.modifiedTime)
      }
    }

    if (userConfig.excelFileId) {
      handleGetFileMetadata(userConfig.excelFileId)
    } else {
      setUpdateDate(undefined)
    }
    return () => {
      active = false
    }
  }, [userConfig.excelFileId])

  return (
    <Row gutter={6} style={{ padding: '4px 0 0' }}>
      <Col span={10} style={statisticStyle}>
        <Statistic
          title="Дата последнего обновления списка товаров"
          value={
            updateDate ? dayjs(updateDate).format('DD-MM-YY HH:mm') : 'Пусто'
          }
          valueStyle={{ fontSize: 16 }}
        />
      </Col>
      <Col span={7} style={statisticStyle}>
        <Statistic
          title="Активных товаров"
          value={productsCount.active}
          valueStyle={{ fontSize: 16 }}
        />
      </Col>
      <Col span={7} style={statisticStyle}>
        <Statistic
          title="Всего товаров"
          value={productsCount.all}
          valueStyle={{ fontSize: 16 }}
        />
      </Col>
    </Row>
  )
}
