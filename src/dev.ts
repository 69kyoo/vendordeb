/** Development only: jumps straight to a view, `/?view=x,y,targetX,targetY,pitch`. Not part of the production bundle. */
export function devView(s: any) {
  const v = new URLSearchParams(location.search).get('view')?.split(',').map(Number)
  s.go = (x: number, y: number, tx: number, ty: number, p = 0.05) => s.player.place([x, y], Math.atan2(-(tx - x), ty - y), p)
  if (!v) return false
  s.go(...(v as [number, number, number, number, number])); document.documentElement.classList.add('bare'); return true
}

/** Renders the landing background with an evening sun (or `day`: a bright noon) and stores it in public/preview (dev server only). */
export async function capture(s: any, sunVec: any, o: { p: number[]; t: number[]; fov: number; az: number; el: number; exp: number; w?: number; h?: number; sky?: number; day?: boolean; dry?: boolean }) {
  const w = o.w ?? 2560, h = o.h ?? 1440, r = s.renderer, c = s.camera, D = Math.PI / 180
  cancelAnimationFrame(s.raf); sunVec.set(Math.cos(o.el * D) * Math.sin(o.az * D), Math.sin(o.el * D), -Math.cos(o.el * D) * Math.cos(o.az * D))
  r.setPixelRatio(1); r.setSize(w, h, false); s.temporal.setSize(w, h, 1); c.aspect = w / h; c.fov = o.fov; c.updateProjectionMatrix()
  c.position.set(o.p[0], o.p[2], -o.p[1]); c.lookAt(o.t[0], o.t[2], -o.t[1]); c.updateMatrixWorld()
  s.body.group.visible = false; s.sun.color.set('#ffb775'); s.sun.intensity = 4.2; s.scene.environmentIntensity = 0.62; r.toneMappingExposure = o.exp; s.scene.fog.color.set('#c9a78c'); s.scene.fog.density = 0.0016
  if (o.day) { s.sun.color.set('#fff0cf'); s.sun.intensity = 4.6; s.scene.environmentIntensity = 1.5; s.scene.fog.color.set('#a9cdf2'); s.scene.fog.density = 0.0009 }
  s.scene.traverse((m: any) => { const u = m.material?.uniforms; if (u?.gain) { u.gain.value = o.sky ?? 0.75; u.sat.value = 0.7; u.hc.value.set('#f0b98c'); u.haze.value = 0.9; if (o.day) { u.gain.value = o.sky ?? 1.35; u.sat.value = 1.9; u.hc.value.set('#8fc4f5'); u.haze.value = 0.35 } } })
  for (const l of [s.veg, s.town]) { l.last.set(1e9, 0, 0); l.update(c.position) } s.updateShadow(c.position, true); s.birds.update(12); for (let i = 0; i < 36; i++) { r.info.reset(); s.temporal.render(r, c, 0.016, s.look) }
  if (o.dry) return r.domElement.toDataURL('image/jpeg', 0.8)
  const blob: Blob = await new Promise((q) => r.domElement.toBlob(q, 'image/jpeg', 0.86)); await fetch('/__capture', { method: 'POST', body: blob }); return blob.size
}
