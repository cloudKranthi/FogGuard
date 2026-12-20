import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Polyline, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import { band, formatVisibility } from '../lib/risk.js';
import { formatTimeIST } from '../lib/time.js';

const toLatLng = (coords) => coords.map(([lon, lat]) => [lat, lon]);
const CASING = '#08111E';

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
      <MapContainer bounds={routeLatLng} boundsOptions={{ padding: [28, 28] }} scrollWheelZoom={false} className="map" aria-label="Route map with coloured exposure segments">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <FitBounds positions={routeLatLng} />
        {/* dark casing so coloured segments stay readable on the darkened tiles */}
        <Polyline positions={routeLatLng} interactive={false} pathOptions={{ color: CASING, weight: 12, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }} />
        {assessment.segments.map((s) => {
          const b = band(s.riskBand);
          const selected = s.id === selectedId;
          return (
            <Polyline
              key={s.id}
              positions={toLatLng(s.geometry.coordinates)}
              pathOptions={{
                color: b.color,
                weight: selected ? 10 : 7,
                opacity: 1,
                dashArray: s.riskBand === 'UNKNOWN' ? '6 9' : null,
                lineCap: 'round',
                lineJoin: 'round',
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
        <CircleMarker center={start} radius={7} pathOptions={{ color: CASING, weight: 3, fillColor: '#fff', fillOpacity: 1 }}>
          <Tooltip direction="top">Start: {assessment.originName}</Tooltip>
        </CircleMarker>
        <CircleMarker center={end} radius={8} pathOptions={{ color: '#fff', weight: 3, fillColor: CASING, fillOpacity: 1 }}>
          <Tooltip direction="top">End: {assessment.destinationName}</Tooltip>
        </CircleMarker>
      </MapContainer>
    </div>
  );
}
