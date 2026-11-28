import { ui } from '../i18n/hi';

export function Banner({ level, text, onClose }: { level: 'danger' | 'info'; text: string; onClose?: () => void }) {
  return (
    <div className={`banner ${level}`} role={level === 'danger' ? 'alert' : 'status'}>
      <span className="banner-icon" aria-hidden>
        {level === 'danger' ? '⚠' : 'ℹ'}
      </span>
      <span className="banner-text">{text}</span>
      {onClose && (
        <button className="banner-close" onClick={onClose}>
          {ui.dismiss}
        </button>
      )}
    </div>
  );
}
