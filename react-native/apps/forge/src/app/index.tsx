import { Redirect, type Href } from 'expo-router'

// The picker has its own path because Assets' first tab also sits at `/`: from inside
// Assets, going to `/` would stay in Assets.
export default function Index() {
  return <Redirect href={'/apps' as Href} />
}
