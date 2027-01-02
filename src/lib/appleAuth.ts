import * as AppleAuthentication from 'expo-apple-authentication';
import { supabase } from '@daloa/api';

let lastAppleName = '';

/** Nom reçu d'Apple pendant cette ouverture de l'app, pour préremplir l'inscription. */
export const getAppleName = () => lastAppleName;

/**
 * Connexion Apple (iPhone seulement). Renvoie false si la personne a fermé la fenêtre.
 * Demande que le fournisseur Apple soit activé dans Supabase avec com.daloamarket.delivery.
 */
export async function signInWithApple(): Promise<boolean> {
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
  } catch (err: any) {
    if (err?.code === 'ERR_REQUEST_CANCELED') return false;
    throw err;
  }

  if (!credential.identityToken) throw new Error('Réponse Apple incomplète.');

  // Apple ne donne le nom qu'à la toute première connexion. On le garde avant d'ouvrir
  // la session : l'inscription s'affiche dès qu'elle est ouverte.
  const fullName = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
  lastAppleName = fullName;

  const { error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
  });
  if (error) throw error;

  if (fullName) {
    await supabase.auth.updateUser({ data: { full_name: fullName } }).catch(() => {});
  }
  return true;
}
