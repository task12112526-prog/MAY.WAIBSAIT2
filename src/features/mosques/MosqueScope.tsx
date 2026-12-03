import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthProvider';
import { isSupabaseConfigured, requireSupabaseConfig, supabase } from '../../lib/supabase';
import { isLocalDemoEnabled, localDemoList } from '../../services/localDemo';

const storageKey = 'masjid-selected-mosque';

export type MosqueOption = {
  id: string;
  name: string;
  mosque_code?: string;
  registration_number: string | null;
  address?: string | null;
  area_path_en?: string | null;
  area_path_ur?: string | null;
};
type MosqueScopeValue = {
  mosqueId: string;
  mosques: MosqueOption[];
  isLoading: boolean;
  error: Error | null;
  setMosqueId: (id: string) => void;
};

const MosqueScopeContext = createContext<MosqueScopeValue | null>(null);

export function getSelectedMosqueId(): string {
  return typeof window === 'undefined' ? '' : localStorage.getItem(storageKey) ?? '';
}

export function MosqueScopeProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [demo, setDemo] = useState(isLocalDemoEnabled);
  const [selectedId, setSelectedId] = useState(getSelectedMosqueId);
  useEffect(() => {
    const refresh = () => setDemo(isLocalDemoEnabled());
    window.addEventListener('masjid-demo-mode-changed', refresh);
    return () => window.removeEventListener('masjid-demo-mode-changed', refresh);
  }, []);
  const mosquesQuery = useQuery<MosqueOption[]>({
    queryKey: ['mosque-options', demo, session?.user.id],
    queryFn: async () => {
      if (demo) {
        const registeredMosques = localDemoList('mosque_registrations', {
          page: 0, pageSize: 1000, search: '', sortBy: 'name', sortDirection: 'asc', searchFields: [],
        }).rows;
        const areas = localDemoList('administrative_areas', {
          page: 0, pageSize: 1000, search: '', sortBy: 'name_en', sortDirection: 'asc', searchFields: [],
        }).rows;
        const areasById = new Map(areas.map((area) => [String(area.id), area]));
        return registeredMosques.map((mosque) => {
          let current = areasById.get(String(mosque.administrative_area_id ?? ''));
          const seen = new Set<string>();
          const areaPathEn: string[] = [];
          const areaPathUr: string[] = [];
          while (current && !seen.has(String(current.id))) {
            seen.add(String(current.id));
            if (typeof current.name_en === 'string') areaPathEn.unshift(current.name_en);
            if (typeof current.name_ur === 'string' || typeof current.name_en === 'string') {
              areaPathUr.unshift(String(current.name_ur || current.name_en));
            }
            current = current.parent_id ? areasById.get(String(current.parent_id)) : undefined;
          }
          return {
            ...mosque,
            mosque_code: typeof mosque.mosque_code === 'string' && mosque.mosque_code
              ? mosque.mosque_code
              : `DEMO-${String(mosque.id).replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}`,
            area_path_en: areaPathEn.join(' / ') || null,
            area_path_ur: areaPathUr.join(' / ') || null,
          };
        }) as MosqueOption[];
      }
      requireSupabaseConfig();
      const { data, error } = await supabase.rpc('list_mosque_options');
      if (error) throw error;
      return (data ?? []) as MosqueOption[];
    },
    enabled: (Boolean(session) && isSupabaseConfigured) || demo,
  });

  const mosques = mosquesQuery.data ?? [];
  const demoMosqueId = demo ? mosques.find((mosque) => mosque.registration_number === 'DEMO-REG-KHI-001')?.id : undefined;
  const effectiveId = mosques.some((mosque) => mosque.id === selectedId)
    ? selectedId
    : demoMosqueId ?? mosques[0]?.id ?? '';

  useEffect(() => {
    if (effectiveId && effectiveId !== selectedId) setSelectedId(effectiveId);
    if (effectiveId) localStorage.setItem(storageKey, effectiveId);
    else localStorage.removeItem(storageKey);
  }, [effectiveId, selectedId]);

  const value = useMemo<MosqueScopeValue>(() => ({
    mosqueId: effectiveId,
    mosques,
    isLoading: mosquesQuery.isLoading,
    error: mosquesQuery.error instanceof Error ? mosquesQuery.error : null,
    setMosqueId: (id) => {
      if (!mosques.some((mosque) => mosque.id === id)) throw new Error('Choose a registered mosque.');
      setSelectedId(id);
    },
  }), [effectiveId, mosques, mosquesQuery.error, mosquesQuery.isLoading]);

  return <MosqueScopeContext.Provider value={value}>{children}</MosqueScopeContext.Provider>;
}

export function useMosqueScope(): MosqueScopeValue {
  const value = useContext(MosqueScopeContext);
  if (!value) throw new Error('useMosqueScope must be used inside MosqueScopeProvider.');
  return value;
}
