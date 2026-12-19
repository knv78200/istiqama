import './lib/pwa.ts'
import '@fontsource-variable/lora'
import '@fontsource-variable/plus-jakarta-sans'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { ensureDefaultObjectives } from './db/actions.ts'
import { requestPersistence } from './db/db.ts'
import './index.css'

void requestPersistence()
void ensureDefaultObjectives()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
