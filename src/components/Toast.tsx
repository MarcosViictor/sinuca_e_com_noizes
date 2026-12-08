import { Icon } from './Icon';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'capote';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isError = toast.tone === 'error';
  const isCapote = toast.tone === 'capote';

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={onDismiss}
      className={`fixed top-gutter-md left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-sm rounded-full px-gutter-lg py-gutter-sm flex items-center justify-between gap-gutter-sm shadow-lg cursor-pointer transition-all duration-surface-enter ${
        isError || isCapote
          ? 'bg-light-secondary text-light-on-secondary dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
          : 'bg-light-inverse-surface text-light-inverse-on-surface dark:bg-dark-inverse-surface dark:text-dark-inverse-on-surface'
      }`}
    >
      <span className="font-label text-label-md">{toast.text}</span>
      <Icon
        name={
          isError
            ? 'error'
            : isCapote
              ? 'local_fire_department'
              : 'check_circle'
        }
        filled
        className={
          isError || isCapote
            ? 'text-light-on-secondary dark:text-dark-on-secondary-container'
            : 'text-light-inverse-primary dark:text-dark-inverse-primary'
        }
      />
    </div>
  );
}
