import { BackupFile, ParserConfig, UserConfig } from '../models/types'
import { isValidExcelColumns } from './excel-config'

const isValidParserConfig = (config: unknown): config is ParserConfig => {
  if (!config || typeof config !== 'object') {
    return false
  }
  const { parserConcurrency, requestIntervalMin, requestIntervalMax } =
    config as ParserConfig
  return (
    Number.isInteger(parserConcurrency) &&
    parserConcurrency >= 1 &&
    Number.isInteger(requestIntervalMin) &&
    requestIntervalMin >= 0 &&
    Number.isInteger(requestIntervalMax) &&
    requestIntervalMax >= requestIntervalMin
  )
}

export const isValidUserConfig = (value: unknown): value is UserConfig => {
  if (!value || typeof value !== 'object' || !isValidParserConfig(value)) {
    return false
  }
  const config = value as Partial<UserConfig>
  return (
    typeof config.exchangeRate === 'number' &&
    Number.isFinite(config.exchangeRate) &&
    config.exchangeRate >= 0 &&
    typeof config.deliveryRate === 'number' &&
    Number.isFinite(config.deliveryRate) &&
    config.deliveryRate >= 0 &&
    typeof config.excelFileId === 'string' &&
    typeof config.excelFileName === 'string' &&
    typeof config.excelSheetName === 'string' &&
    typeof config.googleFolderId === 'string' &&
    typeof config.googleBackupFolderId === 'string' &&
    (config.priceDropPercent === undefined ||
      (typeof config.priceDropPercent === 'number' &&
        Number.isFinite(config.priceDropPercent) &&
        config.priceDropPercent > 0 &&
        config.priceDropPercent < 100)) &&
    (config.priceIncreaseFactor === undefined ||
      (typeof config.priceIncreaseFactor === 'number' &&
        Number.isFinite(config.priceIncreaseFactor) &&
        config.priceIncreaseFactor > 1))
  )
}

export const isValidBackup = (value: unknown): value is BackupFile => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const backup = value as {
    categories?: unknown
    products?: unknown
    excel?: unknown
    parserConfig?: unknown
    exchangeRate?: unknown
    userConfig?: unknown
  }
  const hasUniqueIds = (records: unknown): boolean => {
    if (!Array.isArray(records)) {
      return false
    }
    const ids = new Set<string>()
    for (const record of records) {
      if (
        !record ||
        typeof record !== 'object' ||
        typeof record.id !== 'string' ||
        ids.has(record.id)
      ) {
        return false
      }
      ids.add(record.id)
    }
    return true
  }
  const validProductDates = (records: unknown): boolean => {
    if (!Array.isArray(records)) {
      return false
    }
    const validDate = (date: unknown) =>
      typeof date === 'string' && !Number.isNaN(Date.parse(date))
    return records.every((record) => {
      if (!record || typeof record !== 'object') {
        return false
      }
      const { createdAt, updatedAt, deletedAt, deletionHistory } = record
      return (
        [createdAt, updatedAt, deletedAt].every(
          (date) => date === undefined || validDate(date),
        ) &&
        (deletionHistory === undefined ||
          (Array.isArray(deletionHistory) && deletionHistory.every(validDate)))
      )
    })
  }
  const validExcel =
    backup.excel === undefined ||
    (Array.isArray(backup.excel) &&
      backup.excel.length <= 1 &&
      backup.excel.every(
        (config) =>
          config &&
          typeof config === 'object' &&
          config.id === 'config' &&
          isValidExcelColumns(config.columns),
      ))
  return (
    hasUniqueIds(backup.categories) &&
    hasUniqueIds(backup.products) &&
    validProductDates(backup.products) &&
    validExcel &&
    (backup.exchangeRate === undefined ||
      (typeof backup.exchangeRate === 'number' &&
        Number.isFinite(backup.exchangeRate) &&
        backup.exchangeRate >= 0)) &&
    (backup.parserConfig === undefined ||
      isValidParserConfig(backup.parserConfig)) &&
    (backup.userConfig === undefined || isValidUserConfig(backup.userConfig))
  )
}
