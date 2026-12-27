import React from 'react';
import { Redirect } from 'expo-router';
import { useDriverAuth } from '../src/context/DriverAuthContext';
import { DriverBannedScreen } from '../src/components/system/BannedScreen';

export default function DriverBannedRoute() {
  const { profile, driverProfile, isLoading } = useDriverAuth();
  const isBanned = Boolean(profile?.banned || (profile as any)?.is_banned || (driverProfile as any)?.is_banned);

  // Si le coursier n'est plus suspendu, redirection vers les onglets
  if (!isLoading && !isBanned) return <Redirect href="/(tabs)" />;

  return <DriverBannedScreen />;
}
