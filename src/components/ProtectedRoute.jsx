import React from 'react';
import { useAuth } from '../context/AuthContext';

/**
 * Guards role-specific views so unauthorized or unauthenticated users
 * cannot render protected Patient Directory or Doctor Dashboard content.
 */
export default function ProtectedRoute({ role, children, fallback = null }) {
  const { currentUser } = useAuth();

  if (!currentUser || (role && currentUser.role !== role)) {
    return fallback;
  }

  return <>{children}</>;
}
