import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../shared/fonts'
import '../shared/tokens.css'
import './styles/base.css'
import './styles/hero.css'
import './styles/detail.css'
import './styles/crafts.css'
import './styles/house.css'
import './styles/closing.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
