'use client';

import {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';

import { getRelativeTime } from '@/lib/utils';

const RenderTime = createContext<number | undefined>(undefined);

// Match the server's clock and calendar day until hydration, then use local time.
export function LandingClock({
  at,
  children,
}: {
  at: number;
  children: ReactNode;
}) {
  const [initial, setInitial] = useState<number | undefined>(at);
  useEffect(() => setInitial(undefined), []);
  return <RenderTime.Provider value={initial}>{children}</RenderTime.Provider>;
}

export function useLandingDate() {
  const at = useContext(RenderTime);
  return (date?: string) => (date ? getRelativeTime(date, at) : '');
}
