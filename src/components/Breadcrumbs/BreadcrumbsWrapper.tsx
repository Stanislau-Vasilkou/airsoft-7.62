import { useMatch } from 'react-router'
import { ROUTES } from '../../constansts'
import { BreadcrumbNavigation } from './BreadcrumbNavigation'

export const BreadcrumbsWrapper = () => {
  const match = useMatch({
    path: ROUTES.products,
    end: true,
  })

  return match ? <BreadcrumbNavigation /> : null
}
