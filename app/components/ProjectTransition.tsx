"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import gsap from "gsap";

type ProjectTransitionContextValue = {
  /** onCovered runs once the screen is hidden: navigate there. */
  showProjectTransition: (
    message: string,
    options?: {
      direction?: "forward" | "reverse";
      onCovered?: () => void;
      lastViewed?: string;
    },
  ) => void;
};

type Transition = {
  id: number;
  message: string;
  direction: "forward" | "reverse";
  lastViewed?: string;
  onCovered?: () => void;
};

const ProjectTransitionContext =
  createContext<ProjectTransitionContextValue | null>(null);

export function useProjectTransition() {
  const context = useContext(ProjectTransitionContext);
  if (!context) {
    throw new Error(
      "useProjectTransition must be used within ProjectTransitionProvider.",
    );
  }
  return context;
}

export function ProjectTransitionProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [transition, setTransition] = useState<Transition | null>(null);
  const idRef = useRef(0);
  const curtainRef = useRef<HTMLDivElement>(null);

  const showProjectTransition = useCallback(
    (
      message: string,
      options?: {
        direction?: "forward" | "reverse";
        onCovered?: () => void;
        lastViewed?: string;
      },
    ) => {
      idRef.current += 1;
      setTransition({
        id: idRef.current,
        message,
        direction: options?.direction ?? "forward",
        lastViewed: options?.lastViewed,
        onCovered: options?.onCovered,
      });
    },
    [],
  );

  useLayoutEffect(() => {
    const curtain = curtainRef.current;
    if (!transition || !curtain) return;

    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const duration = reduce ? 0 : 1.1;
    const holdDuration = reduce ? 0 : 0.8;
    const startY = transition.direction === "reverse" ? -100 : 100;
    const tl = gsap.timeline({ onComplete: () => setTransition(null) });

    tl.fromTo(
      curtain,
      { yPercent: startY },
      { yPercent: 0, duration, ease: "expo.inOut" },
    )
      .call(() => transition.onCovered?.())
      .to(
        curtain,
        { yPercent: -startY, duration, ease: "expo.inOut" },
        `+=${holdDuration}`,
      );

    return () => {
      tl.kill();
    };
  }, [transition]);

  const value = useMemo(
    () => ({ showProjectTransition }),
    [showProjectTransition],
  );

  return (
    <ProjectTransitionContext.Provider value={value}>
      {children}

      {/* Stays mounted so screen readers reliably announce changes */}
      <p role="status" className="sr-only">
        {transition?.message}
      </p>

      {transition && (
        <div
          key={transition.id}
          ref={curtainRef}
          aria-hidden="true"
          className="pointer-events-none font-sans flex-col flex fixed inset-0 z-[100] will-change-transform"
        >
          <div className="absolute flex flex-col gap-2 inset-0 flex items-center justify-center bg-[#0a0a0a] px-6 text-center text-white">


            <h1 className="text-lg font-semibold">{transition.message}</h1>
            {transition.lastViewed && (
              <p className="text-xs uppercase font-semibold text-white/60">
                {transition.lastViewed.trim()
                  ? ` ${transition.lastViewed.trim()}`
                  : ""}
              </p>
            )}
          </div>
        </div>
      )}
    </ProjectTransitionContext.Provider>
  );
}
