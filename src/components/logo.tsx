export function AarthaMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#101217" />
      <path d="M8 24 L16 8 L24 24" fill="none" stroke="#2F9E8F" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M11.5 18.5 H20.5" stroke="#E8EAEE" strokeWidth="1.6" />
      <path d="M16 13 V8" stroke="#3DBA8A" strokeWidth="1.6" />
    </svg>
  );
}

export function AarthaWordmark() {
  return (
    <div className="flex items-center gap-2">
      <AarthaMark className="size-7" />
      <div className="leading-none">
        <div className="text-sm font-semibold tracking-[0.18em]">AARTHA</div>
        <div className="text-micro tracking-[0.22em] text-muted uppercase">Intelligence</div>
      </div>
    </div>
  );
}
