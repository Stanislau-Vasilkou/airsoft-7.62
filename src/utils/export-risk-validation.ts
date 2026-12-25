import { Product } from '../models/types'

export type PriceBaseline = {
  prices: Map<string, number>
  date: string
}

export type ExportRisk = {
  product: Product
  previousPrice: number
  previousDate: string
  reason: string
}

export type PriceComparison = {
  risks: ExportRisk[]
  uncomparedCount: number
}

export const parseRubPrice = (value: string): number | null => {
  const cleaned = value
    .trim()
    .replace(/(?:руб\.?|р\.?|rub|₽)$/i, '')
    .trim()
  if (!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)$/.test(cleaned)) {
    return null
  }
  const amount = Number(cleaned.replace(/[ \u00a0\u202f]/g, ''))
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null
}

export const validateExport = (
  products: Product[],
  baseline: PriceBaseline | null,
  dropPercent: number,
  increaseFactor: number,
): PriceComparison => {
  if (
    !Number.isFinite(dropPercent) ||
    dropPercent <= 0 ||
    dropPercent >= 100 ||
    !Number.isFinite(increaseFactor) ||
    increaseFactor <= 1
  ) {
    throw new Error('Некорректные пороги изменения цены')
  }

  const risks: ExportRisk[] = []
  let uncomparedCount = 0
  for (const product of products) {
    const price = parseRubPrice(product.price)
    const previousPrice = baseline?.prices.get(product.id)
    if (price === null || previousPrice === undefined || !baseline) {
      uncomparedCount += 1
      continue
    }

    let reason: string | null = null
    if (price <= previousPrice * (1 - dropPercent / 100)) {
      reason = `Цена снизилась на ${Math.round((1 - price / previousPrice) * 100)}%`
    } else if (price >= previousPrice * increaseFactor) {
      reason = `Цена выросла в ${(price / previousPrice).toFixed(2)} раза`
    }
    if (reason) {
      risks.push({
        product,
        previousPrice,
        previousDate: baseline.date,
        reason,
      })
    }
  }
  return { risks, uncomparedCount }
}
