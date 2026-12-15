/**
 * T20+ — AuthModal.tsx
 * Chamfered Obsidian Split-Panel AAA Game Portal Modal for Login & Registration.
 * Opens smoothly on top of the Landing Page with Escape / backdrop dismissal.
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040302]/84 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[780px]"
          >
            {/* Integrated Top-Right Carved Obsidian Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ đăng nhập"
              className="btn-press absolute top-3.5 right-3.5 z-30 inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#D4A359]/30 bg-[#14100B]/92 text-[#C8B9A6] shadow-md transition hover:border-[#F5C563] hover:text-[#FEF6E4]"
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
