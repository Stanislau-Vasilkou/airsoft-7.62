import axios, { AxiosRequestConfig } from 'axios'
import qs from 'qs'
import { router } from '../../App'
import { MIME_TYPES } from '../../constansts'
import { QueryParams } from '../../models/types'
import { messageApi } from '../antd-message-service'
import { authStore } from '../localStorage-service'

export const GOOGLE_API_HOST = 'https://www.googleapis.com'
const GOOGLE_DRIVE_UPLOAD_FILES_URL = '/upload/drive/v3/files'
const GOOGLE_DRIVE_FILES_URL = '/drive/v3/files'
export const GOOGLE_DRIVE_FILES_AUTHORIZE_URL = '/auth/drive.file'

const axiosConfig: AxiosRequestConfig = {
  baseURL: GOOGLE_API_HOST,
  paramsSerializer: (params) => qs.stringify(params, { indices: false }),
}

const instance = axios.create(axiosConfig)

// @ts-ignore
instance.interceptors.request.use((config) => {
  const newConfig: AxiosRequestConfig = { ...config }
  if (authStore.obtain()) {
    // @ts-ignore
    newConfig.headers.Authorization = `Bearer ${authStore.obtain()}`
  }
  return newConfig
})

instance.interceptors.response.use(
  (response) => response.data,
  (err) => {
    if ([401, 403].includes(err.response?.status)) {
      authStore.clear()
      router.navigate(
        window.location.pathname +
          qs.stringify(
            { [QueryParams.UNAUTHORIZED]: true },
            { addQueryPrefix: true },
          ),
      )
    }
    messageApi.error(err.message)
    return Promise.reject(err.response)
  },
)

export const uploadFileToDrive = async (
  fileBlob: Blob,
  folderId: string,
  fileName: string,
): Promise<any> => {
  try {
    const metadata = {
      name: fileName,
      parents: [folderId],
      mimeType: fileBlob.type,
    }

    const formData = new FormData()
    formData.append(
      'metadata',
      new Blob([JSON.stringify(metadata)], { type: 'application/json' }),
    )
    formData.append('file', fileBlob)

    const resp = await instance.post(GOOGLE_DRIVE_UPLOAD_FILES_URL, formData, {
      params: {
        uploadType: 'multipart',
      },
    })

    return resp.data
  } catch (err) {
    console.error(err)
  }
}

export const createDriveFolder = async (
  folderName: string,
  parentFolderId?: string,
): Promise<{ id: string; name: string } | undefined> => {
  try {
    const metadata = {
      name: folderName,
      mimeType: MIME_TYPES.googleFolder,
      parents: parentFolderId && [parentFolderId],
    }

    const response = await instance.post(
      GOOGLE_DRIVE_FILES_URL,
      JSON.stringify(metadata),
      {
        headers: {
          'Content-Type': 'application/json',
        },
      },
    )
    return response.data
  } catch (err) {
    console.error(err)
  }
}

export const getDriveFileById = async (fileId: string) => {
  const res = await instance.get(`${GOOGLE_DRIVE_FILES_URL}/${fileId}`, {
    params: {
      alt: 'media',
    },
  })
  return res.data
}

export const updateFileInDrive = async (
  fileId: string,
  newContent: string | Blob | ArrayBuffer,
  mimeType: string,
) => {
  try {
    const resp = await instance.patch(
      `${GOOGLE_DRIVE_UPLOAD_FILES_URL}/${fileId}`,
      newContent,
      {
        params: {
          uploadType: 'media',
        },
        headers: {
          'Content-Type': mimeType,
        },
      },
    )

    return resp.data
  } catch (err) {
    console.error(err)
  }
}
