/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { UserConfigContext } from '../providers/UserConfigProvider'
import { getFileMetadataInDrive } from '../services/api/google-drive-service'
import { Statistics } from './Statistics'

jest.mock('antd', () => {
  const React = jest.requireActual('react')
  const Container = ({ children }) => React.createElement('div', null, children)
  return {
    Col: Container,
    Row: Container,
    Statistic: ({ value }) => React.createElement('span', null, value),
  }
})
jest.mock('../providers/UserConfigProvider', () => ({
  UserConfigContext: jest.requireActual('react').createContext(null),
}))
jest.mock('../services/api/google-drive-service', () => ({
  getFileMetadataInDrive: jest.fn(),
}))

test('updates metadata for the selected file and ignores older responses', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)
  let resolveFirst
  getFileMetadataInDrive
    .mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFirst = resolve
      }),
    )
    .mockResolvedValueOnce({ modifiedTime: '2026-02-02T12:00:00' })
  const render = (excelFileId) => (
    <UserConfigContext.Provider value={{ excelFileId }}>
      <Statistics productsCount={{ all: 0, active: 0 }} />
    </UserConfigContext.Provider>
  )

  await act(async () => root.render(render('first')))
  await act(async () => root.render(render('second')))
  expect(container.textContent).toContain('02-02-26 12:00')
  await act(async () => resolveFirst({ modifiedTime: '2026-01-01T12:00:00' }))
  expect(container.textContent).toContain('02-02-26 12:00')

  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})
