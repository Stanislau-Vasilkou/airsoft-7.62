import { Flex, Tree, TreeDataNode } from 'antd'
import React, {
  FC,
  memo,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useCategoryDBStore } from '../../hooks/db/useCategoryDBStore'
import { useProductDBStore } from '../../hooks/db/useProductDBStore'
import { Category, Product } from '../../models/types'
import { IndexedDbContext } from '../../providers/IndexedDbProvider'
import { ActionButtonsGroup } from './ActionButtonsGroup'
import CategoryActionButtons from './CategoryActionButtons'
import type { Key } from 'react'

const enrichCategoriesWithCounts = (
  categories: Category[],
  products: Product[],
  isChild = false,
): Category[] =>
  categories.map((category) => {
    const categoryProducts = products.filter((product) =>
      isChild
        ? product.path === category.path
        : product.parentCategory === category.id,
    )
    const counts = {
      all: categoryProducts.length,
      active: categoryProducts.filter(
        ({ deleted, price }) => !deleted && Boolean(price),
      ).length,
      deleted: categoryProducts.filter(({ deleted }) => deleted).length,
    }

    if (!category.subCategories?.length) {
      return {
        ...category,
        counts,
      }
    }

    const subCategories = enrichCategoriesWithCounts(
      category.subCategories,
      products,
      true,
    )

    return {
      ...category,
      counts: isChild
        ? {
            all: subCategories.reduce(
              (result, subCategory) => result + (subCategory.counts?.all ?? 0),
              0,
            ),
            active: subCategories.reduce(
              (result, subCategory) =>
                result + (subCategory.counts?.active ?? 0),
              0,
            ),
            deleted: subCategories.reduce(
              (result, subCategory) =>
                result + (subCategory.counts?.deleted ?? 0),
              0,
            ),
          }
        : counts,
      subCategories,
    }
  })

const createCategoriesTree = (
  categories: Category[],
  onChangeDbData: () => void,
): TreeDataNode[] =>
  categories.map((category) => ({
    key: category.path,
    isLeaf: !category.subCategories.length,
    checkable: Boolean(category.counts?.all),
    title: (
      <CategoryActionButtons
        category={category}
        onChangeDbData={onChangeDbData}
      />
    ),
    children: createCategoriesTree(category.subCategories, onChangeDbData),
  }))

const CategoriesComponent: FC = () => {
  const [treeData, setTreeData] = useState<TreeDataNode[]>([])
  const [selectedKeys, setSelectedKeys] = useState<string[]>([])

  const db = useContext(IndexedDbContext)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const categoryStore = useCategoryDBStore(db)
  const productStore = useProductDBStore(db)
  const categoryStoreRef = useRef(categoryStore)
  const productStoreRef = useRef(productStore)
  const buildCategoriesTreeRef = useRef<() => Promise<void>>(() =>
    Promise.resolve(),
  )

  useEffect(() => {
    categoryStoreRef.current = categoryStore
    productStoreRef.current = productStore
  }, [categoryStore, productStore])

  const handleChangeDbData = useCallback(() => {
    void buildCategoriesTreeRef.current()
  }, [])

  const buildCategoriesTree = useCallback(async () => {
    const [{ getAllCategories }, { getAllProducts }] = [
      categoryStoreRef.current,
      productStoreRef.current,
    ]
    const [categories, products] = await Promise.all([
      getAllCategories(),
      getAllProducts(),
    ])
    const categoriesWithCount = enrichCategoriesWithCounts(categories, products)

    setTreeData(createCategoriesTree(categoriesWithCount, handleChangeDbData))
  }, [handleChangeDbData])

  const handleClickMenuItem = useCallback<
    NonNullable<React.ComponentProps<typeof Tree>['onClick']>
  >(
    (_, node) => {
      navigate(String(node.key), { replace: true })
    },
    [navigate],
  )

  const handleSelectItem = useCallback(
    (checked: Key[] | { checked: Key[]; halfChecked: Key[] }) => {
      const checkedKeys = Array.isArray(checked) ? checked : checked.checked
      setSelectedKeys(checkedKeys.map(String))
    },
    [],
  )

  useEffect(() => {
    buildCategoriesTreeRef.current = buildCategoriesTree
  }, [buildCategoriesTree])

  useEffect(() => {
    buildCategoriesTree()
  }, [buildCategoriesTree])

  return (
    <Flex
      gap={8}
      vertical
      style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}
    >
      <div style={{ flexShrink: 0 }}>
        <ActionButtonsGroup
          selectedCategories={selectedKeys}
          onChangeDbData={buildCategoriesTree}
        />
      </div>
      {treeData.length > 0 && (
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            background: 'transparent',
            border: '1px solid rgba(255, 255, 255, 0.35)',
            borderRadius: 8,
            marginTop: 8,
            padding: '8px 0',
          }}
        >
          <Tree
            checkable
            showIcon
            onCheck={handleSelectItem}
            onClick={handleClickMenuItem}
            treeData={treeData}
            defaultExpandedKeys={[pathname]}
            checkedKeys={selectedKeys}
          />
        </div>
      )}
    </Flex>
  )
}

export const Categories = memo(CategoriesComponent)
