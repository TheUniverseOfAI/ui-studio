import { useEffect, useId, useState } from 'react';

type LanguageSwitcherProps = { languages?: string };
type Lang = 'en' | 'es' | 'ar';

/** The words for each language. Add a language here and to the list of languages. */
const TEXT: Record<Lang, { name: string; title: string; total: string; date: string }> = {
  en: { name: 'English', title: 'Your orders this month', total: 'Total', date: 'Last order' },
  es: { name: 'Español', title: 'Tus pedidos de este mes', total: 'Total', date: 'Último pedido' },
  ar: { name: 'العربية', title: 'طلباتك هذا الشهر', total: 'المجموع', date: 'آخر طلب' },
};
const LOCALE: Record<Lang, string> = { en: 'en-US', es: 'es-ES', ar: 'ar-EG' };
const RTL = new Set(['ar']);

/** Switches the page's language: words, number and date formats, and the reading direction (Arabic reads right to left). Sets lang and dir on the page. */
export function LanguageSwitcher({ languages = 'en, es, ar' }: LanguageSwitcherProps) {
  const id = useId();
  const list = languages.split(',').map((l) => l.trim()).filter((l): l is Lang => l in TEXT);
  const [lang, setLang] = useState<Lang>(list[0] ?? 'en');
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = RTL.has(lang) ? 'rtl' : 'ltr';
  }, [lang]);
  const t = TEXT[lang];
  const money = new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency: 'USD' }).format(12480.5);
  const date = new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: 'long' }).format(new Date(2026, 11, 20));
  return (
    <section className="ui-section ui-i18n">
      <div className="ui-container ui-narrow">
        <div className="ui-field ui-lang">
          <label htmlFor={`${id}-lang`}>Language</label>
          <select id={`${id}-lang`} className="ui-input" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            {list.map((l) => (
              <option key={l} value={l} lang={l}>
                {TEXT[l].name}
              </option>
            ))}
          </select>
        </div>
        <div className="ui-card" lang={lang} dir={RTL.has(lang) ? 'rtl' : 'ltr'}>
          <h3>{t.title}</h3>
          <dl className="ui-fields-list">
            <div>
              <dt>{t.total}</dt>
              <dd>{money}</dd>
            </div>
            <div>
              <dt>{t.date}</dt>
              <dd>{date}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
