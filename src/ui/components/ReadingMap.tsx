import { useMapClock, useRegion } from "./useRegion";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { City } from "../../data/types";

interface Props {
  city: City;
  layer: "wind" | "airQuality";
  label: string;
  reading: string;
}

export function ReadingMap({ city, layer, label, reading }: Props) {
  const mapRef = useRef<L.Map | null>(null);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!container.current) return;
    const center: L.LatLngTuple = [city.latitude, city.longitude];
    const map = L.map(container.current, {
      center,
      zoom: 9,
      zoomControl: false,
      scrollWheelZoom: false,
      dragging: false,
      doubleClickZoom: false,
      touchZoom: false,
      keyboard: false,
      boxZoom: false,
    });
    mapRef.current = map;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: 'Open-Meteo · © <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>',
      className: "osm-base",
    }).addTo(map);
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [city.latitude, city.longitude]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const text = document.createElement("span");
    text.textContent = reading;
    const marker = L.marker([city.latitude, city.longitude], {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: "map-reading", html: text, iconSize: [110, 38] }),
    }).addTo(map);
    return () => {
      marker.remove();
    };
  }, [city.latitude, city.longitude, reading]);

  const { loading, error } = useRegion(mapRef, layer, useMapClock(), city);
  return (
    <section className="daily-summary">
      <h3>
        {label} · {city.name}
      </h3>
      <div className="radar-map reading-map" ref={container} />
      <small className="ios-modal-sub">
        {error
          ? "Regional data unavailable"
          : loading
            ? "Loading region…"
            : "Regional estimates · Open-Meteo"}
      </small>
    </section>
  );
}
