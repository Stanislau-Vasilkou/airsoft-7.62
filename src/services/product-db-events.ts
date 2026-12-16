type ProductDbChangeListener = () => void

const listeners = new Set<ProductDbChangeListener>()

export const subscribeToProductDbChanges = (
  listener: ProductDbChangeListener,
) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const notifyProductDbChanged = () => {
  listeners.forEach((listener) => listener())
}
