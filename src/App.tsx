import React from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { GoogleDataProvider } from './components/GoogleDataProvider/GoogleDataProvider'
import { MainPage } from './components/MainPage'
import { ProductsTable } from './components/ProductsTable'
import { ROUTES } from './constansts'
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
