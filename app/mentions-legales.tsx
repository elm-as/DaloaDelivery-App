import { Redirect } from 'expo-router';

export default function DeepLinkMentionsLegales() {
  return <Redirect href={'/legal/legal-notice' as any} />;
}
