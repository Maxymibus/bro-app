import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { demoSource } from '../data/demo';
import type { AulaSource, Child } from '../data/types';
import { getLanguage, Language, LANGUAGES, setLanguage as saveLanguage } from '../settings/store';
import { childPalette } from '../theme';
import { toParent } from '../translate/claude';

type ChildFilter = 'all' | string;

type AppState = {
  ready: boolean;
  source: AulaSource;
  language: Language;
  setLanguage: (code: string) => Promise<void>;
  children: Child[];
  childFilter: ChildFilter;
  setChildFilter: (f: ChildFilter) => void;
  colorFor: (childId: string) => { bg: string; fg: string };
  refreshKey: number;
  refresh: () => void;
};

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children: node }: { children: ReactNode }) {
  // Demo data until the Aula sign-in is wired up.
  const [source] = useState<AulaSource>(demoSource);
  const [language, setLang] = useState<Language>(LANGUAGES[0]);
  const [kids, setKids] = useState<Child[]>([]);
  const [childFilter, setChildFilter] = useState<ChildFilter>('all');
  const [ready, setReady] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    (async () => {
      setLang(await getLanguage());
      setKids(await source.children());
      setReady(true);
    })();
  }, [source, refreshKey]);

  const setLanguage = useCallback(async (code: string) => {
    await saveLanguage(code);
    setLang(LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0]);
  }, []);

  const value = useMemo<AppState>(
    () => ({
      ready,
      source,
      language,
      setLanguage,
      children: kids,
      childFilter,
      setChildFilter,
      colorFor: (id) => childPalette[Math.max(0, kids.findIndex((k) => k.id === id)) % childPalette.length],
      refreshKey,
      refresh: () => setRefreshKey((k) => k + 1),
    }),
    [ready, source, language, setLanguage, kids, childFilter, refreshKey],
  );

  return <Ctx.Provider value={value}>{node}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}

// Danish text → the parent's language, with loading and error state.
export function useTranslated(textDanish: string | undefined) {
  const { language } = useApp();
  const [text, setText] = useState<string>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let live = true;
    setText(undefined);
    setError(undefined);
    if (!textDanish) return;
    toParent(textDanish, language.name)
      .then((t) => live && setText(t))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [textDanish, language.name]);

  return { text, error, loading: !!textDanish && !text && !error };
}
