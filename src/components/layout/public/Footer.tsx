import { useEffect, useRef } from "react";
import "./Footer.css";
import { FooterBody } from "./FooterBody";

function Footer() {
  const currentYear = new Date().getFullYear();
  const footerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;
    let disposed = false;
    let revert: (() => void) | undefined;
    // Below the fold and scroll-triggered: load the animation code after first paint.
    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([{ default: gsap }, { ScrollTrigger }]) => {
        if (disposed) return;
        gsap.registerPlugin(ScrollTrigger);
        const media = gsap.matchMedia();
        media.add(
          "(prefers-reduced-motion: no-preference)",
          () => {
            // Translate only: the complete closing message stays readable before entry.
            const timeline = gsap.timeline({
              defaults: { ease: "power3.out" },
              scrollTrigger: { trigger: footer, start: "top 92%", once: true },
            });
            timeline.from(".footer-tagline, .footer-details", {
              y: 12,
              duration: 0.6,
              stagger: 0.1,
            });

            let active = true;
            void document.fonts.ready.then(() => {
              if (active) timeline.scrollTrigger?.refresh();
            });
            return () => {
              active = false;
            };
          },
          footer
        );
        revert = () => media.revert();
      }
    );
    return () => {
      disposed = true;
      revert?.();
    };
  }, []);

  return (
    <footer className="site-footer" ref={footerRef}>
      <FooterBody currentYear={currentYear} />
    </footer>
  );
}

export default Footer;
