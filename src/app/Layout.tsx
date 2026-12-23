import { Outlet } from 'react-router-dom'

export function Layout() {
  return (
    <div className="min-h-dvh bg-porphyry-deep text-ivory">
      <Outlet />
    </div>
  )
}
