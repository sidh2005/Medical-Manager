interface RedFlagsTabProps {
  flags: string[];
}

export function RedFlagsTab({ flags }: RedFlagsTabProps) {
  if (flags.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-6 text-center">
        No red flags identified.
      </p>
    );
  }

  return (
    <div className="rounded-lg p-6" style={{ backgroundColor: "hsl(var(--destructive) / 0.05)" }}>
      <ul className="space-y-3">
        {flags.map((flag, i) => (
          <li key={i} className="flex items-start gap-3">
            <span className="text-base leading-6 shrink-0" role="img" aria-label="red flag">🚩</span>
            <span className="text-sm font-semibold text-foreground leading-relaxed">
              {flag}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
