import type { MouseEvent } from 'react';

type SkipLinkProps = { label?: string; target?: string };

/** The first thing a keyboard reaches: jumps past the menus to the main content. Put it at the very top of the page. */
export function SkipLink({ label = 'Skip to main content', target = 'main' }: SkipLinkProps) {
  const jump = (e: MouseEvent<HTMLAnchorElement>) => {
    const el = document.getElementById(target) ?? document.querySelector<HTMLElement>('main');
    if (!el) return;
    e.preventDefault();
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus();
    el.scrollIntoView();
  };
  return (
    <a className="ui-skip" href={`#${target}`} onClick={jump}>
      {label}
    </a>
  );
}
