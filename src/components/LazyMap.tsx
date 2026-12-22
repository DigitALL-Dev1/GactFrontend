import { lazy, Suspense } from 'react'
import type { MapPin } from './GisMap'

// MapLibre is large; load it only when a map is on screen (phone load target under 2 seconds).
const Inner = lazy(() => import('./GisMap').then((m) => ({ default: m.GisMap })))

export function GisMap(props: { pins: MapPin[]; height?: number; label: string }) {
  return (
    <Suspense fallback={<div className="map" style={{ height: props.height ?? 360 }} aria-busy="true" />}>
      <Inner {...props} />
    </Suspense>
  )
}
