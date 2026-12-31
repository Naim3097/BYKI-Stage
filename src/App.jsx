// The app: the page for the current path, inside the Layout, with the page context every component
// reads through usePage() (07 §3.2). Pages are loaded before render by the router's preload.
import { useEffect, useMemo } from 'react';
import { useLocation, navigate, localize } from './router/index.jsx';
import { match } from './routes.js';
import { read, readModule } from './lib/modules.js';
import { PageContext } from './lib/page.js';
import { Layout } from './components/Layout.jsx';
import { Lost } from './components/Lost.jsx';

export default function App() {
  const loc = useLocation();
  const m = match(loc.pathname);
  const Page = m.route.page ? read(`page:${m.route.page}`) : Lost;
  const paramsKey = JSON.stringify(m.params);
  const page = useMemo(
    () => ({ route: m.route, lang: m.lang, path: m.path, params: m.params }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [m.route, m.lang, m.path, paramsKey],
  );

  // Old fragment ids a page still answers to: a page module may export aliases such as
  // { care: '/guide#care' } (03 §3.2; ruling C7). After hydration the address is replaced.
  useEffect(() => {
    if (!loc.hash || !m.route.page) return;
    const aliases = readModule(`page:${m.route.page}`)?.aliases;
    const target = aliases?.[decodeURIComponent(loc.hash.slice(1))];
    if (target) navigate(localize(target, m.lang), { replace: true });
  }, [loc.key]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <PageContext.Provider value={page}>
      <Layout>
        <Page />
      </Layout>
    </PageContext.Provider>
  );
}
