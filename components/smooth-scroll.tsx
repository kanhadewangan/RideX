"use client"

import { useEffect, type ReactNode } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import LocomotiveScroll from "locomotive-scroll"
import "locomotive-scroll/locomotive-scroll.css"

gsap.registerPlugin(ScrollTrigger)

export function SmoothScroll({ children }: { children: ReactNode }) {
  useEffect(() => {
    const media = gsap.matchMedia()
    media.add("(prefers-reduced-motion: no-preference)", () => {
      // Defer through React's first mount/cleanup cycle. Locomotive also initializes
      // its observers on the next frame, so it must not start after a teardown.
      let scroll: LocomotiveScroll | undefined
      const frame = requestAnimationFrame(() => {
        scroll = new LocomotiveScroll({
          autoStart: false,
          lenisOptions: {
            lerp: 0.12,
            syncTouch: false,
            stopInertiaOnNavigate: true,
            allowNestedScroll: true,
            prevent: (element) => element.matches('[role="dialog"], .wallet-adapter-modal'),
          },
          scrollCallback: () => ScrollTrigger.update(),
          initCustomTicker: (render) => gsap.ticker.add(render, false, true),
          destroyCustomTicker: (render) => gsap.ticker.remove(render),
        })
        scroll.start()
      })

      // Keep normal browser behavior for modified clicks, reduced motion and missing targets.
      const jump = (event: MouseEvent) => {
        if (!scroll || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
        if (!(event.target instanceof Element)) return
        const link = event.target.closest<HTMLAnchorElement>('a[data-section-link][href^="#"]')
        if (!link) return
        const section = document.getElementById(link.hash.slice(1))
        if (!section) return

        event.preventDefault()
        if (location.hash !== link.hash) history.pushState(null, "", link.hash)
        section.focus({ preventScroll: true })
        scroll.scrollTo(section, { duration: 0.9 })
      }
      document.addEventListener("click", jump, true)

      return () => {
        document.removeEventListener("click", jump, true)
        cancelAnimationFrame(frame)
        scroll?.destroy()
        document.documentElement.removeAttribute("data-scroll-orientation")
      }
    })
    return () => media.revert()
  }, [])

  return <>{children}</>
}
