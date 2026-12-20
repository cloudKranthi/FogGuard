import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Polyline, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import { band, formatVisibility } from '../lib/risk.js';
import { formatTimeIST } from '../lib/time.js';

const toLatLng = (coords) => coords.map(([lon, lat]) => [lat, lon]);

function FitBounds({ positions }) {
  const map = useMap();
  const key = positions.length ? `${positions[0]}|${positions[positions.length - 1]}` : '';
  useEffect(() => {
    if (!positions.length) return;
    // container may still be sizing on first paint: measure, then fit
    const id = requestAnimationFrame(() => {
      map.invalidateSize();
      map.fitBounds(positions, { padding: [28, 28] });
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
}

export default function RouteMap({ assessment, selectedId, onSelect }) {
  const routeLatLng = useMemo(() => toLatLng(assessment.routeGeometry.coordinates), [assessment]);
  const start = routeLatLng[0];
  const end = routeLatLng[routeLatLng.length - 1];

  return (
    <div className="map-wrap">
      <MapContainer bounds={routeLatLng} boundsOptions={{ padding: [28, 28] }}scrollWheelZoom={false} className="map" aria-label="Route map with coloured exposure segments">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={18}
        />
        <FitBounds positions={routeLatLng} />
        {/* dark casing so coloured segments stay readable on any tile */}
        <Polyline positions={routeLatLng} pathOptions={{ color: '#102a43', weight: 11, opacity: 0.55 }} />
        {assessment.segments.map((s) => {
          const b = band(s.riskBand);
          const selected = s.id === selectedId;
          return (
            <Polyline
              key={s.id}
              positions={toLatLng(s.geometry.coordinates)}
              pathOptions={{
                color: b.color,
                weight: selected ? 10 : 6,
                opacity: selected ? 1 : 0.92,
                dashArray: s.riskBand === 'UNKNOWN' ? '4 8' : null,
                lineCap: 'butt',
              }}
              eventHandlers={{ click: () => onSelect?.(s.id) }}
            >
              <Tooltip sticky>
                <strong>{s.id} · {b.label}</strong>
                <br />
                Visibility {formatVisibility(s.visibilityM)} · ETA {formatTimeIST(s.eta)} IST
              </Tooltip>
            </Polyline>
          );
        })}
        <CircleMarker center={start} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: '#102a43', fillOpacity: 1 }}>
          <Tooltip direction="top">Start: {assessment.originName}</Tooltip>
        </CircleMarker>
        <CircleMarker center={end} radius={7} pathOptions={{ color: '#102a43', weight: 3, fillColor: '#fff', fillOpacity: 1 }}>
          <Tooltip direction="top">End: {assessment.destinationName}</Tooltip>
        </CircleMarker>
      </MapContainer>
    </div>
  );
}
