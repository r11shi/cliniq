// ClinIQ brand mark: a "Q" with a medical cross inside.
export default function BrandMark({ size = 32, className = "" }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role="img" aria-label="ClinIQ">
      <path d="M70 70 L84 84" stroke="#0F7A55" strokeWidth="15" strokeLinecap="round" />
      <circle cx="46" cy="46" r="38" fill="#0F7A55" />
      <rect x="39" y="22" width="14" height="48" rx="6" fill="#fff" />
      <rect x="22" y="39" width="48" height="14" rx="6" fill="#fff" />
    </svg>
  );
}
