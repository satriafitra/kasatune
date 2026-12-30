/**
 * One look and one behaviour for everything that pops up:
 *   Sheet          dialog on desktop, bottom sheet on phones
 *   ConfirmDialog  yes/no question (danger tone for deleting)
 *   toast()        short message, optionally with one action (Undo, Try again)
 *   Notice         inline alert inside a form or page
 *   StateMessage   empty / error state of a list or page
 */
import React, { useCallback, useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Info, WifiOff, X } from 'lucide-react';

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------
type Tone = 'primary' | 'neutral' | 'danger';
export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }> = ({ tone = 'neutral', className = '', ...props }) => (
  <button type="button" {...props} className={`btn btn-${tone} k-press ${className}`} />
);

// ---------------------------------------------------------------------------
// Sheet
// ---------------------------------------------------------------------------
const FOCUSABLE = 'button:not(:disabled), a[href], input:not([type="file"]):not(:disabled), textarea, select, [tabindex]:not([tabindex="-1"])';

export const Sheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  /** 'alertdialog' for questions that need an answer. */
  role?: 'dialog' | 'alertdialog';
  describedBy?: string;
  hideHeader?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, role = 'dialog', describedBy, hideHeader = false, className = 'sm:max-w-[460px]', children }) => {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      (panel.querySelector<HTMLElement>('[data-autofocus]') || panel).focus({ preventScroll: true });
    }
    const onKey = (e: KeyboardEvent) => {
      // A menu opened from inside the sheet closes first
      if (document.querySelector('.k-menu')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      } else if (e.key === 'Tab' && panel) {
        const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      before?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center sm:p-4 bg-black/65 k-fade-in" onClick={onClose}>
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`k-sheet sheet-panel w-full max-h-[92dvh] flex flex-col overflow-hidden !outline-none ${className}`}
      >
        <div className="sm:hidden flex justify-center pt-2.5 flex-shrink-0" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-[var(--k-track)]" />
        </div>
        {hideHeader ? (
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
        ) : (
          <div className="flex items-center justify-between px-6 pt-4 sm:pt-6 pb-3 flex-shrink-0">
            <h2 id={titleId} className="t-title">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="icon-btn k-press -mr-2"
              aria-label="Close"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body
  );
};

// ---------------------------------------------------------------------------
// Confirm dialog
// ---------------------------------------------------------------------------
export interface ConfirmRequest {
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}

export const ConfirmDialog: React.FC<{ request: ConfirmRequest | null; onClose: () => void }> = ({ request, onClose }) => {
  const descId = useId();
  if (!request) return null;
  return (
    <Sheet open onClose={onClose} title={request.title} role="alertdialog" describedBy={descId} hideHeader className="sm:max-w-[400px]">
      <div className="px-6 pt-5 sm:pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p className="t-title break-words" aria-hidden="true">
          {request.title}
        </p>
        <div id={descId} className="mt-2 t-note">
          {request.message}
        </div>
        <div className="mt-6 flex gap-2.5">
          <Button className="flex-1" onClick={onClose} data-autofocus>
            Cancel
          </Button>
          <Button
            className="flex-1"
            tone={request.danger ? 'danger' : 'primary'}
            onClick={() => {
              onClose();
              request.onConfirm();
            }}
          >
            {request.confirmLabel}
          </Button>
        </div>
      </div>
    </Sheet>
  );
};

// ---------------------------------------------------------------------------
// Toasts (one at a time: a new message replaces the old one)
// ---------------------------------------------------------------------------
export interface ToastOptions {
  tone?: 'success' | 'info' | 'error' | 'offline';
  action?: { label: string; onClick: () => void };
  /** ms on screen; 0 keeps it until dismissed. */
  duration?: number;
}
interface ToastState extends ToastOptions {
  id: number;
  message: string;
}
let current: ToastState | null = null;
let nextId = 1;
let hideTimer: ReturnType<typeof setTimeout> | undefined;
const toastListeners = new Set<() => void>();

function setToast(next: ToastState | null) {
  clearTimeout(hideTimer);
  current = next;
  toastListeners.forEach((l) => l());
}
export function toast(message: string, options: ToastOptions = {}): number {
  const state: ToastState = { id: nextId++, message, tone: 'success', ...options };
  setToast(state);
  const duration = options.duration ?? (options.action ? 6000 : state.tone === 'error' ? 4500 : 2400);
  if (duration > 0) hideTimer = setTimeout(() => dismissToast(state.id), duration);
  return state.id;
}
export function dismissToast(id?: number) {
  if (current && (id === undefined || current.id === id)) setToast(null);
}

const TOAST_ICONS = { success: CheckCircle2, info: Info, error: AlertCircle, offline: WifiOff };

export const Toaster: React.FC = () => {
  const state = useSyncExternalStore(
    useCallback((l) => {
      toastListeners.add(l);
      return () => {
        toastListeners.delete(l);
      };
    }, []),
    () => current
  );
  const Icon = state ? TOAST_ICONS[state.tone || 'success'] : null;
  const isProblem = state?.tone === 'error' || state?.tone === 'offline';
  return createPortal(
    <div
      className="fixed inset-x-0 bottom-[calc(136px+env(safe-area-inset-bottom))] md:bottom-6 z-[110] flex justify-center px-4 pointer-events-none"
      role={isProblem ? 'alert' : 'status'}
    >
      {state && Icon && (
        <div
          key={state.id}
          className="k-toast pointer-events-auto flex items-center gap-3 min-h-[50px] max-w-[min(460px,100%)] pl-4 pr-2 py-1.5 rounded-[10px] bg-ink text-canvas shadow-[0_18px_40px_-16px_rgba(0,0,0,0.7)]"
        >
          <Icon className={`w-[18px] h-[18px] flex-shrink-0 `} aria-hidden="true" />
          <span className="min-w-0 text-[13px] font-semibold leading-snug line-clamp-2 pr-2">{state.message}</span>
          {state.action && (
            <button
              type="button"
              onClick={() => {
                const run = state.action!.onClick;
                dismissToast(state.id);
                run();
              }}
              className="k-press h-9 px-3 rounded-full text-[13px] font-bold underline underline-offset-4 hover:no-underline flex-shrink-0"
            >
              {state.action.label}
            </button>
          )}
        </div>
      )}
    </div>,
    document.body
  );
};

// ---------------------------------------------------------------------------
// Inline alert + empty / error states
// ---------------------------------------------------------------------------
export const Notice: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div role="alert" className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[var(--k-danger-soft)] text-[13px] leading-relaxed text-[var(--k-ink)] ${className}`}>
    <AlertCircle className="w-4 h-4 mt-[3px] flex-shrink-0 text-[var(--k-danger)]" aria-hidden="true" />
    <span className="min-w-0">{children}</span>
  </div>
);

export const StateMessage: React.FC<{
  title: string;
  message?: React.ReactNode;
  action?: { label: string; onClick: () => void };
  error?: boolean;
  className?: string;
}> = ({ title, message, action, error = false, className = 'py-6' }) => (
  <div className={`${className} flex flex-col items-start max-w-[460px]`} role={error ? 'alert' : undefined}>
    {error && <AlertCircle className="w-6 h-6 mb-3 text-danger" aria-hidden="true" />}
    <p className="t-title break-words max-w-full">{title}</p>
    {message && <p className="mt-2 t-note">{message}</p>}
    {action && (
      <Button tone={error ? 'primary' : 'neutral'} className="mt-5" onClick={action.onClick}>
        {action.label}
      </Button>
    )}
  </div>
);
