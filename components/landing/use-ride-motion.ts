"use client"

import { useGSAP } from "@gsap/react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import type { RefObject } from "react"

gsap.registerPlugin(ScrollTrigger, useGSAP)

export function useRideMotion(scope: RefObject<HTMLDivElement | null>) {
  useGSAP(() => {
    const hero = scope.current?.querySelector(".hero-text")
    const playIntro = hero && getComputedStyle(hero).opacity === "0"
    gsap.set(scope.current, { attr: { "data-ready": "true" } })
    const media = gsap.matchMedia()
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const enter = (trigger: string | HTMLElement) => ({ trigger, start: "top 89%", once: true })
      const rise = { opacity: 0, y: 24, duration: 0.62, ease: "power3.out" }

      if (playIntro) {
        gsap.timeline({ defaults: { ease: "power3.out" } })
          .from(".night-drive img", { opacity: 0.45, xPercent: 4, duration: 1.1 })
          .from(".chain, .hero-line, .hero-text p, .ride-actions", { ...rise, stagger: 0.085 }, 0)
          .from(".chain i", { scaleX: 0, stagger: 0.08, duration: 0.42 }, 0.12)
          .from(".ride-strip a", { ...rise, y: 12, stagger: 0.08 }, 0.45)
          .fromTo(".headlight", { opacity: 0 }, { opacity: 0.92, duration: 0.4, yoyo: true, repeat: 1 }, 0.65)
      }

      gsap.to(".night-drive img", {
        yPercent: 9, ease: "none",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
      })
      gsap.to(".scroll-progress", {
        scaleX: 1, ease: "none",
        scrollTrigger: { start: 0, end: "max", scrub: true },
      })

      gsap.from("#how h2, #how li", { ...rise, stagger: 0.1, scrollTrigger: enter("#how h2") })

      // Both strokes follow the same normalized SVG path, including on reverse scroll.
      gsap.timeline({
        defaults: { duration: 1, ease: "none" },
        scrollTrigger: { trigger: ".route-map", start: "top 85%", end: "center 53%", scrub: 0.32 },
      })
        .from(".route-line", { attr: { "stroke-dashoffset": 1 } }, 0)
        .fromTo(".route-dot", { attr: { "stroke-dashoffset": 0 } }, { attr: { "stroke-dashoffset": -0.999 } }, 0)

      gsap.from("#pay h2, #pay .payment-copy > p", { ...rise, stagger: 0.09, scrollTrigger: enter("#pay h2") })
      gsap.timeline({ scrollTrigger: enter(".receipt") })
        .from(".receipt", rise)
        .from(".receipt dl > div, .signature", { ...rise, y: 12, stagger: 0.07 }, 0.14)
        .from(".confirmed", { opacity: 0, scale: 0.8, ease: "back.out(2)", duration: 0.38 }, 0.65)

      gsap.utils.toArray<HTMLElement>("#after [data-ui]").forEach((panel, i) => {
        gsap.from(panel, {
          ...rise, delay: window.matchMedia("(min-width: 768px)").matches ? 0.1 * i : 0,
          scrollTrigger: enter(panel),
        })
      })
      gsap.from(".rating-stars svg", {
        scale: 0, stagger: 0.08, duration: 0.4, ease: "back.out(2)", scrollTrigger: enter(".rating-stars"),
      })
      gsap.timeline({ scrollTrigger: enter(".last-stop") })
        .from(".footer-road path", { attr: { "stroke-dashoffset": 1 }, duration: 1.25, stagger: 0.08, ease: "power2.inOut" })
        .from(".last-stop > *", { ...rise, stagger: 0.12 }, 0.1)
        .from(".footer-links > div", { ...rise, y: 14, stagger: 0.06 }, 0.28)
    }, scope)
    return () => media.revert()
  }, { scope })
}
