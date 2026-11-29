import { ui } from '../i18n/hi';
import { En } from './captions';

export function Banner({ level, text, en, onClose }: { level: 'danger' | 'info'; text: string; en?: string; onClose?: () => void }) {
  return (
    <div className={`banner ${level}`} role={level === 'danger' ? 'alert' : 'status'}>
      <span className="banner-icon" aria-hidden>
        {level === 'danger' ? '⚠' : 'ℹ'}
      </span>
      <span className="banner-text">
        {text}
        <En block>{en}</En>
      </span>
      {onClose && (
        <button className="banner-close" onClick={onClose}>
          {ui.dismiss}
        </button>
      )}
    </div>
  );
}
