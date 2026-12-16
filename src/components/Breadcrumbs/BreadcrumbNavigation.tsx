import { Breadcrumb, BreadcrumbProps } from 'antd'
import React, { useContext, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { useCategoryDBStore } from '../../hooks/db/useCategoryDBStore'
import { Category } from '../../models/types'
import { IndexedDbContext } from '../../providers/IndexedDbProvider'
import { flattenCategories } from '../../utils'

export const BreadcrumbNavigation = () => {
  const [items, setItems] = useState<Required<BreadcrumbProps>['items']>([])
  const db = useContext(IndexedDbContext)
  const { pathname } = useLocation()

  const { getCategory } = useCategoryDBStore(db)
  const getCategoryRef = useRef(getCategory)

  useEffect(() => {
    getCategoryRef.current = getCategory
  }, [getCategory])

  useEffect(() => {
    const getItems = async () => {
      const paths = pathname.replace('/', '').split('/')
      const [, parentId, ...restPath] = paths
      const parentCategory = (await getCategoryRef.current(
        parentId,
      )) as Category
      const items = flattenCategories(parentCategory).reduce<
        Required<BreadcrumbProps>['items']
      >((acc, category) => {
        if (
          restPath.includes(category.id) &&
          category.path.includes(restPath[0])
        ) {
          return [...acc, { title: category.title }]
        }
        return acc
      }, [])
      setItems([{ title: parentCategory.title }, ...items])
    }

    if (pathname) {
      getItems()
    }
  }, [pathname, db])

  if (!items.length) {
    return null
  }

  return <Breadcrumb items={items} />
}
