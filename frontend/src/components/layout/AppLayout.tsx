import { Outlet } from 'react-router-dom'
import { AppShell } from './AppShell'
import { ContentContainer } from './ContentContainer'

export function AppLayout() {
  return (
    <AppShell>
      <ContentContainer>
        <Outlet />
      </ContentContainer>
    </AppShell>
  )
}
