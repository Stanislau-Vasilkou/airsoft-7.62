import { useGoogleLogin } from '@react-oauth/google'
import { FC, PropsWithChildren, useEffect, useState } from 'react'
import { useSearchParams, useLocation } from 'react-router-dom'
import { QueryParams } from '../../models/types'

import {
  GOOGLE_API_HOST,
  GOOGLE_DRIVE_FILES_AUTHORIZE_URL,
} from '../../services/api/google-drive-service'
import { authStore } from '../../services/localStorage-service'
import { GoogleAuthModal } from './GoogleAuthModal'

export const GoogleDataProvider: FC<PropsWithChildren> = ({ children }) => {
  const [isAuthorized, setIsAuthorized] = useState(Boolean(authStore.obtain()))

  const [params, setParams] = useSearchParams()
  const location = useLocation()

  const login = useGoogleLogin({
    scope: GOOGLE_API_HOST + GOOGLE_DRIVE_FILES_AUTHORIZE_URL,
    onSuccess: (resp) => {
      authStore.store(resp.access_token)
      if (params.has(QueryParams.UNAUTHORIZED)) {
        const newParams = new URLSearchParams(params)
        newParams.delete(QueryParams.UNAUTHORIZED)
        setParams(newParams)
      }
      setIsAuthorized(true)
    },
    onError: () => {
      if (authStore.obtain()) {
        login()
      }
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
      {!isAuthorized && <GoogleAuthModal onAuthorize={login} />}
    </>
  )
}
