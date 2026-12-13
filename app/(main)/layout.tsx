import { createClient } from '@/lib/supabase/server'
import TopBar from '@/components/TopBar'
import BotNav from '@/components/BotNav'
import Toast from '@/components/Toast'
import LocationDetector from '@/components/LocationDetector'

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return (
      <>
        {children}
        <Toast />
      </>
    )
  }

  let userName = 'Fermer'
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .single()
  if (profile?.full_name) userName = profile.full_name

  return (
    <div className="app-shell">
      <TopBar userName={userName} />
      {children}
      <BotNav />
      <Toast />
      <LocationDetector />
    </div>
  )
}
