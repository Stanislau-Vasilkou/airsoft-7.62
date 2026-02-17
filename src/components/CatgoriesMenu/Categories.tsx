import { Tree, TreeDataNode } from 'antd'
import React, { FC, useContext, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useCategoryDBStore } from '../../hooks/db/useCategoryDBStore'
import { useProductDBStore } from '../../hooks/db/useProductDBStore'
import { Category } from '../../models/types'
import { IndexedDbContext } from '../../providers/IndexedDbProvider'
import { PRODUCTS_STORE_INDEXES } from '../../services/indexedDb-service'
import { ActionButtonsGroup } from './ActionButtonsGroup'
import CategoryActionButtons from './CategoryActionButtons'
import { Statistics } from './Statistics'
import type { TreeProps } from 'antd'

export const Categories: FC = () => {
  const [productsCount, setProductsCount] = useState<{
    all: number
    active: number
  }>({
    all: 0,
    active: 0,
  })
  const [treeData, setTreeData] = useState<TreeDataNode[]>([])
  const [selectedKeys, setSelectedKeys] = useState<string[]>([])

  const db = useContext(IndexedDbContext)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const { getAllCategories } = useCategoryDBStore(db)
  const { countProductsByIndex, countProducts, getAllProducts } =
    useProductDBStore(db)

  const getProductsCount = async () => {
    const countAll = await countProducts()

    const countActive = await getAllProducts()
    setProductsCount({
      all: countAll,
      active: countActive.filter(({ deleted }) => !deleted).length,
    })
  }

  const buildCategoriesTree = async () => {
    const categories = await getAllCategories()
    const categoriesWithCount = await enrichTreeWithCount(categories)

    const tree = createCategoriesTree(categoriesWithCount)

    setTreeData(tree)
  }

  const handleClickMenuItem: TreeProps['onClick'] = async (_, node) => {
    if (node.isLeaf) {
      navigate(node.key as string, { replace: true })
    }
  }

  const handleSelectItem: TreeProps['onCheck'] = async (keys) => {
    setSelectedKeys(keys as string[])
  }

  const enrichTreeWithCount = async (
    categories: Category[],
    isChild = false,
  ): Promise<(Category & { count: number })[]> => {
    return await Promise.all(
      categories.map(async (category) => {
        const count =
          (await countProductsByIndex(
            isChild
              ? PRODUCTS_STORE_INDEXES.PATH_INDEX
              : PRODUCTS_STORE_INDEXES.PARENT_CATEGORY_INDEX,
            isChild ? category.path : category.id,
          )) || 0

        if (category.subCategories?.length) {
          const subCategories = await enrichTreeWithCount(
            category.subCategories,
            true,
          )

          return {
            ...category,
            count: isChild
              ? subCategories.reduce(
                  (res, subCategory) => res + subCategory.count,
                  0,
                )
              : count,
            subCategories,
          }
        }

        return {
          ...category,
          count,
        }
      }),
    )
  }

  const createCategoriesTree = (categories: Category[]): TreeDataNode[] => {
    return categories.map((category) => {
      const { subCategories, count, path } = category
      let children: TreeDataNode[] = []

      if (subCategories.length) {
        children = createCategoriesTree(subCategories)
      }

      return {
        key: path,
        isLeaf: !subCategories.length,
        checkable: Boolean(count),
        title: (
          <CategoryActionButtons
            category={category}
            onChangeDbData={buildCategoriesTree}
          />
        ),
        children,
      }
    })
  }

  useEffect(() => {
    buildCategoriesTree()
  }, [])

  useEffect(() => {
    getProductsCount()
  }, [treeData])

  return (
    <>
      <Statistics productsCount={productsCount} />
      <ActionButtonsGroup
        selectedCategories={selectedKeys}
        onChangeDbData={buildCategoriesTree}
      />
      {treeData.length > 0 && (
        <Tree
          checkable
          showIcon
          onCheck={handleSelectItem}
          onClick={handleClickMenuItem}
          treeData={treeData}
          defaultExpandedKeys={[pathname]}
          checkedKeys={selectedKeys}
        />
      )}
    </>
  )
}
