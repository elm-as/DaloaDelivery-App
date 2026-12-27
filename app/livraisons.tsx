import { Redirect } from 'expo-router';

export default function DeepLinkLivraisons() {
  return <Redirect href={'/(tabs)/history' as any} />;
}
