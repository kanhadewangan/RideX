"use client"

import { useEffect, useRef } from "react"
import * as THREE from "three"

const BG = 0x080c0b
const MINT = 0x14f195
const AMBER = 0xf5b53d
const S = 2 // street spacing
const N = 14 // blocks each side of centre

// small seeded random so the city looks the same on every load
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Route = { pts: THREE.Vector3[]; cum: number[]; len: number; speed: number; offset: number }

function makeRoute(rand: () => number, speed: number): Route {
  const lim = N - 2
  const clamp = (v: number) => Math.max(-lim, Math.min(lim, v))
  let x = Math.round((rand() * 2 - 1) * lim)
  let z = Math.round((rand() * 2 - 1) * lim)
  const pts = [new THREE.Vector3(x * S, 0.03, z * S)]
  let alongX = rand() < 0.5
  for (let k = 0; k < 6; k++) {
    const step = (2 + Math.floor(rand() * 5)) * (rand() < 0.5 ? -1 : 1)
    if (alongX) x = clamp(x + step)
    else z = clamp(z + step)
    pts.push(new THREE.Vector3(x * S, 0.03, z * S))
    alongX = !alongX
  }
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]))
  return { pts, cum, len: cum[cum.length - 1] || 1, speed, offset: rand() }
}

function pointAt(r: Route, t: number, out: THREE.Vector3) {
  const d = t * r.len
  let i = 1
  while (i < r.cum.length - 1 && r.cum[i] < d) i++
  const seg = r.cum[i] - r.cum[i - 1] || 1
  return out.lerpVectors(r.pts[i - 1], r.pts[i], (d - r.cum[i - 1]) / seg)
}

function dotTexture() {
  const c = document.createElement("canvas")
  c.width = c.height = 64
  const g = c.getContext("2d")!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, "rgba(255,255,255,1)")
  grad.addColorStop(0.25, "rgba(255,255,255,0.8)")
  grad.addColorStop(1, "rgba(255,255,255,0)")
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

/** A night city grid with ride routes and cars travelling along them. */
export default function HeroScene() {
  const host = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = host.current
    if (!el) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true, powerPreference: "low-power" })
    } catch {
      return // no WebGL: the CSS grid behind stays as the still
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(BG, 16, 44)
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
    const city = new THREE.Group()
    scene.add(city)
    scene.add(new THREE.HemisphereLight(0x9fffe0, 0x050807, 1.2))
    const sun = new THREE.DirectionalLight(0xffffff, 0.6)
    sun.position.set(6, 10, 4)
    scene.add(sun)

    const rand = rng(7)

    // streets
    const grid: number[] = []
    for (let i = -N; i <= N; i++) grid.push(-N * S, 0, i * S, N * S, 0, i * S, i * S, 0, -N * S, i * S, 0, N * S)
    const gridGeo = new THREE.BufferGeometry()
    gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(grid, 3))
    city.add(new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: 0x1f3a31 })))

    // low-poly blocks, one per block cell, some left empty as plazas
    const box = new THREE.BoxGeometry(1, 1, 1)
    box.translate(0, 0.5, 0)
    const blocks = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: 0x18302a }), (2 * N) ** 2)
    const m = new THREE.Matrix4()
    let count = 0
    for (let ix = -N; ix < N; ix++) {
      for (let iz = -N; iz < N; iz++) {
        if (rand() < 0.35) continue
        const h = 0.2 + rand() ** 3 * 2.6
        const w = S * (0.45 + rand() * 0.25)
        m.makeScale(w, h, w).setPosition((ix + 0.5) * S, 0, (iz + 0.5) * S)
        blocks.setMatrixAt(count++, m)
      }
    }
    blocks.count = count
    city.add(blocks)

    // routes: dim mint lines, one amber "your ride"
    const routes = Array.from({ length: 9 }, (_, i) => makeRoute(rand, i === 0 ? 0.05 : 0.03 + rand() * 0.04))
    const routeMats = [
      new THREE.LineBasicMaterial({ color: AMBER, transparent: true, opacity: 0.9 }),
      new THREE.LineBasicMaterial({ color: MINT, transparent: true, opacity: 0.35 }),
    ]
    const routeGeos = routes.map((r, i) => {
      const g = new THREE.BufferGeometry().setFromPoints(r.pts)
      city.add(new THREE.Line(g, routeMats[i === 0 ? 0 : 1]))
      return g
    })

    // cars: one glowing dot per route
    const tex = dotTexture()
    const carPos = new Float32Array(routes.length * 3)
    const carCol = new Float32Array(routes.length * 3)
    routes.forEach((_, i) => new THREE.Color(i === 0 ? AMBER : MINT).toArray(carCol, i * 3))
    const carGeo = new THREE.BufferGeometry()
    carGeo.setAttribute("position", new THREE.BufferAttribute(carPos, 3))
    carGeo.setAttribute("color", new THREE.BufferAttribute(carCol, 3))
    const carMat = new THREE.PointsMaterial({
      size: 1.1,
      map: tex,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    city.add(new THREE.Points(carGeo, carMat))

    const v = new THREE.Vector3()
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
    const onPointer = (e: PointerEvent) => {
      pointer.tx = e.clientX / window.innerWidth - 0.5
      pointer.ty = e.clientY / window.innerHeight - 0.5
    }

    const render = (t: number) => {
      routes.forEach((r, i) => {
        pointAt(r, (r.offset + t * r.speed) % 1, v)
        carPos.set([v.x, 0.25, v.z], i * 3)
      })
      carGeo.attributes.position.needsUpdate = true
      pointer.x += (pointer.tx - pointer.x) * 0.05
      pointer.y += (pointer.ty - pointer.y) * 0.05
      city.rotation.y = t * 0.02 + pointer.x * 0.25
      camera.position.set(pointer.x * 2, 13 - pointer.y * 2, 19)
      camera.lookAt(0, 0, 0)
      renderer.render(scene, camera)
    }

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      // wide screens: right of the headline; narrow: above it (text sits at the bottom)
      if (reduce) render(0)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    // only animate while the hero is on screen and the tab is visible
    let onScreen = true
    const clock = new THREE.Clock()
    const sync = () => {
      const run = !reduce && onScreen && !document.hidden
      renderer.setAnimationLoop(run ? () => render(clock.getElapsedTime()) : null)
    }
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      sync()
    })
    io.observe(el)
    document.addEventListener("visibilitychange", sync)
    if (!reduce) window.addEventListener("pointermove", onPointer, { passive: true })
    sync()

    return () => {
      renderer.setAnimationLoop(null)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener("visibilitychange", sync)
      window.removeEventListener("pointermove", onPointer)
      ;[gridGeo, box, carGeo, ...routeGeos].forEach((g) => g.dispose())
      city.children.forEach((c) => ((c as THREE.Mesh).material as THREE.Material).dispose())
      tex.dispose()
      renderer.dispose()
    }
  }, [])

  // the hero's one layer: the canvas itself, faded towards the words (left) and the fold (bottom) by its mask
  return (
    <canvas
      ref={host}
      aria-hidden="true"
      className="absolute inset-x-0 bottom-0 top-[var(--nav)] z-0 block h-[calc(100%-var(--nav))] w-full sm:top-0 sm:h-full"
      style={{
        maskImage: "linear-gradient(to top, transparent 8%, #000 60%), linear-gradient(to right, rgba(0,0,0,0.15), #000 65%)",
        maskComposite: "intersect",
        WebkitMaskImage: "linear-gradient(to top, transparent 8%, #000 60%), linear-gradient(to right, rgba(0,0,0,0.15), #000 65%)",
        WebkitMaskComposite: "source-in",
      }}
    />
  )
}
