// A hand-drawn "Sina". Placeholder: swap the path for a trace of the real signature.
// pathLength="1" lets CSS draw it with one stroke-dasharray animation.
export default function Signature({ className = '' }) {
  return (
    <svg className={className} width="78" height="36" viewBox="0 0 78 36" fill="none" aria-hidden="true">
      <path
        d="M17 6.5C13.5 2.6 4.6 3.9 5.6 9.6C6.6 15 18.2 14.6 17.2 22.4C16.4 28.8 6.2 30.2 3 25.6C7.4 26.4 14.6 22.6 20.4 17.6C20.6 21.4 19.4 25.4 21.6 25.8C23.8 26.2 26.4 21 28.2 17.8C28.4 21.4 27.4 24.6 28.4 25.6C29.6 22.6 31.4 18.2 34.2 18.2C36.6 18.2 35.2 24.2 37.4 25.8C39.4 26.6 41.6 21.6 44 18.6C41.2 16.6 37.8 21.6 39.6 24.8C41.4 27.6 45 22.4 46.2 18.8C45.6 22.6 46.2 26.2 49 25.4C55 23.6 63.4 18.8 75.4 17.4"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength="1"
        strokeDasharray="1 1"
      />
      <path d="M21.4 11.2L21.9 11.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
