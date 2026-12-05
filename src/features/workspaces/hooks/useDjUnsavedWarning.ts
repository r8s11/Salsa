import { useEffect } from 'react';

export function useDjUnsavedWarning(dirty:boolean, message='Leave without saving your DJ profile changes?') {
  useEffect(() => {
    if (!dirty) return;
    const unload = (event:BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    const leave = (event:MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest('a[href]');
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const dest = new URL(link.href);
      if (dest.pathname === location.pathname && dest.origin === location.origin && dest.search === location.search) return;
      if (!window.confirm(message)) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', leave, true);
    return () => { window.removeEventListener('beforeunload',unload); document.removeEventListener('click',leave,true); };
  }, [dirty, message]);
}
