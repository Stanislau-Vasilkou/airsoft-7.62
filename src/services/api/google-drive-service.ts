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

instance.interceptors.request.use((config) => {
  const token = authStore.obtain()

  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }

  return config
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
  folderId: string | string[],
  fileName: string,
): Promise<void> => {
  try {
    const metadata = {
      name: fileName,
      parents: Array.isArray(folderId) ? folderId : [folderId],
      mimeType: fileBlob.type,
    }

    const formData = new FormData()
    formData.append(
      'metadata',
      new Blob([JSON.stringify(metadata)], { type: 'application/json' }),
    )
    formData.append('file', fileBlob)

    await instance.post(GOOGLE_DRIVE_UPLOAD_FILES_URL, formData, {
      params: {
        uploadType: 'multipart',
      },
    })
  } catch (err) {
    messageApi.error('Ошибка при загрузке файла в Google Drive')
    console.error(err)
    throw err
  }
}

export const createDriveFolder = async (
  folderName: string,
  parentFolderId?: string,
) => {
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
    return response as unknown as { id: string; name: string } | undefined
  } catch (err) {
    messageApi.error('Ошибка при создании папки в Google Drive')
    console.error(err)
    throw err
  }
}

export const getDriveFileById = async (fileId: string): Promise<unknown> => {
  const res = await instance.get(`${GOOGLE_DRIVE_FILES_URL}/${fileId}`, {
    params: {
      alt: 'media',
    },
  })
  return res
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

    return resp
  } catch (err) {
    messageApi.error('Ошибка при обновлении файла в Google Drive')
    console.error(err)
    throw err
  }
}

export const getFileMetadataInDrive = async (fileId: string) => {
  try {
    const resp = await instance.get(`${GOOGLE_DRIVE_FILES_URL}/${fileId}`, {
      params: {
        fields: 'modifiedTime,createdTime,id,name,description,size',
      },
    })

    return resp as unknown as Record<string, string>
  } catch (err) {
    messageApi.error('Ошибка при получении метаданных файла в Google Drive')
    console.error(err)
  }
}

export const getLastModifiedFileInFolder = async (folderId: string) => {
  try {
    const query = `'${folderId}' in parents and mimeType = 'application/json' and trashed = false`
    const resp: { files: { id: string }[] } = await instance.get(
      GOOGLE_DRIVE_FILES_URL,
      {
        params: {
          q: query,
          orderBy: 'modifiedTime desc',
          pageSize: '1',
          fields: 'files(id,name,modifiedTime)',
        },
      },
    )

    const file = resp?.files?.[0]

    return file?.id
  } catch (err) {
    messageApi.error('Ошибка обновления данных в Google Drive')
    console.error(err)
    throw err
  }
}
