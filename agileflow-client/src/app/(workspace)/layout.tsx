'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/lib/auth-store';
import { silentRefreshToken } from '@/lib/api-client';
import { disconnectSocket } from '@/lib/socket';

export default function WorkspaceRootLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const [checking, setChecking] = useState(!accessToken);

  useEffect(() => {
    let active = true;

    async function verifySession() {
      if (useAuthStore.getState().accessToken && useAuthStore.getState().user) {
        if (active) setChecking(false);
        return;
      }

      const token = await silentRefreshToken();
      if (!active) return;

      if (!token) {
        disconnectSocket();
        router.replace('/login');
      } else {
        setChecking(false);
      }
    }

    verifySession();
    return () => {
      active = false;
    };
  }, [accessToken, router]);

  if (checking || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        <p className="mt-3 text-xs font-medium">Restoring AgileFlow workspace session...</p>
      </div>
    );
  }

  return <>{children}</>;
}
