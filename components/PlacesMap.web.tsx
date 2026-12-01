import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { TILE_URL } from "@/lib/config";
import type { PlacesMapProps } from './PlacesMap.types';

function Recenter({ lat, lon, zoom }: { lat: number; lon: number; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lon], zoom);
  }, [lat, lon, zoom, map]);
  return null;
}

function Picker({ onPick }: { onPick?: PlacesMapProps['onPick'] }) {
  useMapEvents({ click: (e) => onPick?.({ lat: e.latlng.lat, lon: e.latlng.lng }) });
  return null;
}

export default function PlacesMap({ center, markers, selectedKey, onSelect, onPick, you, zoom = 14 }: PlacesMapProps) {
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <MapContainer center={[center.lat, center.lon]} zoom={zoom} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url={TILE_URL}
        />
        <Recenter lat={center.lat} lon={center.lon} zoom={zoom} />
        <Picker onPick={onPick} />
        {you ? (
          <CircleMarker center={[you.lat, you.lon]} radius={7} pathOptions={{ color: '#fff', weight: 3, fillColor: '#2f6fed', fillOpacity: 1 }} />
        ) : null}
        {markers.map((m) => (
          <CircleMarker
            key={m.key}
            center={[m.lat, m.lon]}
            radius={m.key === selectedKey ? 11 : 8}
            pathOptions={{ color: '#ffffff', weight: 2, fillColor: m.color, fillOpacity: 0.95 }}
            eventHandlers={{ click: () => onSelect?.(m.key) }}>
            <Tooltip direction="top" offset={[0, -6]}>
              {m.title}
            </Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
