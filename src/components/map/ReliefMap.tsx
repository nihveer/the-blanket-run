import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useMemo } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import { ITEM_LABEL } from '../../../shared/domain/types'
import type { PointView, ShelterView } from '@/lib/api/dashboard'

/*
 * Night map of collection points (lantern tags) and shelters (houses; berry when urgent).
 * Tiles: OpenStreetMap's standard tiles (light use, credited in the corner as its policy asks),
 * recoloured to a night palette with a CSS filter.
 * Marker HTML is static: names and numbers only ever render inside React popups.
 */

const pin = (svg: string) =>
  L.divIcon({
    className: 'map-pin',
    html: `<span style="display:block;filter:drop-shadow(0 3px 4px rgb(0 0 0 / .5))">${svg}</span>`,
    iconSize: [36, 42],
    iconAnchor: [18, 40],
    popupAnchor: [0, -36],
  })

const pointSvg = `<svg width="36" height="42" viewBox="0 0 36 42"><path d="M18 41C18 41 3 25 3 15a15 15 0 0 1 30 0c0 10-15 26-15 26z" fill="#f2a541" stroke="#0e1a2b" stroke-width="2"/><rect x="10" y="9" width="16" height="12" rx="2.5" fill="#ffd08a" stroke="#b86e14" stroke-width="1.2"/><path d="M10 14h16" stroke="#b86e14" stroke-width="1.2"/><path d="M12 21v3M15 21v3M18 21v3M21 21v3M24 21v3" stroke="#0e1a2b" stroke-width="1.2"/></svg>`

const shelterSvg = (urgent: boolean) =>
  `<svg width="36" height="42" viewBox="0 0 36 42"><path d="M18 41C18 41 3 25 3 15a15 15 0 0 1 30 0c0 10-15 26-15 26z" fill="${urgent ? '#e07a5f' : '#9cc9e6'}" stroke="#0e1a2b" stroke-width="2"/><path d="M10 17l8-7 8 7v8H10z" fill="#0e1a2b"/><rect x="16" y="19" width="4" height="6" fill="${urgent ? '#ffd08a' : '#eaf4fb'}"/></svg>`

function FitToPlaces({ coords }: { coords: [number, number][] }) {
  const map = useMap()
  const key = coords.map((c) => c.join(',')).join(';')
  useEffect(() => {
    if (coords.length) map.fitBounds(L.latLngBounds(coords), { padding: [40, 40], maxZoom: 14 })
    // Re-fit only when the set of places changes (`key`), not on every poll.
  }, [key, map]) // oxlint-disable-line react-hooks/exhaustive-deps
  return null
}

function unitsLine(units: PointView['availableUnits']) {
  const parts = (Object.keys(units) as (keyof typeof units)[])
    .filter((k) => units[k] > 0)
    .map((k) => `${units[k]} ${ITEM_LABEL[k]}`)
  return parts.length ? parts.join(' · ') : 'Nothing packed right now'
}

export default function ReliefMap({
  points,
  shelters,
}: {
  points: PointView[]
  shelters: ShelterView[]
}) {
  const icons = useMemo(
    () => ({
      point: pin(pointSvg),
      urgent: pin(shelterSvg(true)),
      shelter: pin(shelterSvg(false)),
    }),
    [],
  )
  const coords: [number, number][] = [
    ...points.map((p) => [p.lat, p.lng] as [number, number]),
    ...shelters.map((s) => [s.lat, s.lng] as [number, number]),
  ]

  return (
    <MapContainer
      center={[28.61, 77.2]}
      zoom={12}
      scrollWheelZoom={false}
      className="h-full w-full"
      attributionControl
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
        className="night-tiles"
      />
      <FitToPlaces coords={coords} />
      {points.map((p) => (
        <Marker
          key={p.pointId}
          position={[p.lat, p.lng]}
          icon={icons.point}
          title={`Collection point: ${p.name}`}
        >
          <Popup>
            <p className="m-0 text-xs tracking-wider text-lantern uppercase">Collection point</p>
            <p className="m-0 font-medium">{p.name}</p>
            <p className="m-0 text-xs text-ice-muted">{p.areaLabel}</p>
            <p className="m-0 mt-1.5 text-sm">{unitsLine(p.availableUnits)}</p>
          </Popup>
        </Marker>
      ))}
      {shelters.map((s) => (
        <Marker
          key={s.shelterId}
          position={[s.lat, s.lng]}
          icon={s.hasUrgent ? icons.urgent : icons.shelter}
          title={`${s.hasUrgent ? 'Shelter with an urgent need' : 'Shelter'}: ${s.name}`}
        >
          <Popup>
            <p
              className={`m-0 text-xs tracking-wider uppercase ${s.hasUrgent ? 'text-berry-light' : 'text-frost'}`}
            >
              {s.hasUrgent ? 'Shelter · urgent' : 'Shelter'}
            </p>
            <p className="m-0 font-medium">{s.name}</p>
            <p className="m-0 text-xs text-ice-muted">{s.areaLabel}</p>
            <p className="m-0 mt-1.5 text-sm">
              {s.unitsStillNeeded > 0
                ? `${s.unitsStillNeeded} items still needed across ${s.activeNeeds} request${s.activeNeeds === 1 ? '' : 's'}`
                : 'All requests covered for now'}
            </p>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  )
}
