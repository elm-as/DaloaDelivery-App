import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * iPhone : deux apps signées par le même compte Apple peuvent partager le trousseau. Sans
 * casier à part, DaloaDelivery ouvrait la session de DaloaMarket (et s'en déconnecter
 * déconnectait l'autre). Android isole déjà chaque app : on n'y touche pas, changer
 * l'option là-bas déconnecterait tous les utilisateurs actuels.
 */
const slug = Constants.expoConfig?.slug;
const STORE_OPTIONS: SecureStore.SecureStoreOptions = Platform.OS === 'ios' && slug ? { keychainService: slug } : {};

/**
 * Adaptateur de stockage persistant chiffré pour Expo SecureStore
 * Compatible avec le protocole de persistance Supabase
 */
export const SecureStorageAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      return await SecureStore.getItemAsync(key, STORE_OPTIONS);
    } catch {
      // Fallback mémoire / localStorage si indisponible
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
      return null;
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    try {
      await SecureStore.setItemAsync(key, value, STORE_OPTIONS);
    } catch {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    }
  },
  removeItem: async (key: string): Promise<void> => {
    try {
      await SecureStore.deleteItemAsync(key, STORE_OPTIONS);
    } catch {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    }
  },
};
