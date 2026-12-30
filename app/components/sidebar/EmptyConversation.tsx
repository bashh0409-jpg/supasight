import { useEffect, useId, useRef } from "react";
import gsap from "gsap";
import { AI_MODELS } from "@/lib/ai/models";
import { ModelIcon } from "./ModelPicker";

const HOLD_SECONDS = 2.2;

// Models from the same maker share a logo, so keep one model per maker.
const LOGO_MODELS = AI_MODELS.filter(({ id }, index) => {
  const maker = id.split(":")[0];
  return AI_MODELS.findIndex((model) => model.id.startsWith(`${maker}:`)) === index;
});

export default function EmptyConversation() {
  const containerRef = useRef<HTMLDivElement>(null);
  const turbulenceRef = useRef<SVGFETurbulenceElement>(null);
  const displacementRef = useRef<SVGFEDisplacementMapElement>(null);
  const waterId = `water-${useId().replace(/:/g, "")}`;

  // Stop any ripple still running when the component goes away.
  useEffect(() => {
    const nodes = [turbulenceRef.current, displacementRef.current];
    return () => gsap.killTweensOf(nodes);
  }, []);

  function startRipple() {
    const logos = containerRef.current;
    if (!logos || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    logos.style.filter = `url(#${waterId})`;

    gsap.to(displacementRef.current, {
      attr: { scale: 14 },
      duration: 0.5,
      ease: "power2.out",
      overwrite: true,
    });
    // The waves keep flowing back and forth until the pointer leaves.
    gsap.fromTo(
      turbulenceRef.current,
      { attr: { baseFrequency: "0.02 0.05" } },
      {
        attr: { baseFrequency: "0.04 0.14" },
        duration: 1.4,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        overwrite: true,
      },
    );
  }

  function stopRipple() {
    gsap.to(displacementRef.current, {
      attr: { scale: 0 },
      duration: 1,
      ease: "power2.out",
      overwrite: true,
      onComplete: () => {
        gsap.killTweensOf(turbulenceRef.current);
        // Remove the filter so the resting logo stays crisp.
        if (containerRef.current) containerRef.current.style.filter = "";
      },
    });
  }

  useEffect(() => {
    const items = Array.from(containerRef.current?.children ?? []);
    if (items.length < 2) return;

    const mm = gsap.matchMedia();

    // People who prefer reduced motion just see the first logo.
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const timeline = gsap.timeline({ repeat: -1 });

      items.forEach((item, index) => {
        const next = items[(index + 1) % items.length];

        timeline
          // 1. A small twist while still in place.
          .to(item, { rotation: 30, duration: 0.6, ease: "power1.inOut" }, `+=${HOLD_SECONDS}`)
          // 2. Keep turning in place while it blurs and fades out.
          .to(item, {
            autoAlpha: 0,
            rotation: 60,
            filter: "blur(6px)",
            duration: 0.8,
            ease: "power1.in",
          })
          // 3. The next logo turns in and settles upright.
          .fromTo(
            next,
            { autoAlpha: 0, rotation: -30, filter: "blur(6px)" },
            {
              autoAlpha: 1,
              rotation: 0,
              filter: "blur(0px)",
              duration: 1,
              ease: "power2.out",
              immediateRender: false,
            },
            "-=0.35",
          );
      });
    });

    return () => mm.revert();
  }, []);

  return (
    <div
      aria-hidden="true"
      className="m-auto cursor-pointer select-none"
      onPointerEnter={startRipple}
      onPointerLeave={stopRipple}
    >
      <svg className="absolute size-0">
        <filter id={waterId} x="-50%" y="-50%" width="200%" height="200%">
          <feTurbulence
            ref={turbulenceRef}
            type="fractalNoise"
            baseFrequency="0.02 0.05"
            numOctaves="2"
            result="noise"
          />
          <feDisplacementMap
            ref={displacementRef}
            in="SourceGraphic"
            in2="noise"
            scale="0"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>

      <div ref={containerRef} aria-hidden="true" className="grid place-items-center p-6">
        {LOGO_MODELS.map((model, index) => (
          <div
            key={model.id}
            className={`col-start-1 row-start-1 will-change-[transform,filter,opacity] ${index === 0 ? "" : "invisible opacity-0"}`}
          >
            <ModelIcon modelId={model.id} size={40} />
          </div>
        ))}
      </div>
    </div>
  );
}