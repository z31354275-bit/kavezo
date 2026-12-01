import { useEffect, useState } from 'react';

interface TypewriterTextProps {
  phrases: string[];
  typingSpeedMs?: number;
  deletingSpeedMs?: number;
  pauseMs?: number;
  className?: string;
  cursorClassName?: string;
}

export function TypewriterText({
  phrases,
  typingSpeedMs = 68,
  deletingSpeedMs = 38,
  pauseMs = 1900,
  className = '',
  cursorClassName = 'bg-[#B83B14]',
}: TypewriterTextProps) {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [typedText, setTypedText] = useState(phrases[0] ?? '');
  const [isDeleting, setIsDeleting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    if (phrases.length === 0) return;

    if (reducedMotion) {
      setTypedText(phrases[phraseIndex % phrases.length]);
      if (phrases.length <= 1) return;
      const timer = window.setInterval(() => {
        setPhraseIndex((prev) => (prev + 1) % phrases.length);
      }, pauseMs + 900);
      return () => window.clearInterval(timer);
    }

    const target = phrases[phraseIndex % phrases.length];
    const isAtFullWord = !isDeleting && typedText === target;
    const delay = isAtFullWord ? pauseMs : isDeleting ? deletingSpeedMs : typingSpeedMs;

    const timer = window.setTimeout(() => {
      if (isAtFullWord) {
        if (phrases.length > 1) {
          setIsDeleting(true);
        }
      } else if (!isDeleting && typedText.length < target.length) {
        setTypedText(target.slice(0, typedText.length + 1));
      } else if (isDeleting && typedText.length > 0) {
        setTypedText(target.slice(0, typedText.length - 1));
      } else {
        setIsDeleting(false);
        setPhraseIndex((prev) => (prev + 1) % phrases.length);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [phrases, phraseIndex, typedText, isDeleting, reducedMotion, typingSpeedMs, deletingSpeedMs, pauseMs]);

  return (
    <span className={`inline-flex items-baseline ${className}`}>
      <span>{typedText}</span>
      {!reducedMotion && (
        <span
          aria-hidden="true"
          className={`ml-0.5 inline-block h-[1em] w-[2px] translate-y-[0.12em] kavezo-cursor ${cursorClassName}`}
        />
      )}
    </span>
  );
}
