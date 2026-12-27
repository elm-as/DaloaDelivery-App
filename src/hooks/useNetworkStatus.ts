import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

/**
 * Un seul contrôle raté ne veut pas dire « hors ligne » : sur un réseau lent il dépasse
 * souvent son délai. On attend donc que l'échec dure avant d'afficher le message.
 */
const UNREACHABLE_DELAY_MS = 10000;

export type NetworkState = 'online' | 'offline' | 'reconnected';

/**
 * Suit la connexion du téléphone.
 * 'reconnected' dure quelques secondes après le retour du réseau, pour rassurer.
 * isInternetReachable vaut null tant que NetInfo n'a pas vérifié : on ne crie pas « hors ligne » trop tôt.
 */
export function useNetworkStatus(reconnectedMs = 2500): NetworkState {
  const [state, setState] = useState<NetworkState>('online');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    let unreachableTimer: ReturnType<typeof setTimeout> | undefined;

    const goOffline = () => {
      clearTimeout(timer.current);
      setState('offline');
    };

    const unsubscribe = NetInfo.addEventListener((info) => {
      if (info.isConnected === false) {
        clearTimeout(unreachableTimer);
        unreachableTimer = undefined;
        goOffline();
        return;
      }
      // Navigateur : NetInfo interroge le serveur de la page, pas internet. On ne s'y fie pas.
      if (Platform.OS !== 'web' && info.isInternetReachable === false) {
        unreachableTimer ??= setTimeout(goOffline, UNREACHABLE_DELAY_MS);
        return;
      }
      // null : contrôle en cours, on ne change rien tant qu'il n'a pas répondu.
      if (Platform.OS !== 'web' && info.isInternetReachable !== true) return;

      clearTimeout(unreachableTimer);
      unreachableTimer = undefined;
      setState((prev) => {
        if (prev !== 'offline') return prev;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setState('online'), reconnectedMs);
        return 'reconnected';
      });
    });
    return () => {
      unsubscribe();
      clearTimeout(unreachableTimer);
      clearTimeout(timer.current);
    };
  }, [reconnectedMs]);

  return state;
}
