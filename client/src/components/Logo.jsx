function Logo({ light = false, className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-2 font-semibold ${
        light ? "text-white" : "text-slate-900"
      } ${className}`}
    >
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
        <rect
          width="32"
          height="32"
          rx="8"
          className={light ? "fill-white" : "fill-brand-600"}
        />
        <path
          d="M10 16a6 6 0 1 1 6 6"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className={light ? "stroke-brand-700" : "stroke-white"}
        />
      </svg>
      <span className="text-lg tracking-tight">ProofLoop</span>
    </span>
  );
}

export default Logo;
