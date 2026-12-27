import { Redirect } from 'expo-router';

export default function DeepLinkHelp() {
  return <Redirect href={'/legal/help' as any} />;
}
