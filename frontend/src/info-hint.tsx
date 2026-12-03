import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export function InfoHint({ label, children, triggerLabel }: { label: string; children: ReactNode; triggerLabel?: string }) {
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);
  const popup = useRef<HTMLSpanElement>(null);
  const pinned = useRef(false);
  const hovering = useRef(false);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 16, top: 16 });
  const close = () => { pinned.current = false; setOpen(false); };

  useLayoutEffect(() => {
    if (!open) return;
    popup.current?.showPopover();
    const place = () => {
      if (!root.current || !popup.current) return;
      const bounds = root.current.getBoundingClientRect();
      const width = popup.current.offsetWidth, height = popup.current.offsetHeight;
      const top = bounds.top >= height + 24 ? bounds.top - height - 8 : bounds.bottom + 8;
      setPosition({ left: Math.max(16, Math.min(bounds.right - width, innerWidth - width - 16)),
        top: Math.max(16, Math.min(top, innerHeight - height - 16)) });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape, true);
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('keydown', escape, true); };
  }, [open]);

  return <span className="info-hint" ref={root}
    onPointerEnter={(event) => { if (event.pointerType === 'mouse') { hovering.current = true; setOpen(true); } }}
    onPointerLeave={() => { hovering.current = false; if (!pinned.current && !root.current?.contains(document.activeElement)) setOpen(false); }}>
    <button type="button" className={'info-trigger' + (triggerLabel ? ' info-trigger--label' : '')} aria-label={label} aria-expanded={open} aria-controls={id}
      aria-describedby={open ? id : undefined} onFocus={() => setOpen(true)}
      onBlur={() => { if (!pinned.current && !hovering.current) setOpen(false); }}
      onClick={() => { pinned.current = !pinned.current; setOpen(pinned.current); }}>
      {triggerLabel ?? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7v1" strokeLinecap="round" />
      </svg>}
    </button>
    {open && <span id={id} ref={popup} role="tooltip" popover="manual" className="info-popup" style={position}>{children}</span>}
  </span>;
}
