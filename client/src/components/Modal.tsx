import { useEffect } from 'react';
import { X } from 'lucide-react';
export function Modal({ title, eyebrow, children, onClose, className }: { title: string; eyebrow?: string; children: React.ReactNode; onClose: () => void; className?: string }) {
  useEffect(() => { const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', onKey); document.body.style.overflow = 'hidden'; return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; }; }, [onClose]);
  return <div className={`modal-backdrop${className ? ` ${className}` : ''}`} onMouseDown={e => e.target === e.currentTarget && onClose()}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-header"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h2 id="modal-title">{title}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></div>{children}</section></div>;
}
