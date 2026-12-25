import type { ReactNode } from "react";

interface Props {
  wide?: boolean;
  caption: string;
  icon: ReactNode;
  value?: ReactNode;
  sub?: string;
  /** 0..1 severity position; renders a gradient bar + knob when provided */
  severity?: number;
  /** Optional iOS-style SVG visual widget inside the card */
  visual?: ReactNode;
  surface: string;
  /** Optional click handler to open the detailed iOS-style modal */
  onClick?: () => void;
}

export function DetailCard({
  wide,
  caption,
  icon,
  value,
  sub,
  severity,
  visual,
  surface,
  onClick,
}: Props) {
  const interactive = typeof onClick === "function";
  return (
    <div
      className={`card detail-card ${interactive ? "detail-card--interactive" : ""}`}
      data-wide={wide}
      style={{ backgroundColor: surface }}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `Open ${caption} details` : undefined}
      onClick={onClick}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className="card-caption">
        <span className="card-caption-icon">{icon}</span> {caption}
      </div>
      {value !== undefined && <div className="value">{value}</div>}
      {visual && <div className="detail-visual">{visual}</div>}
      {severity !== undefined && (
        <div className="sev-bar">
          <span
            className="sev-knob"
            style={{ left: `${Math.min(100, Math.max(0, severity * 100))}%` }}
          />
        </div>
      )}
      {sub && <div className="sub">{sub}</div>}
    </div>
  );
}
