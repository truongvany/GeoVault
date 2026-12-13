/**
 * AuthModal.tsx — On-Demand Glassmorphic Login / Register Modal for the Landing Page.
 * Opens smoothly on top of the current scroll position when clicking "Đăng nhập" or "Đăng ký".
 * Supports Escape key and backdrop click dismissal cleanly.
 */

import { useEffect } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { EmbeddedAuthCard, type AuthCardTab } from './EmbeddedAuthCard';

export interface AuthModalProps {
  open: boolean;
  initialTab: AuthCardTab;
  onClose: () => void;
}

export function AuthModal({ open, initialTab, onClose }: AuthModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Cổng đăng nhập và đăng ký GeoVault"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050403]/80 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[420px]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ đăng nhập"
              className="absolute -top-3 -right-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-amber-400/35 bg-[#120E0B] text-stone-300 shadow-lg transition hover:border-amber-400 hover:bg-stone-900 hover:text-amber-100"
            >
              <X className="h-4 w-4" />
            </button>

            <EmbeddedAuthCard key={initialTab} initialTab={initialTab} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default AuthModal;
