import { SearchOutlined } from '@ant-design/icons'
import { Button, Checkbox, Flex, Input } from 'antd'
import React, { FC, KeyboardEvent, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { QueryParams } from '../models/types'

const SEARCH_DELAY = 300

export const GlobalProductSearch: FC = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [value, setValue] = useState(searchParams.get(QueryParams.SEARCH) || '')
  const [searchByArticle, setSearchByArticle] = useState(
    searchParams.get(QueryParams.SEARCH_BY_ARTICLE) === 'true',
  )
  const timeoutRef = useRef<number | null>(null)

  useEffect(() => {
    setValue(searchParams.get(QueryParams.SEARCH) || '')
    setSearchByArticle(
      searchParams.get(QueryParams.SEARCH_BY_ARTICLE) === 'true',
    )
  }, [searchParams])

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current)
      }
    },
    [],
  )

  const search = () => {
    const searchValue = value.trim()

    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current)
    }

    timeoutRef.current = window.setTimeout(() => {
      const params = new URLSearchParams()
      params.set(QueryParams.SEARCH, searchValue)
      if (searchByArticle) {
        params.set(QueryParams.SEARCH_BY_ARTICLE, 'true')
      }
      navigate(`/?${params.toString()}`)
    }, SEARCH_DELAY)
  }

  const clearSearch = () => {
    setValue('')
    navigate('/products')
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      search()
    }
  }

  return (
    <Flex vertical gap={8} style={{ marginBottom: 20 }}>
      <Flex gap={8}>
        <Input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          onClear={clearSearch}
          placeholder="Глобальный поиск по товарам"
          allowClear
        />
        <Button type="primary" icon={<SearchOutlined />} onClick={search}>
          Найти
        </Button>
      </Flex>
      <Checkbox
        checked={searchByArticle}
        onChange={(event) => setSearchByArticle(event.target.checked)}
        style={{ color: 'var(--ant-color-text)' }}
      >
        Искать только по артикулу
      </Checkbox>
    </Flex>
  )
}
