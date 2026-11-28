import { useState } from 'react';
import { ui } from '../i18n/hi';

/** Typed fallback. The same parser and dialogue run on typed text, and it works offline. */
export function TypeInstead({ onSend, onClose, waiting }: { onSend: (t: string) => void; onClose?: () => void; waiting: boolean }) {
  const [text, setText] = useState('');
  const send = () => {
    const t = text.trim();
    if (!t) return;
    onSend(t);
    setText('');
  };
  return (
    <form
      className={`type-box ${waiting ? 'waiting' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      {waiting && <div className="type-hint">{ui.waitingTyped}</div>}
      <textarea
        value={text}
        rows={2}
        lang="hi"
        placeholder={ui.typePlaceholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            send();
          }
        }}
        autoFocus
      />
      <div className="type-actions">
        <button type="submit" className="primary">
          {ui.typeSend}
        </button>
        {onClose && (
          <button type="button" onClick={onClose}>
            {ui.typeClose}
          </button>
        )}
      </div>
    </form>
  );
}
