import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { isMuted, setMuted } from '../lib/sound.js';

const COARSE = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

/** Keyboard users see the key to press; touch users get an icon instead. */
export function GameButton({ keyLabel, label, icon, onClick, children }) {
  const Icon = icon;
  return (
    <button type="button" className="game-btn" aria-label={label} onClick={onClick}>
      {COARSE ? <Icon size={16} strokeWidth={1.5} aria-hidden="true" /> : <kbd className="key">{keyLabel}</kbd>}
      <span className="game-btn-text">{children}</span>
    </button>
  );
}

export function SoundButton({ text }) {
  const [muted, setState] = useState(isMuted);
  return (
    <button
      type="button"
      className="game-btn game-btn-icon"
      aria-label={muted ? text.soundOn : text.soundOff}
      aria-pressed={!muted}
      onClick={() => {
        setMuted(!muted);
        setState(!muted);
      }}
    >
      {muted ? <VolumeX size={15} strokeWidth={1.5} /> : <Volume2 size={15} strokeWidth={1.5} />}
    </button>
  );
}
