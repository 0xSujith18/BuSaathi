import { Fragment, useEffect } from "react";
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import L, { type LatLngTuple } from "leaflet";
import { busIcon, stopIcon, studentStopIcon } from "./markers";
import type { FleetRoute } from "@/services/demoFleet";
import type { LatLng } from "@/utils/geo";

export interface MapBus { id: string; pos: LatLng; label: string; selected?: boolean }
interface Props {
  routes: FleetRoute[]; selectedRouteId?: string | null; buses: MapBus[]; focus?: LatLng | null; studentStop?: LatLng | null; className?: string;
}
const t = (p: LatLng): LatLngTuple => [p.lat, p.lng];
const DEFAULT_CENTER: LatLngTuple = [10.87, 77.0];

function Focus({ focus }: { focus?: LatLng | null }) {
  const map = useMap();
  useEffect(() => { if (focus) map.flyTo(t(focus), Math.max(map.getZoom(), 13), { duration: 0.8 }); }, [focus?.lat, focus?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function FleetMap({ routes, selectedRouteId, buses, focus, studentStop, className }: Props) {
  const pts = routes.flatMap((r) => r.stops.map(t));
  const bounds = pts.length ? L.latLngBounds(pts) : undefined;
  return (
    <MapContainer {...(bounds ? { bounds, boundsOptions: { padding: [50, 50] } } : { center: DEFAULT_CENTER, zoom: 10 })} zoomControl={false} className={className ?? "h-full w-full"} aria-label="Live bus map">
      <TileLayer className="map-tiles" attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Focus focus={focus} />
      {routes.map((r) => {
        const sel = r.id === selectedRouteId;
        return (
          <Fragment key={r.id}>
            <Polyline positions={r.stops.map(t)} pathOptions={{ color: "#2563EB", weight: sel ? 6 : 3, opacity: sel ? 0.9 : 0.4 }} />
            {r.stops.map((s, i) => sel
              ? <Marker key={`${r.id}-${i}-${s.name}`} position={t(s)} icon={stopIcon(i + 1)}><Tooltip direction="right" offset={[14, 0]}>{s.name}</Tooltip></Marker>
              : <CircleMarker key={`${r.id}-${i}-${s.name}`} center={t(s)} radius={4} pathOptions={{ color: "#0F172A", fillColor: "#fff", fillOpacity: 1, weight: 2 }} />)}
          </Fragment>
        );
      })}
      {studentStop && <Marker position={t(studentStop)} icon={studentStopIcon} zIndexOffset={500}><Tooltip direction="top" permanent>Your stop</Tooltip></Marker>}
      {buses.map((b) => (
        <Marker key={b.id} position={t(b.pos)} icon={busIcon} zIndexOffset={1000}>
          <Tooltip direction="top" offset={[0, -16]} permanent={!!b.selected}>{b.label}</Tooltip>
        </Marker>
      ))}
    </MapContainer>
  );
}
