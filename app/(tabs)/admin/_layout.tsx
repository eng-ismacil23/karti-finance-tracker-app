import React from 'react';
import { Redirect, Stack, type Href } from 'expo-router';
import { useAuth } from '../../../src/lib/auth';

export default function AdminLayout() {
  const { isAdmin, loading } = useAuth();

  if (!loading && !isAdmin) {
    return <Redirect href={'/(tabs)' as Href} />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
