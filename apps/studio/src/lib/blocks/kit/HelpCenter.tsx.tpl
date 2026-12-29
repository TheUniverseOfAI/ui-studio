import { useState } from 'react';

type HelpCenterProps = { heading?: string; articles?: string };

/** "Getting started|How do I invite my team?|Open Team, then Invite people." into topics and answers. */
const parse = (articles: string) =>
  articles
    .split(';')
    .map((a) => a.split('|').map((s) => s.trim()))
    .filter(([t, q, a]) => t && q && a)
    .map(([topic, question, answer]) => ({ topic, question, answer }));

/** Answers people can find on their own: search, topics, articles that open in place, and a way to reach a person. Each article is "topic|question|answer", separated by semicolons. */
export function HelpCenter({ heading = 'How can we help?', articles = 'Getting started|How do I invite my team?|Open Team, then Invite people, and enter their email.; Getting started|Can I import my products?|Yes. Go to Products, Import, and pick a CSV file.; Billing|How do I change my plan?|Open Settings, Billing, then Change plan. The new price starts next month.; Billing|Where are my invoices?|Settings, Billing lists every invoice with a download link.; Account|How do I turn on two-step sign-in?|Open Settings, Security, then Turn on, and follow the steps.' }: HelpCenterProps) {
  const all = parse(articles);
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('');
  const topics = [...new Set(all.map((a) => a.topic))];
  const shown = all.filter((a) => (!topic || a.topic === topic) && `${a.question} ${a.answer}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <section className="ui-section ui-help">
      <div className="ui-container ui-narrow">
        <h2 className="ui-section-title ui-center">{heading}</h2>
        <input className="ui-input ui-help-search" type="search" aria-label="Search help articles" placeholder="Search, like invoices or invite" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="ui-seg" role="group" aria-label="Topics">
          <button type="button" className="ui-seg-btn" aria-pressed={!topic} onClick={() => setTopic('')}>
            All topics
          </button>
          {topics.map((t) => (
            <button key={t} type="button" className="ui-seg-btn" aria-pressed={topic === t} onClick={() => setTopic(t)}>
              {t}
            </button>
          ))}
        </div>
        <p className="ui-sr-only" role="status">
          {shown.length} articles
        </p>
        <div className="ui-faq">
          {shown.map((a) => (
            <details key={a.question} className="ui-faq-item">
              <summary>{a.question}</summary>
              <p>{a.answer}</p>
            </details>
          ))}
        </div>
        {shown.length === 0 ? <p className="ui-muted">No articles match. Try another word.</p> : null}
        <div className="ui-card ui-help-contact">
          <h3>Still stuck?</h3>
          <p>A person on our team answers within one working day.</p>
          <a className="ui-btn ui-btn-primary" href="__HREF:support__">
            Contact support
          </a>
        </div>
      </div>
    </section>
  );
}
