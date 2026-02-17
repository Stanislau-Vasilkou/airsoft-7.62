import { Flex, Layout } from 'antd'
import React from 'react'
import { Outlet } from 'react-router-dom'
import { BreadcrumbsWrapper } from './Breadcrumbs/BreadcrumbsWrapper'
import { Categories } from './CatgoriesMenu/Categories'

const { Sider } = Layout

export const MainPage = () => {
  return (
    <Layout>
      <Layout style={{ height: '100vh', overflow: 'hidden' }}>
        <Sider trigger={null} width={500}>
          <Flex
            vertical
            gap={20}
            style={{ height: '100vh', overflow: 'auto', padding: '20px' }}
          >
            <Categories />
          </Flex>
        </Sider>
        <div
          style={{
            width: '100%',
            height: '100vh',
            overflow: 'auto',
            padding: '20px',
          }}
        >
          <BreadcrumbsWrapper />
          <Outlet />
        </div>
      </Layout>
    </Layout>
  )
}
