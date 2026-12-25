import { SettingOutlined, CloseOutlined } from '@ant-design/icons'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { FloatButton, message } from 'antd'
import React, {
  FC,
  createContext,
  PropsWithChildren,
  useContext,
  useState,
} from 'react'
import { ConfigFormModal } from '../components/ConfigFormModal'
import { UserConfig } from '../models/types'
import { syncBackupSettings } from '../services/backup-settings-service'
import { userConfigService } from '../services/localStorage-service'
import { IndexedDbContext } from './IndexedDbProvider'

export const UserConfigContext = createContext<UserConfig>({} as UserConfig)

export const UserConfigProvider: FC<PropsWithChildren> = ({ children }) => {
  const [messageApi, contextHolder] = message.useMessage()
  const db = useContext(IndexedDbContext)

  const [config, setConfig] = useState<UserConfig | null>(
    userConfigService.obtain(),
  )
  const [showModal, setShowModal] = useState(false)

  const toggleModal = () => {
    setConfig(userConfigService.obtain())
    setShowModal((prev) => !prev)
  }

  const syncSavedSettings = async (
    label: string,
    savedConfig: UserConfig | null,
  ) => {
    try {
      const result = await syncBackupSettings(db, savedConfig)
      if (result === 'saved') {
        messageApi.success(`${label} и резервная копия сохранены`)
      } else if (result === 'no-backup') {
        messageApi.warning(
          `${label} сохранены локально. Первый полный бэкап будет создан при выгрузке в Google Drive.`,
        )
      } else {
        messageApi.warning(
          `${label} сохранены локально. Авторизуйтесь в Google и повторно сохраните настройки или выполните выгрузку.`,
        )
      }
    } catch (error) {
      console.error('Ошибка резервного копирования настроек', error)
      messageApi.error(
        `${label} сохранены локально, но не удалось обновить резервную копию или локальный кэш. Проверьте копию на Google Drive.`,
      )
    }
  }

  const handleSubmit = (data: UserConfig) => {
    try {
      userConfigService.store(data)
      setConfig(data)
      setShowModal(false)
      void syncSavedSettings('Настройки приложения', data)
    } catch (error) {
      console.error('Ошибка сохранения настроек приложения', error)
      messageApi.error('Не удалось сохранить настройки приложения')
    }
  }

  const handleExcelSaved = () => {
    try {
      void syncSavedSettings('Настройки Excel', userConfigService.obtain())
    } catch (error) {
      console.error('Ошибка чтения настроек приложения', error)
      messageApi.error(
        'Настройки Excel сохранены локально, но резервную копию обновить не удалось.',
      )
    }
  }

  return (
    <>
      {contextHolder}
      {!config ? (
        <ConfigFormModal
          onSubmit={handleSubmit}
          onExcelSaved={handleExcelSaved}
          open
        />
      ) : (
        <UserConfigContext.Provider value={config}>
          <GoogleOAuthProvider
            clientId={process.env.REACT_APP_GOOGLE_API_CLIENT_ID as string}
          >
            {children}
            <FloatButton
              onClick={toggleModal}
              icon={showModal ? <CloseOutlined /> : <SettingOutlined />}
            />
            <ConfigFormModal
              onSubmit={handleSubmit}
              onExcelSaved={handleExcelSaved}
              initialState={config}
              open={showModal}
              onCancel={toggleModal}
              closable
            />
          </GoogleOAuthProvider>
        </UserConfigContext.Provider>
      )}
    </>
  )
}
