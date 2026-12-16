import { SettingOutlined, CloseOutlined } from '@ant-design/icons'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { FloatButton, message } from 'antd'
import React, { FC, createContext, PropsWithChildren, useState } from 'react'
import { ConfigFormModal } from '../components/ConfigFormModal'
import { UserConfig } from '../models/types'
import { userConfigService } from '../services/localStorage-service'

export const UserConfigContext = createContext<UserConfig>({} as UserConfig)

export const UserConfigProvider: FC<PropsWithChildren> = ({ children }) => {
  const [messageApi, contextHolder] = message.useMessage()

  const [config, setConfig] = useState<UserConfig | null>(
    userConfigService.obtain(),
  )
  const [showModal, setShowModal] = useState(false)

  const toggleModal = () => {
    setConfig(userConfigService.obtain())
    setShowModal((prev) => !prev)
  }

  const handleSubmit = (data: UserConfig) => {
    userConfigService.store(data)
    if (config) {
      setConfig(data)
      messageApi.success('Настройки успешно сохранены')
      setShowModal(false)
    } else {
      location.reload()
    }
  }

  if (!config) {
    return <ConfigFormModal onSubmit={handleSubmit} open />
  }

  return (
    <UserConfigContext.Provider value={config}>
      <GoogleOAuthProvider
        clientId={process.env.REACT_APP_GOOGLE_API_CLIENT_ID as string}
      >
        {contextHolder}
        {children}
        <FloatButton
          onClick={toggleModal}
          icon={showModal ? <CloseOutlined /> : <SettingOutlined />}
        />
        <ConfigFormModal
          onSubmit={handleSubmit}
          initialState={config as unknown as UserConfig}
          open={showModal}
          onCancel={toggleModal}
          closable
        />
      </GoogleOAuthProvider>
    </UserConfigContext.Provider>
  )
}
