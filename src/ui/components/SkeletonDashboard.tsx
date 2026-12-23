interface Props {
  label?: string;
}

export function SkeletonDashboard({ label = "Loading weather…" }: Props) {
  return (
    <div className="skeleton-dashboard" aria-busy="true" aria-label={label}>
      <div className="skeleton-hero">
        <div className="skeleton-block skeleton-city" />
        <div className="skeleton-block skeleton-temp" />
        <div className="skeleton-block skeleton-sub" />
      </div>
      <div className="forecast-grid">
        <div className="forecast-col">
          <div className="card skeleton-card skeleton-hourly" />
          <div className="card skeleton-card skeleton-daily" />
        </div>
        <div className="forecast-col">
          <div className="card skeleton-card skeleton-radar" />
          <div className="detail-grid">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="card skeleton-card skeleton-detail" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
