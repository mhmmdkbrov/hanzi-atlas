import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
// Variable fonts: one set of unicode-range slices covers all weights; browsers fetch only the slices they render.
import '@fontsource-variable/noto-sans-sc'
import '@fontsource-variable/noto-serif-sc'
import './index.css'
import { router } from './app/router'

// Apply the saved theme before React renders to avoid a flash of the wrong theme.
document.documentElement.dataset.theme = localStorage.getItem('hanzi-atlas-theme') ?? 'porcelain'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
