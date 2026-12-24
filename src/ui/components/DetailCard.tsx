import type { ReactNode } from "react";

interface Props {
  caption: string;
  icon: ReactNode;
  value?: ReactNode;
  sub?: string;
  /** 0..1 severity position; renders a gradient bar + knob when provided */
  severity?: number;
  /** Optional iOS-style SVG visual widget inside the card */
  visual?: ReactNode;
  surface: string;
}

export function DetailCard({
  caption,
  icon,
  value,
  sub,
  severity,
  visual,
  surface,
}: Props) {
  return (
    <div className="card detail-card" style={{ backgroundColor: surface }}>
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
