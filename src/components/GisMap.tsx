import { useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Tone } from '../data/mock'

export interface MapPin {
  id: string
  name: string
  lng: number
  lat: number
  tone: Tone
  detail: string
  onOpen?: () => void
}

const toneColour: Record<Tone, string> = {
  green: '#157a3c',
  amber: '#d97706',
  red: '#c62828',
  blue: '#2563eb',
  grey: '#6b7280',
  violet: '#6d4aff',
}

// Esri ArcGIS basemaps (public ArcGIS Online tile services). Esri tiles use {z}/{y}/{x}.
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services'
const esriTiles = (service: string) => [`${ESRI}/${service}/MapServer/tile/{z}/{y}/{x}`]

export type Basemap = 'topographic' | 'streets' | 'imagery'
const BASEMAPS: { id: Basemap; label: string; layers: string[] }[] = [
  { id: 'topographic', label: 'Esri Topographic', layers: ['topo'] },
  { id: 'streets', label: 'Esri Streets', layers: ['streets'] },
  { id: 'imagery', label: 'Esri Imagery', layers: ['imagery', 'labels'] },
]
const ALL_LAYERS = ['topo', 'streets', 'imagery', 'labels']

function esriStyle(basemap: Basemap): maplibregl.StyleSpecification {
  const visible = BASEMAPS.find((b) => b.id === basemap)!.layers
  const credit = 'Powered by <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> | Esri, Maxar, Earthstar Geographics, HERE, Garmin, USGS, and the GIS user community'
  const src = (service: string) => ({ type: 'raster' as const, tiles: esriTiles(service), tileSize: 256, maxzoom: 19, attribution: credit })
  return {
    version: 8,
    sources: {
      topo: src('World_Topo_Map'),
      streets: src('World_Street_Map'),
      imagery: src('World_Imagery'),
      labels: src('Reference/World_Boundaries_and_Places'),
    },
    layers: ALL_LAYERS.map((id) => ({ id, type: 'raster' as const, source: id, layout: { visibility: visible.includes(id) ? ('visible' as const) : ('none' as const) } })),
  }
}

function savedBasemap(): Basemap {
  const b = localStorage.getItem('gact.basemap')
  return b === 'streets' || b === 'imagery' || b === 'topographic' ? b : 'topographic'
}

/** MapLibre on Esri ArcGIS basemaps; pin colour shows health. List view is the accessible alternative. */
export function GisMap({ pins, height = 360, label }: { pins: MapPin[]; height?: number; label: string }) {
  const el = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<'map' | 'list'>('map')
  const [basemap, setBasemap] = useState<Basemap>(savedBasemap)
  const mapRef = useRef<maplibregl.Map | null>(null)

  useEffect(() => {
    if (view !== 'map' || !el.current) return
    const map = new maplibregl.Map({
      container: el.current,
      style: esriStyle(savedBasemap()),
      center: [147, -6.4],
      zoom: 4.6,
      attributionControl: { compact: true },
      cooperativeGestures: false,
    })
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    const bounds = new maplibregl.LngLatBounds()
    pins.forEach((p) => {
      const dot = document.createElement('button')
      dot.className = 'map-pin'
      dot.style.background = toneColour[p.tone]
      dot.setAttribute('aria-label', `${p.name}, ${p.detail}`)
      const popup = new maplibregl.Popup({ offset: 14, closeButton: false }).setDOMContent(popupContent(p))
      new maplibregl.Marker({ element: dot }).setLngLat([p.lng, p.lat]).setPopup(popup).addTo(map)
      bounds.extend([p.lng, p.lat])
    })
    if (pins.length > 1) map.fitBounds(bounds, { padding: 48, maxZoom: 7, duration: 0 })
    mapRef.current = map
    return () => { mapRef.current = null; map.remove() }
  }, [pins, view])

  // Switch basemap by layer visibility, so markers and the view stay put.
  useEffect(() => {
    localStorage.setItem('gact.basemap', basemap)
    const map = mapRef.current
    if (!map) return
    const apply = () => {
      const visible = BASEMAPS.find((b) => b.id === basemap)!.layers
      ALL_LAYERS.forEach((id) => map.setLayoutProperty(id, 'visibility', visible.includes(id) ? 'visible' : 'none'))
    }
    if (map.isStyleLoaded()) apply()
    else map.once('load', apply)
  }, [basemap])

  return (
    <div className="gis">
      <div className="seg" role="tablist" aria-label={`${label} view`}>
        <button role="tab" aria-selected={view === 'map'} className={view === 'map' ? 'on' : ''} onClick={() => setView('map')}>Map</button>
        <button role="tab" aria-selected={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>List</button>
      </div>
      {view === 'map' ? (
        <div className="map-wrap">
          <div ref={el} className="map" style={{ height }} aria-label={label} role="region" />
          <label className="basemap-pick">
            <span className="sr-only">Basemap</span>
            <select value={basemap} onChange={(e) => setBasemap(e.target.value as Basemap)} aria-label="Basemap">
              {BASEMAPS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
            </select>
          </label>
        </div>
      ) : (
        <ul className="map-list" style={{ minHeight: height }}>
          {pins.map((p) => (
            <li key={p.id}>
              <span className="dot" style={{ background: toneColour[p.tone] }} aria-hidden="true" />
              <span className="grow"><strong>{p.name}</strong><br /><span className="muted">{p.detail}</span></span>
              {p.onOpen && <button className="btn btn-secondary btn-sm" onClick={p.onOpen}>Open</button>}
            </li>
          ))}
        </ul>
      )}
      <p className="map-credit">Esri ArcGIS basemap, MapLibre</p>
    </div>
  )
}

function popupContent(p: MapPin) {
  const wrap = document.createElement('div')
  wrap.className = 'map-popup'
  const title = document.createElement('strong')
  title.textContent = p.name
  const detail = document.createElement('div')
  detail.textContent = p.detail
  wrap.append(title, detail)
  if (p.onOpen) {
    const btn = document.createElement('button')
    btn.className = 'btn btn-primary btn-sm'
    btn.textContent = 'Open project'
    btn.onclick = () => p.onOpen?.()
    wrap.append(btn)
  }
  return wrap
}
