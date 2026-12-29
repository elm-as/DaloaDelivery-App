# DaloaDelivery (app)

L’app des livreurs de Daloa. Android (`com.daloamarket.delivery`) et iOS.

<p>
  <img src="docs/captures/courses.webp" alt="Courses disponibles" width="220">
  <img src="docs/captures/course.webp" alt="Une course" width="220">
  <img src="docs/captures/gains.webp" alt="Gains" width="220">
  <img src="docs/captures/essai.webp" alt="Course d’essai" width="220">
</p>

Captures faites avec des données de démonstration : noms, boutiques et prix sont inventés.

## Ce que fait l'app

- **Courses** : en ligne ou non d'un geste, gain net affiché avant d'accepter, courses groupées et colis express.
- **Remise sûre** : code à 6 chiffres, photo et position à moins de 100 m, au ramassage comme à la livraison.
- **Gains** : solde, historique, retrait sur Mobile Money.
- **Course d'essai** : tout le parcours avec un vendeur et un client inventés, sans compte ni serveur (écran `/training`).
- **Dossier** : pièce d'identité et selfie avant la première course.


## Technique

React Native 0.81, Expo SDK 54, Expo Router 6, TypeScript, React Query 5. Données et comptes sur Supabase. La session est gardée dans le stockage chiffré du téléphone.

```
app         un fichier par écran (l'adresse suit le nom du fichier)
src         composants, contextes et services de l'app
packages    code partagé entre les apps : tarifs, calculs, API, composants
```

`packages` est une copie du dossier du même nom dans le dépôt de travail. Un correctif partagé doit être reporté dans les autres apps.

## Lancer en local

Node.js 20 ou plus et pnpm.

```bash
pnpm install
npx expo start           # puis « a » pour Android, « i » pour iOS
```

Créer un fichier `.env` :

```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
EXPO_PUBLIC_PAYMENT_API_URL=https://api.daloamarket.com
```

Ces valeurs sont lisibles dans l'app installée : uniquement des clés publiques.

## Vérifier et compiler

```bash
npx tsc --noEmit
eas build --profile preview --platform android      # APK de test
eas build --profile production --platform android   # Play Store
eas build --profile production --platform ios       # App Store
```

## Les autres projets

| Projet | Rôle |
|---|---|
| [DaloaMarket-v2](https://github.com/elm-as/DaloaMarket-v2) | Site DaloaMarket et migrations de la base |
| [DaloaMarket-App](https://github.com/elm-as/DaloaMarket-App) | App DaloaMarket (iOS et Android) |
| [DaloaDelivery](https://github.com/elm-as/DaloaDelivery) | Site des livreurs |
| [DaloaDelivery-App](https://github.com/elm-as/DaloaDelivery-App) | App des livreurs (iOS et Android) |
| [DaloaFood](https://github.com/elm-as/DaloaFood) et [DaloaFood-App](https://github.com/elm-as/DaloaFood-App) | Repas des restos et maquis |
| [DaloaPay](https://github.com/elm-as/DaloaPay) | Serveur de paiement et de notifications |

Tous partagent la même base Supabase.

## Licence

Projet propriétaire d'ElmasCore. Tous droits réservés, 2025-2026.
Aucune copie, distribution ou réutilisation sans accord écrit.
