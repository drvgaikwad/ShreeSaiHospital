"use client";

import { useEffect, useRef, useState } from "react";

type Selection = { lng: number; lat: number };

export default function PropertyMap() {
  const container = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [mapError, setMapError] = useState("");

  useEffect(() => {
    let disposed = false;
    let map: import("maplibre-gl").Map | undefined;
    let marker: import("maplibre-gl").Marker | undefined;

    async function mount() {
      try {
        const maplibre = await import("maplibre-gl");
        if (disposed || !container.current) return;
        map = new maplibre.Map({
          container: container.current,
          style: "https://tiles.openfreemap.org/styles/liberty",
          center: [72.9781, 19.2183],
          zoom: 10,
          attributionControl: { compact: true },
          cooperativeGestures: true,
        });
        map.addControl(new maplibre.NavigationControl({ showCompass: true }), "top-right");
        map.on("click", (event) => {
          marker?.remove();
          marker = new maplibre.Marker({ color: "#21796f" }).setLngLat(event.lngLat).addTo(map!);
          setSelection({ lng: event.lngLat.lng, lat: event.lngLat.lat });
        });
        map.on("error", () => setMapError("Map tiles are temporarily unavailable. Try again shortly."));
      } catch {
        setMapError("The interactive map could not be loaded. Check your connection and try again.");
      }
    }

    mount();
    return () => { disposed = true; map?.remove(); };
  }, []);

  return (
    <div className="bt-map-canvas-wrap">
      <div ref={container} className="bt-map-canvas" role="application" aria-label="Interactive map of Thane and Mumbai. Tap to place a location marker." />
      {mapError && <div className="bt-map-error" role="status">{mapError}</div>}
      {selection && <div className="bt-map-selection">Selected point · {selection.lat.toFixed(5)}, {selection.lng.toFixed(5)}</div>}
      {!selection && <div className="bt-map-instruction">Tap anywhere on the map to mark a location</div>}
    </div>
  );
}
