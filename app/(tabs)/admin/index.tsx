import React from 'react';
import { Redirect, type Href } from 'expo-router';

export default function AdminIndex() {
  return <Redirect href={'/(tabs)/admin/users' as Href} />;
}
