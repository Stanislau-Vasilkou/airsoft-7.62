import dayjs from 'dayjs'

export const formatProductDate = (value: unknown): string => {
  if (value === undefined || value === null || value === '') {
    return '—'
  }
  if (typeof value !== 'string' || !dayjs(value).isValid()) {
    return 'Некорректная дата'
  }
  return dayjs(value).format('DD.MM.YYYY')
}

type DeletionData = {
  deleted?: unknown
  deletedAt?: unknown
  deletionHistory?: unknown
}

export const readDeletionDates = (product: DeletionData) => {
  const dates: string[] = []
  const errors: string[] = []
  const seen = new Set<number>()

  const addDate = (value: unknown, error: string) => {
    if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
      if (!errors.includes(error)) {
        errors.push(error)
      }
      return
    }
    const time = Date.parse(value)
    if (!seen.has(time)) {
      seen.add(time)
      dates.push(value)
    }
  }

  if (product.deletionHistory !== undefined) {
    if (Array.isArray(product.deletionHistory)) {
      product.deletionHistory.forEach((value) =>
        addDate(value, 'Некорректная история удалений товара'),
      )
    } else {
      errors.push('Некорректная история удалений товара')
    }
  }
  if (product.deleted === true && product.deletedAt !== undefined) {
    addDate(product.deletedAt, 'Некорректная дата удаления товара')
  }
  return { dates, errors }
}
