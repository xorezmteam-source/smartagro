import { createClient } from '@/lib/supabase/server'
import HomeClient from '@/components/HomeClient'

export default async function HomePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let userName = 'Fermer'
  let location = 'Toshkent viloyati'

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, location')
      .eq('id', user.id)
      .single()
    if (profile?.full_name) userName = profile.full_name
    if (profile?.location) location = profile.location
  }

  return <HomeClient userName={userName} location={location} />
}
