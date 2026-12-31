// The page being shown: its route, language, English path and route params (src/App.jsx provides it).
import { createContext, useContext } from 'react';

export const PageContext = createContext(null);

/** { route, lang, path, params } for the page being rendered. */
export function usePage() {
  const page = useContext(PageContext);
  if (!page) throw new Error('usePage() is only available inside the app (src/App.jsx).');
  return page;
}
