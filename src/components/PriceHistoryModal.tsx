import { Line, LineConfig } from '@ant-design/plots'
import {
  Alert,
  Button,
  DatePicker,
  Empty,
  Flex,
  Modal,
  Segmented,
  Spin,
  Typography,
} from 'antd'
import dayjs, { Dayjs } from 'dayjs'
import React, {
  FC,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Product } from '../models/types'
import { UserConfigContext } from '../providers/UserConfigProvider'
import { userConfigService } from '../services/localStorage-service'
import { invalidatePriceHistory } from '../services/price-history-cache'
import {
  loadPriceHistory,
  PriceHistory,
} from '../services/price-history-service'
import { getProductPrice } from '../utils'
import { readDeletionDates } from '../utils/product-lifecycle'

type Props = {
  product: Product
  onClose: () => void
}

type Currency = 'RUB' | 'BYN'
type DateRange = [Dayjs | null, Dayjs | null] | null

const formatDate = (value: string | number) => {
  const numeric = Number(value)
  return dayjs(Number.isFinite(numeric) ? numeric : value).format('DD.MM.YYYY')
}

export const PriceHistoryModal: FC<Props> = ({ product, onClose }) => {
  const config = useContext(UserConfigContext)
  const [currency, setCurrency] = useState<Currency>('RUB')
  const [range, setRange] = useState<DateRange>(null)
  const [history, setHistory] = useState<PriceHistory | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [progress, setProgress] = useState<[number, number]>([0, 0])
  const [attempt, setAttempt] = useState(0)
  const refreshRequested = useRef(false)
  const refresh = () => {
    refreshRequested.current = true
    setAttempt((value) => value + 1)
  }
  const start = range?.[0]?.startOf('day').valueOf() ?? -Infinity
  const end = range?.[1]?.endOf('day').valueOf() ?? Infinity
  const deletionHistory = useMemo(
    () =>
      readDeletionDates({
        deleted: product.deleted,
        deletedAt: product.deletedAt,
        deletionHistory: product.deletionHistory,
      }),
    [product.deleted, product.deletedAt, product.deletionHistory],
  )

  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      setLoading(true)
      setError('')
      setHistory(null)
      setProgress([0, 0])
      try {
        const folderId = (userConfigService.obtain() || config)
          .googleBackupFolderId
        if (!folderId) {
          throw new Error(
            'Папка резервных копий не найдена. Сначала создайте резервную копию.',
          )
        }
        if (refreshRequested.current) {
          refreshRequested.current = false
          await invalidatePriceHistory(folderId)
        }
        const result = await loadPriceHistory(
          folderId,
          product.id,
          controller.signal,
          (completed, total) => setProgress([completed, total]),
        )
        if (!controller.signal.aborted) {
          setHistory(result)
        }
      } catch (loadError) {
        if (!controller.signal.aborted) {
          console.error('Ошибка загрузки истории цен', loadError)
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Не удалось загрузить резервные копии.',
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }
    void load()
    return () => controller.abort()
  }, [product.id, config, attempt])

  const filteredPoints = useMemo(() => {
    const points = [...(history?.points || [])]
    for (const date of deletionHistory.dates) {
      const deletedTime = Date.parse(date)
      if (
        !points.some(
          (point) =>
            point.event === 'deletion' &&
            Date.parse(point.date) === deletedTime,
        )
      ) {
        points.push({
          fileId: 'current-deletion',
          date,
          rubPrice: 0,
          exchangeRate: null,
          event: 'deletion',
        })
      }
    }
    return points
      .filter((point) => {
        const time = Date.parse(point.date)
        return time >= start && time <= end
      })
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  }, [history, start, end, deletionHistory])

  const chartConfig = useMemo<LineConfig>(() => {
    const tooltip = {
      title: (datum: { dateLabel: string }) => datum.dateLabel,
      items: [
        {
          field: 'price',
          name: `Цена, ${currency}`,
          valueFormatter: (value: number) =>
            new Intl.NumberFormat('ru-RU').format(value),
        },
      ],
    }
    return {
      data: filteredPoints.map((point) => ({
        time: Date.parse(point.date),
        dateLabel: `${dayjs(point.date).format('DD.MM.YYYY HH:mm:ss')}${
          point.event === 'deletion' ? ' — удаление' : ''
        }`,
        price:
          currency === 'RUB'
            ? point.rubPrice
            : getProductPrice(
                String(point.rubPrice),
                point.exchangeRate ?? config.exchangeRate,
              ),
      })),
      xField: 'time',
      yField: 'price',
      height: 380,
      scale: { x: { type: 'time' } },
      axis: {
        x: { title: 'Дата', labelFormatter: formatDate },
        y: { title: `Цена, ${currency}` },
      },
      point: { style: { r: 4 }, tooltip },
      tooltip,
    }
  }, [filteredPoints, currency, config.exchangeRate])

  return (
    <Modal
      title={`История цен: ${product.title}`}
      open
      onCancel={onClose}
      footer={null}
      width={900}
      destroyOnHidden
    >
      <Flex vertical gap={16}>
        <Flex gap={12} wrap="wrap" align="center">
          <DatePicker.RangePicker
            value={range}
            onChange={setRange}
            format="DD.MM.YYYY"
            placeholder={['Начало периода', 'Конец периода']}
          />
          <Segmented<Currency>
            value={currency}
            onChange={setCurrency}
            options={['RUB', 'BYN']}
          />
          <Button onClick={refresh} disabled={loading}>
            Обновить данные
          </Button>
        </Flex>
        <Typography.Text type="secondary">
          Даты цен соответствуют датам резервных копий; нулевая точка также
          показывается на дату удаления. Цена после восстановления появится в
          следующей резервной копии.
        </Typography.Text>
        {loading ? (
          <Flex justify="center" style={{ padding: 48 }}>
            <Spin
              tip={
                progress[1]
                  ? `Загружено ${progress[0]} из ${progress[1]}`
                  : 'Загрузка резервных копий'
              }
            >
              <div style={{ minWidth: 200, height: 48 }} />
            </Spin>
          </Flex>
        ) : (
          <>
            {error && (
              <Alert
                type="error"
                showIcon
                message="Не удалось загрузить историю цен"
                description={error}
                action={<Button onClick={refresh}>Повторить</Button>}
              />
            )}
            {deletionHistory.errors.length > 0 && (
              <Alert
                type="warning"
                showIcon
                message={deletionHistory.errors.join('; ')}
              />
            )}
            {history && history.issues.length > 0 && (
              <Alert
                type={
                  history.issues.length === history.fileCount &&
                  history.points.length === 0
                    ? 'error'
                    : 'warning'
                }
                showIcon
                message={`Проблемы обработки резервных копий: ${history.issues.length}`}
                description={
                  <>
                    {history.issues.slice(0, 5).map((issue, index) => (
                      <div key={`${issue.fileName}-${index}`}>
                        {issue.fileName}: {issue.reason}
                      </div>
                    ))}
                    {history.issues.length > 5 && (
                      <div>Показаны первые 5 ошибок.</div>
                    )}
                    <Button size="small" onClick={refresh}>
                      Повторить загрузку
                    </Button>
                  </>
                }
              />
            )}
            {currency === 'BYN' &&
              filteredPoints.some(
                (point) =>
                  point.event !== 'deletion' && point.exchangeRate === null,
              ) && (
                <Alert
                  type="info"
                  showIcon
                  message="Для старых резервных копий используется текущий курс. Доставка не включена."
                />
              )}
            {filteredPoints.length ? (
              <Line {...chartConfig} />
            ) : !error ? (
              <Empty description="Нет данных о цене товара за выбранный период" />
            ) : null}
          </>
        )}
      </Flex>
    </Modal>
  )
}
