interface ProgressBarProps {
  value: number;
  max: number;
  label: string;
  color?: string;
  className?: string;
}

export function ProgressBar({ value, max, label, color, className }: ProgressBarProps) {
  const percent = Math.min(100, Math.max(0, (value / Math.max(1, max)) * 100));
  return (
    <div
      className={className ? `meter ${className}` : "meter"}
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      <span style={{ width: `${percent}%`, background: color }} />
    </div>
  );
}
