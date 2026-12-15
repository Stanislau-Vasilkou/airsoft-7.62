/* eslint-env jest */
import axios from 'axios'
import {
  createDriveFolder,
  getLastModifiedFileInFolder,
  updateFileInDrive,
  uploadFileToDrive,
} from './google-drive-service'

jest.mock('axios', () => {
  const instance = {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
  }
  return { create: () => instance }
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
