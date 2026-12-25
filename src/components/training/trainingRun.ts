import { AvailableDeliveryRun } from '@daloa/types';
import { PRICING_CONFIG, calculateDeliveryFee } from '@daloa/config';

const DISTANCE_KM = 4;
const FEE = calculateDeliveryFee(DISTANCE_KM);
const NET = FEE - Math.round(FEE * PRICING_CONFIG.delivery.driverCommissionRate);

/** Codes de l'exercice, affichés à l'écran. Jamais envoyés au serveur. */
export const TRAINING_CODES = { pickup: '482915', delivery: '730264' } as const;

export const TRAINING_ITEM = '1 × Sac à main';

/**
 * Course d'essai : inventée, elle reste sur le téléphone.
 * Même format qu'une vraie offre pour passer par les mêmes composants.
 */
export const TRAINING_RUN: AvailableDeliveryRun = {
  assignmentId: 'training',
  orderId: 'training',
  pickupLocation: 'Près de la grande mosquée',
  dropoffLocation: 'Portail bleu, après la pharmacie',
  pickupDistrict: 'Commerce',
  dropoffDistrict: 'Tazibouo',
  distanceKm: DISTANCE_KM,
  deliveryPrice: FEE,
  driverFee: NET,
  driverNetGain: NET,
  isPrivate: false,
  sellerName: 'Boutique Exemple',
  buyerName: 'Client Exemple',
  createdAt: '2026-01-01T00:00:00.000Z',
};
