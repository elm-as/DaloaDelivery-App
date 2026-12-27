import { Redirect } from 'expo-router';

export default function DeepLinkTerms() {
  return <Redirect href={'/legal/terms' as any} />;
}
