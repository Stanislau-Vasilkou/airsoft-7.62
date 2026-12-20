/* eslint-env jest */
import axios, { isCancel } from 'axios'
import { messageApi } from '../antd-message-service'
import {
  createDriveFolder,
  getDriveFileById,
  getLastModifiedFileInFolder,
  listBackupFilesInFolder,
  updateFileInDrive,
  uploadFileToDrive,
} from './google-drive-service'

jest.mock('axios', () => {
  const instance = {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
      response: {
        use: (_success, error) => {
          instance.onResponseError = error
        },
      },
    },
  }
  return { create: () => instance, isCancel: jest.fn() }
})

test('does not notify on cancelled Drive requests', async () => {
  const error = new Error('cancelled')
  isCancel.mockReturnValue(true)
  await expect(axios.create().onResponseError(error)).rejects.toBe(error)
  expect(messageApi.error).not.toHaveBeenCalled()
})

test('lists all JSON backup pages with timestamps and forwards cancellation', async () => {
  const instance = axios.create()
  instance.get
    .mockResolvedValueOnce({
      files: [
        { id: '1', name: 'first.json', createdTime: '2025-01-01T10:00:00Z' },
      ],
      nextPageToken: 'next',
    })
    .mockResolvedValueOnce({
      files: [
        { id: '2', name: 'second.json', createdTime: '2025-01-02T10:00:00Z' },
      ],
    })
  const controller = new AbortController()
  const files = await listBackupFilesInFolder("folder'1", controller.signal)
  expect(files.map(({ id }) => id)).toEqual(['1', '2'])
  expect(instance.get).toHaveBeenNthCalledWith(
    1,
    '/drive/v3/files',
    expect.objectContaining({
      signal: controller.signal,
      params: expect.objectContaining({
        q: "'folder\\'1' in parents and mimeType = 'application/json' and trashed = false",
        fields: 'nextPageToken,files(id,name,createdTime)',
      }),
    }),
  )
  expect(instance.get.mock.calls[1][1].params.pageToken).toBe('next')
})

test('rejects invalid metadata and repeated page tokens', async () => {
  const instance = axios.create()
  instance.get.mockResolvedValueOnce({ files: [{ id: '1', name: 'bad' }] })
  await expect(listBackupFilesInFolder('folder')).rejects.toThrow(
    'Некорректный список',
  )
  instance.get
    .mockResolvedValueOnce({ files: [], nextPageToken: 'repeat' })
    .mockResolvedValueOnce({ files: [], nextPageToken: 'repeat' })
  await expect(listBackupFilesInFolder('folder')).rejects.toThrow(
    'Повторяющийся токен',
  )
})

test('passes an abort signal when downloading a backup', async () => {
  const controller = new AbortController()
  axios.create().get.mockResolvedValue({ products: [] })
  await getDriveFileById('file', controller.signal)
  expect(axios.create().get).toHaveBeenCalledWith(
    '/drive/v3/files/file',
    expect.objectContaining({
      signal: controller.signal,
      params: { alt: 'media' },
    }),
  )
})
jest.mock('../../App', () => ({ router: { navigate: jest.fn() } }))
jest.mock('../antd-message-service', () => ({
  messageApi: { error: jest.fn() },
}))

test.each([
  ['post', () => createDriveFolder('backup')],
  [
    'post',
    () => uploadFileToDrive(new Blob(['backup']), 'folder', 'backup.json'),
  ],
  ['patch', () => updateFileInDrive('file', 'content', 'application/json')],
  ['get', () => getLastModifiedFileInFolder('folder')],
])('propagates Google Drive %s failures', async (method, operation) => {
  const failure = new Error('Google Drive error')
  axios.create()[method].mockRejectedValue(failure)
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  await expect(operation()).rejects.toBe(failure)
  log.mockRestore()
})
