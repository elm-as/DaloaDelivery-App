import { Redirect } from 'expo-router';

export default function DeepLinkPrivacy() {
  return <Redirect href={'/legal/privacy' as any} />;
}
