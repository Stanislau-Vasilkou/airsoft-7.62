import React from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { CategoryBrowser } from './components/CategoryBrowser'
import { MainPage } from './components/MainPage'
import { ProductsTable } from './components/ProductsTable'
import { ROUTES } from './constansts'
import { GoogleDataProvider } from './providers/GoogleDataProvider'
import './App.css'

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <GoogleDataProvider>
        <MainPage />
      </GoogleDataProvider>
    ),
    children: [
      {
        path: ROUTES.invalidProducts,
        element: <ProductsTable />,
      },
      {
        path: ROUTES.category,
        element: <CategoryBrowser />,
      },
      {
        index: true,
        element: <ProductsTable />,
      },
      {
        path: ROUTES.products,
        element: <ProductsTable />,
      },
    ],
  },
])
const App = () => {
  return <RouterProvider router={router} />
}

export default App
