import { useCallback, useEffect, useRef, useState } from "react";
import type { City } from "../../data/types";
import { searchCities } from "../../services/locationService";
import { useAppStore } from "../../store/useAppStore";
import { t } from "../strings";

interface Props {
  onClose: () => void;
}

export function CitySearch({ onClose }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<City[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [retryTick, setRetryTick] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const addCity = useAppStore((s) => s.addCity);

  const pick = useCallback(
    (city: City) => {
      addCity(city);
      onClose();
    },
    [addCity, onClose]
  );

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const r = await searchCities(trimmed);
        if (!active) return;
        setResults(r);
        setActiveIndex(r.length > 0 ? 0 : -1);
      } catch (err) {
        if (!active) return;
        setResults([]);
        setActiveIndex(-1);
        setError(
          err instanceof Error && err.message
            ? err.message
            : t("searchErrorFallback")
        );
      } finally {
        if (active) setLoading(false);
      }
    }, 280);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, retryTick]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (results.length === 0) return;
      setActiveIndex((i) => (i + 1) % results.length);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length === 0) return;
      setActiveIndex((i) => (i <= 0 ? results.length - 1 : i - 1));
      return;
    }
    if (e.key === "Enter" && activeIndex >= 0 && results[activeIndex]) {
      e.preventDefault();
      pick(results[activeIndex]);
    }
  };

  const listboxId = "city-search-listbox";

  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t("addCity")}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="search-input-wrap">
          <svg
            className="search-icon"
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            autoFocus
            type="search"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={
              activeIndex >= 0 ? `city-option-${activeIndex}` : undefined
            }
            placeholder={t("searchPlaceholder")}
            value={query}
            onChange={(e) => {
              const next = e.target.value;
              setQuery(next);
              if (next.trim().length < 2) {
                setResults([]);
                setError(null);
                setLoading(false);
                setActiveIndex(-1);
              }
            }}
            onKeyDown={handleKeyDown}
          />
          {loading && <span className="search-spinner" aria-label={t("searching")} />}
          {!loading && query.length > 0 && (
            <button
              type="button"
              className="search-clear"
              aria-label={t("clearSearch")}
              onClick={() => {
                setQuery("");
                setResults([]);
                setError(null);
                setActiveIndex(-1);
                inputRef.current?.focus();
              }}
            >
              ×
            </button>
          )}
        </div>

        <div className="search-results-wrap">
          {loading && <div className="r-sub search-message">{t("searching")}</div>}
          {!loading && error && (
            <div className="search-error" role="alert">
              <span>{error}</span>
              <button
                type="button"
                className="btn-retry"
                onClick={() => setRetryTick((t) => t + 1)}
              >
                {t("retry")}
              </button>
            </div>
          )}
          {!loading && !error && results.length > 0 && (
            <div id={listboxId} role="listbox" aria-label={t("searchResults")}>
              {results.map((c, idx) => (
                <div
                  id={`city-option-${idx}`}
                  role="option"
                  aria-selected={idx === activeIndex}
                  className={`result ${idx === activeIndex ? "result--active" : ""}`}
                  key={c.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => pick(c)}
                >
                  <div>
                    <div className="r-name">{c.name}</div>
                    <div className="r-sub">
                      {[c.region, c.country].filter(Boolean).join(", ")}
                    </div>
                  </div>
                  <span aria-hidden="true">＋</span>
                </div>
              ))}
            </div>
          )}
          {!loading && !error && query.trim().length >= 2 && results.length === 0 && (
            <div className="r-sub search-message">{t("searchNoMatches", { query: query.trim() })}</div>
          )}
        </div>

        <button className="close" onClick={onClose}>
          {t("close")}
        </button>
      </div>
    </div>
  );
}
