import { Redirect } from 'expo-router';

export default function DeepLinkCommandes() {
  return <Redirect href={'/(tabs)/history' as any} />;
}
