import * as THREE from 'three'
import { ORIGIN } from './geo'
/**
 * Optional photogrammetry layer through Cesium ion. Off unless VITE_CESIUM_ION_TOKEN is set.
 * The token is visible to every visitor, so use one limited to `assets:read` and to your own domain.
 */
export const tilesEnabled = () => Boolean(import.meta.env.VITE_CESIUM_ION_TOKEN)
export async function createTiles(camera: THREE.Camera, renderer: THREE.WebGLRenderer) {
  const [{ TilesRenderer }, P, { DRACOLoader }] = await Promise.all([import('3d-tiles-renderer'), import('3d-tiles-renderer/plugins'), import('three/addons/loaders/DRACOLoader.js')])
  const t = new TilesRenderer(), rad = Math.PI / 180, height = Number(import.meta.env.VITE_TILES_GROUND_HEIGHT ?? 163)
  t.registerPlugin(new P.CesiumIonAuthPlugin({ apiToken: import.meta.env.VITE_CESIUM_ION_TOKEN ?? '', assetId: String(import.meta.env.VITE_CESIUM_ION_ASSET ?? '2275207'), autoRefreshToken: true }))
  t.registerPlugin(new P.GLTFExtensionsPlugin({ dracoLoader: new DRACOLoader() }))
  t.registerPlugin(new P.ReorientationPlugin({ lat: ORIGIN.lat * rad, lon: ORIGIN.lon * rad, height, recenter: true }))
  t.setCamera(camera); t.setResolutionFromRenderer(camera, renderer)
  return { group: t.group as THREE.Object3D, update: () => { camera.updateMatrixWorld(); t.update() }, attribution: () => t.getAttributions().map((a: { value: unknown }) => String(a.value).replace(/<[^>]+>/g, '')).join(' '), dispose: () => t.dispose() }
}
