import { BarChartOutlined } from '@ant-design/icons'
import { ConfigProvider, Flex, FloatButton, Layout, Modal, theme } from 'antd'
import React, { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { useResizable } from '../hooks/useResizable'
import { useProductStats } from '../providers/ProductStatsProvider'
import { Categories } from './CatgoriesMenu/Categories'
import { GlobalProductSearch } from './GlobalProductSearch'
import { Statistics } from './Statistics'

const { Sider } = Layout
const DEFAULT_SIDEBAR_WIDTH = 450
const MIN_SIDEBAR_WIDTH = DEFAULT_SIDEBAR_WIDTH
const MAX_SIDEBAR_WIDTH = 800

export const MainPage = () => {
  const { productsCount } = useProductStats()
  const [isStatisticsOpen, setIsStatisticsOpen] = useState(false)
  const { token } = theme.useToken()
  const {
    size: sidebarWidth,
    handleResizeStart,
    minSize,
    maxSize,
  } = useResizable({
    defaultSize: DEFAULT_SIDEBAR_WIDTH,
    minSize: MIN_SIDEBAR_WIDTH,
    maxSize: MAX_SIDEBAR_WIDTH,
    storageKey: 'sidebar-width',
  })

  return (
    <Layout style={{ height: '100vh', minHeight: 0, overflow: 'hidden' }}>
      <Layout style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}>
        <Sider
          trigger={null}
          width={sidebarWidth}
          style={{ position: 'relative' }}
        >
          <ConfigProvider
            theme={{
              algorithm: theme.darkAlgorithm,
              token: {
                colorBgContainer: 'transparent',
              },
            }}
          >
            <Flex
              vertical
              gap={20}
              style={{
                height: '100%',
                minHeight: 0,
                overflow: 'hidden',
                padding: '20px',
              }}
            >
              <div
                style={{
                  minHeight: 0,
                  flex: 1,
                  overflow: 'hidden',
                }}
              >
                <Categories />
              </div>
            </Flex>
          </ConfigProvider>
          <div
            role="separator"
            aria-label="Изменить ширину боковой панели"
            aria-orientation="vertical"
            aria-valuemin={minSize}
            aria-valuemax={maxSize}
            aria-valuenow={sidebarWidth}
            onPointerDown={handleResizeStart}
            style={{
              position: 'absolute',
              top: 0,
              right: -3,
              width: 6,
              height: '100%',
              cursor: 'col-resize',
              zIndex: 10,
            }}
          />
        </Sider>
        <div
          style={{
            width: '100%',
            height: '100%',
            minHeight: 0,
            overflow: 'hidden',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{ flexShrink: 0 }}>
            <GlobalProductSearch />
          </div>
          <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
            <Outlet />
          </div>
        </div>
      </Layout>
      <FloatButton
        type="primary"
        icon={<BarChartOutlined />}
        tooltip="Статистика"
        aria-label="Статистика"
        style={{
          bottom: token.marginXXL + token.controlHeightLG + token.margin,
        }}
        onClick={() => setIsStatisticsOpen(true)}
      />
      <Modal
        title="Статистика"
        width={800}
        open={isStatisticsOpen}
        onCancel={() => setIsStatisticsOpen(false)}
        footer={null}
        forceRender
      >
        <Statistics productsCount={productsCount} />
      </Modal>
    </Layout>
  )
}
