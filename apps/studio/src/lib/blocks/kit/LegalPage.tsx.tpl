type LegalPageProps = { title?: string; updated?: string; company?: string };

const SECTIONS: [string, string, string][] = [
  ['what-we-collect', 'What we collect', 'Your name, email address and the orders you place. We do not collect more than we need to run the service.'],
  ['how-we-use-it', 'How we use it', 'To process orders, send receipts and answer your questions. We never sell your information.'],
  ['who-we-share-it-with', 'Who we share it with', 'Payment and delivery partners, only as far as they need it to do their part.'],
  ['your-rights', 'Your rights', 'You can ask for a copy of your data, correct it, or ask us to delete it at any time.'],
  ['contact', 'Contact', 'Write to us at the address on the Contact page with any question about this policy.'],
];

/** A policy page with a table of contents and a last-updated date. This is placeholder wording: have your own policy written for your business and the laws where you sell. */
export function LegalPage({ title = 'Privacy policy', updated = '2026-12-01', company = 'Acme' }: LegalPageProps) {
  return (
    <article className="ui-section ui-legal">
      <div className="ui-container ui-narrow ui-prose">
        <h1>{title}</h1>
        <p className="ui-muted">
          Last updated <time dateTime={updated}>{new Date(`${updated}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'long' })}</time>. This page explains how {company} handles your information.
        </p>
        <nav aria-label="On this page" className="ui-toc">
          <h2>On this page</h2>
          <ol>
            {SECTIONS.map(([id, name]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(id)?.scrollIntoView();
                  }}
                >
                  {name}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        {SECTIONS.map(([id, name, text]) => (
          <section key={id} id={id} aria-labelledby={`${id}-h`}>
            <h2 id={`${id}-h`}>{name}</h2>
            <p>{text}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
