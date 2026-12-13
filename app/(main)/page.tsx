import { createClient } from '@/lib/supabase/server'
import HomeClient from '@/components/HomeClient'
import CinematicShowcase from '@/components/CinematicShowcase'

export default async function HomePage() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return <CinematicShowcase />
  }

  let userName = 'Fermer'
  let location = 'Toshkent viloyati'

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, location')
    .eq('id', user.id)
    .single()
  if (profile?.full_name) userName = profile.full_name
  if (profile?.location) location = profile.location

  return <HomeClient userName={userName} location={location} />
}
