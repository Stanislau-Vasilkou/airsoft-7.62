import { Breadcrumb, BreadcrumbProps } from 'antd'
import React, { useContext, useEffect, useState } from 'react'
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

  const getItems = async (pathname: string) => {
    const paths = pathname.replace('/', '').split('/')
    const [, parentId, ...restPath] = paths
    const parentCategory = (await getCategory(parentId)) as Category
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

  useEffect(() => {
    if (pathname) {
      getItems(pathname)
    }
  }, [pathname])

  if (!items.length) {
    return null
  }

  return <Breadcrumb items={items} />
}
