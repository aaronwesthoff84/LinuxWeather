import React from "react";

interface Props {
  children: React.ReactNode;
  /** Optional label shown in the fallback header (e.g. "Radar Map"). */
  scope?: string;
  /** Compact inline style for subtree boundaries. */
  compact?: boolean;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

const STORAGE_KEY = "linux-weather-state-v1";

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("UI ErrorBoundary caught an error:", error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  handleResetData = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { scope, compact } = this.props;
    const heading = scope ? `${scope} encountered an error` : "Something went wrong";

    if (compact) {
      return (
        <section
          className="card"
          role="alert"
          style={{
            padding: "20px",
            textAlign: "center",
            background: "rgba(255,255,255,0.1)",
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: "8px" }}>{heading}</div>
          {this.state.error?.message && (
            <div style={{ fontSize: "13px", opacity: 0.75, marginBottom: "12px" }}>
              {this.state.error.message}
            </div>
          )}
          <button
            type="button"
            onClick={this.handleRetry}
            style={{
              padding: "8px 16px",
              borderRadius: "10px",
              border: "none",
              background: "rgba(255,255,255,0.2)",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            Retry
          </button>
        </section>
      );
    }

    return (
      <div
        role="alert"
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          background: "#1a1a2e",
          color: "#fff",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: "420px",
            width: "100%",
            padding: "28px",
            borderRadius: "20px",
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.14)",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: "20px", fontWeight: 600, margin: "0 0 10px" }}>
            {heading}
          </h1>
          <p style={{ fontSize: "14px", opacity: 0.8, margin: "0 0 20px", lineHeight: 1.45 }}>
            {this.state.error?.message || "An unexpected error occurred while rendering."}
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
            <button
              type="button"
              onClick={this.handleRetry}
              style={{
                padding: "10px 18px",
                borderRadius: "12px",
                border: "none",
                background: "#3b82f6",
                color: "#fff",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Retry
            </button>
            <button
              type="button"
              onClick={this.handleResetData}
              style={{
                padding: "10px 18px",
                borderRadius: "12px",
                border: "1px solid rgba(255,107,107,0.5)",
                background: "rgba(255,107,107,0.15)",
                color: "#ff9b9b",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Reset data
            </button>
          </div>
        </div>
      </div>
    );
  }
}
