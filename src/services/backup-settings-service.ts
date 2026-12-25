import { IDBPDatabase } from 'idb'
import { MIME_TYPES } from '../constansts'
import { UserConfig } from '../models/types'
import { isValidBackup, isValidUserConfig } from '../utils/backup-validation'
import {
  getDriveFileById,
  getLastModifiedFileInFolder,
  updateFileInDrive,
} from './api/google-drive-service'
import { AppDatabase, EXCEL_STORE_NAME } from './indexedDb-service'
import { authStore } from './localStorage-service'
import { invalidateBackupFile } from './price-history-cache'

let pendingBackup: Promise<void> = Promise.resolve()

export const queueBackupOperation = <T>(operation: () => Promise<T>) => {
  const result = pendingBackup.then(() =>
    typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('airsoft-backup', operation)
      : operation(),
  )
  pendingBackup = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

export type BackupSettingsResult = 'saved' | 'no-backup' | 'unauthorized'

export const syncBackupSettings = (
  db: IDBPDatabase<AppDatabase>,
  config: UserConfig | null,
): Promise<BackupSettingsResult> =>
  queueBackupOperation(async () => {
    if (!config || !config.googleBackupFolderId) {
      return 'no-backup'
    }
    if (!isValidUserConfig(config)) {
      throw new Error('Некорректные настройки приложения')
    }
    if (!authStore.obtain()) {
      return 'unauthorized'
    }
    const fileId = await getLastModifiedFileInFolder(
      config.googleBackupFolderId,
    )
    if (!fileId) {
      return 'no-backup'
    }
    const content = await getDriveFileById(fileId)
    const backup: unknown =
      typeof content === 'string' ? JSON.parse(content) : content
    if (!isValidBackup(backup)) {
      throw new Error('Некорректный резервный файл')
    }

    const excel = await db.getAll(EXCEL_STORE_NAME)
    const updated = {
      ...backup,
      excel,
      parserConfig: {
        parserConcurrency: config.parserConcurrency,
        requestIntervalMin: config.requestIntervalMin,
        requestIntervalMax: config.requestIntervalMax,
      },
      userConfig: config,
    }
    if (!isValidBackup(updated)) {
      throw new Error('Некорректные настройки для резервного копирования')
    }
    await updateFileInDrive(fileId, JSON.stringify(updated), MIME_TYPES.json)
    await invalidateBackupFile(config.googleBackupFolderId, fileId)
    return 'saved'
  })
