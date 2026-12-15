import { App as AntdApp } from 'antd'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { IndexedDbProvider } from './providers/IndexedDbProvider'
import { ProductStatsProvider } from './providers/ProductStatsProvider'
import { UserConfigProvider } from './providers/UserConfigProvider'
import { MessageApiProvider } from './services/antd-message-service'
import './index.css'

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement)

root.render(
  <React.StrictMode>
    <AntdApp>
      <MessageApiProvider />
      <IndexedDbProvider>
        <UserConfigProvider>
          <ProductStatsProvider>
            <App />
          </ProductStatsProvider>
        </UserConfigProvider>
      </IndexedDbProvider>
    </AntdApp>
  </React.StrictMode>,
)
