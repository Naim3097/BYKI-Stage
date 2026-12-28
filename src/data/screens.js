// The app's own screens (tools/import_assets.py brings them from the app's picture tests).
// Each language shows the app in that language. What each screen shows, in words, is in src/content, under screens.
import { useLocale } from '../i18n.jsx';
import home from '../assets/screens/home.webp';
import checking from '../assets/screens/checking.webp';
import results from '../assets/screens/results.webp';
import resultsOpen from '../assets/screens/results-open.webp';
import resultsFault from '../assets/screens/results-fault.webp';
import code from '../assets/screens/code.webp';
import live from '../assets/screens/live.webp';
import reading from '../assets/screens/reading.webp';
import drive from '../assets/screens/drive.webp';
import service from '../assets/screens/service.webp';
import history from '../assets/screens/history.webp';
import readiness from '../assets/screens/readiness.webp';
import freeze from '../assets/screens/freeze.webp';
import settings from '../assets/screens/settings.webp';
import msHome from '../assets/screens/ms-home.webp';
import msChecking from '../assets/screens/ms-checking.webp';
import msResults from '../assets/screens/ms-results.webp';
import msResultsOpen from '../assets/screens/ms-results-open.webp';
import msResultsFault from '../assets/screens/ms-results-fault.webp';
import msCode from '../assets/screens/ms-code.webp';
import msLive from '../assets/screens/ms-live.webp';
import msReading from '../assets/screens/ms-reading.webp';
import msDrive from '../assets/screens/ms-drive.webp';
import msService from '../assets/screens/ms-service.webp';
import msHistory from '../assets/screens/ms-history.webp';
import msReadiness from '../assets/screens/ms-readiness.webp';
import msFreeze from '../assets/screens/ms-freeze.webp';
import msSettings from '../assets/screens/ms-settings.webp';

const sets = {
  en: {
    home, checking, results, resultsOpen, resultsFault, code, live, reading, drive, service, history, readiness, freeze, settings,
    // The app in the other language, for the part of a page about languages.
    otherHome: msHome,
    otherResults: msResults,
  },
  ms: {
    home: msHome,
    checking: msChecking,
    results: msResults,
    resultsOpen: msResultsOpen,
    resultsFault: msResultsFault,
    code: msCode,
    live: msLive,
    reading: msReading,
    drive: msDrive,
    service: msService,
    history: msHistory,
    readiness: msReadiness,
    freeze: msFreeze,
    settings: msSettings,
    otherHome: home,
    otherResults: results,
  },
};

/** shot('home') gives the picture and its description, in the reader's language. */
export function useShot() {
  const { lang, c } = useLocale();
  return (name) => ({ src: sets[lang][name], alt: c.screens[name] });
}
