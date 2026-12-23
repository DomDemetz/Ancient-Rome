import { BrowserRouter } from 'react-router-dom'

export function Providers({ children }: { children: React.ReactNode }) {
  return <BrowserRouter basename={import.meta.env.BASE_URL}>{children}</BrowserRouter>
}
