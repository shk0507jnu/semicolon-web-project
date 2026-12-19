import { useLayoutEffect, useRef } from 'react';

// showModal makes the rest of the document inert. Keep Tab inside the dialog
// even at the browser chrome boundary, including when the content changes.
function wrapFocus(event) {
  if (event.key !== 'Tab' || event.defaultPrevented) return;
  const dialog = event.currentTarget;
  const controls = [...dialog.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')]
    .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') &&
      el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
  const first = controls[0];
  const last = controls.at(-1);
  if (!controls.includes(event.target) || event.target === (event.shiftKey ? first : last)) {
    event.preventDefault();
    ((event.shiftKey ? last : first) ?? dialog).focus();
  }
}

export default function ModalLayer({ children, onDismiss, busy = false, className = '', ...props }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog {...props} ref={ref} className={`modal-layer ${className}`} aria-modal="true"
      onKeyDown={wrapFocus}
      onCancel={event => { event.preventDefault(); if (!busy) onDismiss(); }}
      onClick={event => { if (event.target === event.currentTarget && !busy) onDismiss(); }}>
      {children}
    </dialog>
  );
}
