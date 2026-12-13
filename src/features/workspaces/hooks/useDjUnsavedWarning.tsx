import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import AdminConfirmDialog from "../../admin/components/common/AdminConfirmDialog";

type PendingLeave = { url: string; trigger: HTMLElement | null };

/**
 * Warns before leaving with unsaved changes. Link clicks are intercepted and
 * confirmed with the shared in-app dialog (session 31, contained approach —
 * no data-router migration); browser back/forward and tab close keep the
 * native behavior (beforeunload). Returns the dialog node; render it.
 */
export function useDjUnsavedWarning(dirty: boolean, message = 'Leave without saving your DJ profile changes?'): ReactNode {
  const [pending, setPending] = useState<PendingLeave | null>(null);
  const pendingRef = useRef<PendingLeave | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    const leave = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest('a[href]');
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const dest = new URL(link.href);
      if (dest.pathname === location.pathname && dest.origin === location.origin && dest.search === location.search) return;
      event.preventDefault();
      event.stopPropagation();
      const next = { url: link.href, trigger: link };
      pendingRef.current = next;
      setPending(next);
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', leave, true);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', leave, true); };
  }, [dirty]);

  if (!pending) return null;

  const cancel = () => {
    const trigger = pendingRef.current?.trigger;
    pendingRef.current = null;
    setPending(null);
    trigger?.focus();
  };
  const confirm = () => {
    const url = pendingRef.current?.url;
    pendingRef.current = null;
    setPending(null);
    if (!url) return;
    const dest = new URL(url);
    if (dest.origin === location.origin) navigate(`${dest.pathname}${dest.search}${dest.hash}`);
    else window.location.assign(url);
  };

  return (
    <AdminConfirmDialog
      title="Unsaved changes"
      body={message}
      confirmLabel="Leave"
      cancelLabel="Stay"
      tone="neutral"
      initialFocus="cancel"
      isBusy={false}
      onConfirm={confirm}
      onCancel={cancel}
    />
  );
}
