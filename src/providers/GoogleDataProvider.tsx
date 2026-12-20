import { useGoogleLogin } from '@react-oauth/google'
import { FC, PropsWithChildren, useEffect, useState } from 'react'
import { useSearchParams, useLocation } from 'react-router-dom'
import { GoogleAuthModal } from '../components/GoogleDataProvider/GoogleAuthModal'
import { QueryParams } from '../models/types'

import { messageApi } from '../services/antd-message-service'
import {
  GOOGLE_API_HOST,
  GOOGLE_DRIVE_FILES_AUTHORIZE_URL,
} from '../services/api/google-drive-service'
import { authStore } from '../services/localStorage-service'

export const GoogleDataProvider: FC<PropsWithChildren> = ({ children }) => {
  const [isAuthorized, setIsAuthorized] = useState(Boolean(authStore.obtain()))

  const [params, setParams] = useSearchParams()
  const location = useLocation()

  const login = useGoogleLogin({
    scope: GOOGLE_API_HOST + GOOGLE_DRIVE_FILES_AUTHORIZE_URL,
    onSuccess: (resp) => {
      authStore.store(resp.access_token)
      messageApi.success('Авторизация в Google выполнена успешно')
      if (params.has(QueryParams.UNAUTHORIZED)) {
        const newParams = new URLSearchParams(params)
        newParams.delete(QueryParams.UNAUTHORIZED)
        setParams(newParams)
      }
      setIsAuthorized(true)
    },
    onError: (error) => {
      messageApi.error(
        error.error_description ||
          error.error ||
          'Не удалось выполнить авторизацию в Google',
      )
      if (authStore.obtain()) {
        login()
      }
    },
    onNonOAuthError: (error) => {
      messageApi.error(
        error.type === 'popup_closed'
          ? 'Окно авторизации Google было закрыто'
          : 'Не удалось открыть окно авторизации Google',
      )
    },
  })

  useEffect(() => {
    if (params.has(QueryParams.UNAUTHORIZED)) {
      setIsAuthorized(false)
    }
  }, [params, location.search])

  return (
    <>
      {children}
      {/*{!isAuthorized && <GoogleAuthModal onAuthorize={login} />}*/}
    </>
  )
}
