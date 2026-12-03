import type { ComponentProps, ReactNode } from 'react';

type AccordionProps = Omit<ComponentProps<'details'>, 'title' | 'children'> & {
  title: ReactNode;
  children: ReactNode;
};

// Native disclosure semantics retain keyboard behavior and hidden-content handling.
export function Accordion({ title, children, className = '', ...props }: AccordionProps) {
  return <details {...props} className={'accordion ' + className}>
    <summary><span className="accordion-label">{title}</span>
      <svg className="accordion-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
        <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </summary>
    {children}
  </details>;
}
