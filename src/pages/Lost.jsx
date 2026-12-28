import { Button, Label, Statement } from '../components/kit.jsx';
import { useLocale, usePage } from '../i18n.jsx';

export default function Lost() {
  const { c } = useLocale();
  const t = c.lost;
  usePage(t.meta, { index: false });

  return (
    <section className="lost">
      <div className="wrap">
        <Label>{t.label}</Label>
        <p className="numeral" aria-hidden="true"><span className="numeral__n">404</span></p>
        <Statement as="h1" point={t.h} />
        <p className="lead">{t.text}</p>
        <div className="actions">
          <Button to="/">{t.home}</Button>
          <Button to="/guide" kind="glass">{t.guide}</Button>
        </div>
      </div>
    </section>
  );
}
