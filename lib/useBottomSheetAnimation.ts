"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

gsap.registerPlugin(useGSAP);

type ElementRef = RefObject<HTMLElement | null>;

type BottomSheetAnimationOptions = {
  open: boolean;
  scope: RefObject<HTMLElement | null>;
  modalRef: ElementRef;
  backdropRef: ElementRef;
  panelRef: ElementRef;
  closeButtonRef: ElementRef;
  controlsRef?: ElementRef;
  onReverseComplete: () => void;
};

export function useBottomSheetAnimation({
  open,
  scope,
  modalRef,
  backdropRef,
  panelRef,
  closeButtonRef,
  controlsRef,
  onReverseComplete,
}: BottomSheetAnimationOptions) {
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const onReverseCompleteRef = useRef(onReverseComplete);

  useEffect(() => {
    onReverseCompleteRef.current = onReverseComplete;
  }, [onReverseComplete]);

  useGSAP(
    () => {
      const modal = modalRef.current;
      const backdrop = backdropRef.current;
      const panel = panelRef.current;
      const closeButton = closeButtonRef.current;
      const controls = controlsRef?.current;
      if (
        !modal ||
        !backdrop ||
        !panel ||
        !closeButton ||
        (controlsRef && !controls)
      ) {
        return;
      }

      const animatedControls = controls ?? closeButton;
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const duration = reduceMotion ? 0 : 0.7;
      gsap.set(modal, { autoAlpha: 0 });
      gsap.set(backdrop, { autoAlpha: 0 });
      gsap.set(panel, { autoAlpha: 0, yPercent: 100 });
      gsap.set(animatedControls, { autoAlpha: 0 });

      const timeline = gsap.timeline({
        paused: true,
        onReverseComplete: () => onReverseCompleteRef.current(),
      });
      timeline.to(
        backdrop,
        {
          autoAlpha: 1,
          duration: reduceMotion ? 0 : 0.35,
          ease: "power1.out",
        },
        0,
      );
      timeline.to(
        panel,
        { autoAlpha: 1, duration, ease: "power4.out", yPercent: 0 },
        0,
      );
      timeline.to(
        animatedControls,
        { autoAlpha: 1, duration: reduceMotion ? 0 : 0.3 },
        0.1,
      );
      timelineRef.current = timeline;
    },
    { scope },
  );

  useEffect(() => {
    const modal = modalRef.current;
    if (open) {
      gsap.set(modal, { autoAlpha: 1 });
      timelineRef.current?.play();
    } else {
      timelineRef.current?.reverse();
    }
  }, [modalRef, open]);

  return timelineRef;
}
