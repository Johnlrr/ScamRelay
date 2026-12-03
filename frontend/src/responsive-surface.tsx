import { Accordion } from './accordion';
import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode, type RefObject, type CSSProperties } from 'react';

export function useMobileLayout() {
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 959px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 959px)');
    const update = () => setMobile(query.matches);
    query.addEventListener('change', update);
    update();
    return () => query.removeEventListener('change', update);
  }, []);
  return mobile;
}

type SurfaceProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  busy?: boolean;
  className?: string;
  anchor?: RefObject<HTMLElement | null>;
  onOpenAutoFocus?: ComponentProps<typeof Dialog.Content>['onOpenAutoFocus'];
  onCloseAutoFocus?: ComponentProps<typeof Dialog.Content>['onCloseAutoFocus'];
};

// Portal stays outside #root so Radix hides the background and traps focus.
export function Surface({ open, onOpenChange, title, description, children, footer, busy = false, className = '', anchor,
  onOpenAutoFocus, onCloseAutoFocus }: SurfaceProps) {
  const mobile = useMobileLayout();
  const [position, setPosition] = useState<CSSProperties>({});
  const returnFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (open && document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
  }, [open]);
  useLayoutEffect(() => {
    const frame = anchor?.current;
    if (!frame || !open || mobile) return;
    const update = () => {
      const bounds = frame.getBoundingClientRect();
      setPosition({ '--frame-left': bounds.left + 'px', '--frame-width': bounds.width + 'px',
        '--frame-bottom': Math.max(12, innerHeight - Math.min(bounds.bottom, innerHeight - 12)) + 'px' } as CSSProperties);
    };
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    update();
    return () => { observer.disconnect(); window.removeEventListener('resize', update); window.removeEventListener('scroll', update, true); };
  }, [anchor, mobile, open]);

  return <Dialog.Root open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className={'dialog-content surface-dialog ' + (anchor ? 'wallet-dialog ' : '') + className}
        style={mobile ? undefined : position} onOpenAutoFocus={onOpenAutoFocus} onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          if (!event.defaultPrevented) {
            event.preventDefault();
            const active = document.activeElement;
            if (active instanceof HTMLElement && active !== document.body && active.isConnected && active.checkVisibility() && !active.closest('[role="dialog"]')) return;
            const origin = returnFocus.current;
            const target = origin && origin !== document.body && origin.isConnected && origin.checkVisibility()
              ? origin : Array.from(document.querySelectorAll<HTMLElement>('main h1, main')).find((node) => node.checkVisibility());
            target?.focus({ preventScroll: true });
          }
        }}
        onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }}
        onPointerDownOutside={(event) => { if (busy) event.preventDefault(); }}>
        <div className="surface-heading"><Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close className="text-button surface-close" type="button" aria-label="Đóng" disabled={busy}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </Dialog.Close></div>
        {description ? <Dialog.Description className="surface-description">{description}</Dialog.Description> : <Dialog.Description className="sr-only">{title}</Dialog.Description>}
        <div className="surface-body stack">{children}</div>
        {footer && <div className="surface-footer">{footer}</div>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

// Only one instance of the content is mounted; controllers own all draft values.
export function ResponsiveDetail({ title, trigger = title, children, footer, className = '', busy = false, open, onOpenChange, inline = false, desktopDisclosure = false, triggerClassName = '', dialog = false }: {
  title: string; trigger?: string; children: ReactNode; className?: string; busy?: boolean;
  footer?: ReactNode;
  open?: boolean; onOpenChange?: (open: boolean) => void;
  inline?: boolean;
  desktopDisclosure?: boolean;
  triggerClassName?: string;
  dialog?: boolean;
}) {
  const mobile = useMobileLayout();
  const [localOpen, setLocalOpen] = useState(false);
  const change = onOpenChange ?? setLocalOpen;
  return (mobile || dialog) && !inline ? <>
    <button className={'button secondary detail-trigger ' + triggerClassName} aria-label={trigger} aria-expanded={open ?? localOpen} aria-haspopup="dialog" type="button" onClick={() => change(true)}>{trigger}</button>
    <Surface title={title} open={open ?? localOpen} onOpenChange={change} busy={busy} className={className} footer={footer}>{children}</Surface>
  </> : desktopDisclosure ? <Accordion className={className} title={<>{trigger}</>}><div className="stack">{children}</div>{footer}</Accordion> : <div className={className}>{children}{footer}</div>;
}
