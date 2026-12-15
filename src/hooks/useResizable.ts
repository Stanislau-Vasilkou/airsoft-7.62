import React, { useEffect, useState } from 'react'

type ResizeAxis = 'horizontal' | 'vertical'

type UseResizableOptions = {
  defaultSize: number
  minSize: number
  maxSize: number
  storageKey?: string
  axis?: ResizeAxis
}

const normalizeSize = (size: number, minSize: number, maxSize: number) =>
  Math.min(maxSize, Math.max(minSize, size))

export const useResizable = ({
  defaultSize,
  minSize,
  maxSize,
  storageKey,
  axis = 'horizontal',
}: UseResizableOptions) => {
  const getInitialSize = () => {
    if (!storageKey) {
      return normalizeSize(defaultSize, minSize, maxSize)
    }

    const storedValue = localStorage.getItem(storageKey)
    const storedSize = storedValue ? Number(storedValue) : NaN

    return Number.isFinite(storedSize)
      ? normalizeSize(storedSize, minSize, maxSize)
      : normalizeSize(defaultSize, minSize, maxSize)
  }

  const [size, setSize] = useState(getInitialSize)
  const [isResizing, setIsResizing] = useState(false)

  useEffect(() => {
    if (storageKey) {
      localStorage.setItem(storageKey, String(size))
    }
  }, [size, storageKey])

  useEffect(() => {
    if (!isResizing) {
      return
    }

    const handlePointerMove = (event: PointerEvent) => {
      const position = axis === 'horizontal' ? event.clientX : event.clientY
      setSize(normalizeSize(position, minSize, maxSize))
    }
    const handlePointerEnd = () => setIsResizing(false)

    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerEnd)
    window.addEventListener('pointercancel', handlePointerEnd)

    return () => {
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerEnd)
      window.removeEventListener('pointercancel', handlePointerEnd)
    }
  }, [axis, isResizing, maxSize, minSize])

  const handleResizeStart = (event: React.PointerEvent<HTMLElement>) => {
    event.preventDefault()
    setIsResizing(true)
  }

  return {
    size,
    isResizing,
    handleResizeStart,
    minSize,
    maxSize,
  }
}
