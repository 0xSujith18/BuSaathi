import L from "leaflet";

/** divIcon markers avoid Leaflet's broken default image paths under bundlers and follow the brand palette. */
const pin = (color: string, inner: string) =>
  L.divIcon({
    className: "",
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<div style="width:34px;height:34px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,.35);display:grid;place-items:center;color:#fff;font:700 13px Manrope,sans-serif">${inner}</div>`,
  });

export const busIcon = pin("#2563EB", "🚌");
export const studentStopIcon = pin("#10B981", "★");
export const stopIcon = (order: number) => pin("#0F172A", String(order));
