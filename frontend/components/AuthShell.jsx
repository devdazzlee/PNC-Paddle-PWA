'use client';
import { AuthProvider } from './AuthProvider';
import PwaManager from './PwaManager';

export default function AuthShell({ children }) {
  return (
    <AuthProvider>
      {children}
      <PwaManager />
    </AuthProvider>
  );
}
