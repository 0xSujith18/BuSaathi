import { MapContainer, Marker, Polyline, Popup, TileLayer } from "react-leaflet";
import type { LatLngTuple } from "leaflet";
import { busIcon, stopIcon, studentStopIcon } from "./markers";

/** Static design-system sample only. Real tracking arrives in Phase 6 and never uses fixed coordinates. */
const SAMPLE: { name: string; pos: LatLngTuple }[] = [
  { name: "Sample stop A", pos: [10.7391, 77.0054] },
  { name: "Sample stop B", pos: [10.7226, 77.0127] },
  { name: "Sample destination", pos: [10.6962, 77.0242] },
];

export default function MapPreview() {
  return (
    <MapContainer center={[10.72, 77.012]} zoom={13} scrollWheelZoom={false} className="h-72 w-full rounded-lg" aria-label="Sample route map">
      <TileLayer className="map-tiles" attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Polyline positions={SAMPLE.map((s) => s.pos)} pathOptions={{ color: "#2563EB", weight: 5, opacity: 0.85 }} />
      {SAMPLE.map((s, i) => (
        <Marker key={s.name} position={s.pos} icon={i === 1 ? studentStopIcon : stopIcon(i + 1)}>
          <Popup>{s.name}</Popup>
        </Marker>
      ))}
      <Marker position={[10.7345, 77.0072]} icon={busIcon}><Popup>Bus (sample marker)</Popup></Marker>
    </MapContainer>
  );
}
