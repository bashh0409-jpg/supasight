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
      waitForCanvas?: boolean;
    },
  ) => void;
  continueProjectTransition: () => void;
  updateProjectTransitionProgress: (progress: number) => void;
};

type Transition = {
  id: number;
  message: string;
  direction: "forward" | "reverse";
  lastViewed?: string;
  onCovered?: () => void;
  waitForCanvas?: boolean;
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
  const [transitionProgress, setTransitionProgress] = useState(0);
  const idRef = useRef(0);
  const transitionRef = useRef<Transition | null>(null);
  const [coveredTransitionId, setCoveredTransitionId] = useState<number | null>(
    null,
  );
  const [readyTransitionId, setReadyTransitionId] = useState<number | null>(
    null,
  );
  const curtainRef = useRef<HTMLDivElement>(null);

  const showProjectTransition = useCallback(
    (
      message: string,
      options?: {
        direction?: "forward" | "reverse";
        onCovered?: () => void;
        lastViewed?: string;
        waitForCanvas?: boolean;
      },
    ) => {
      idRef.current += 1;
      const nextTransition = {
        id: idRef.current,
        message,
        direction: options?.direction ?? "forward",
        lastViewed: options?.lastViewed,
        onCovered: options?.onCovered,
        waitForCanvas: options?.waitForCanvas,
      };
      transitionRef.current = nextTransition;
      setCoveredTransitionId(null);
      setReadyTransitionId(null);
      setTransitionProgress(options?.waitForCanvas ? 0 : 100);
      setTransition(nextTransition);
    },
    [],
  );

  const continueProjectTransition = useCallback(() => {
    const activeTransition = transitionRef.current;
    if (activeTransition?.waitForCanvas) {
      setReadyTransitionId(activeTransition.id);
    }
  }, []);

  const updateProjectTransitionProgress = useCallback((progress: number) => {
    if (!transitionRef.current?.waitForCanvas || !Number.isFinite(progress)) {
      return;
    }

    const boundedProgress = Math.max(0, Math.min(progress, 100));
    setTransitionProgress((current) => Math.max(current, boundedProgress));
  }, []);

  const finishTransition = useCallback((transitionId: number) => {
    if (transitionRef.current?.id !== transitionId) return;
    transitionRef.current = null;
    setTransitionProgress(0);
    setTransition(null);
  }, []);

  useLayoutEffect(() => {
    const curtain = curtainRef.current;
    if (!transition || !curtain) return;

    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const duration = reduce ? 0 : 1.1;
    const holdDuration = reduce ? 0 : 0.8;
    const startY = transition.direction === "reverse" ? -100 : 100;
    const tl = gsap.timeline();

    tl.fromTo(
      curtain,
      { yPercent: startY },
      { yPercent: 0, duration, ease: "expo.inOut" },
    )
      .call(() => {
        transition.onCovered?.();
        setCoveredTransitionId(transition.id);
      });

    if (!transition.waitForCanvas) {
      tl.to(
        curtain,
        { yPercent: -startY, duration, ease: "expo.inOut" },
        `+=${holdDuration}`,
      );
      tl.eventCallback("onComplete", () => finishTransition(transition.id));
    }

    return () => {
      tl.kill();
    };
  }, [finishTransition, transition]);

  useLayoutEffect(() => {
    const curtain = curtainRef.current;
    if (
      !transition?.waitForCanvas ||
      coveredTransitionId !== transition.id ||
      readyTransitionId !== transition.id ||
      !curtain
    ) {
      return;
    }

    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const startY = transition.direction === "reverse" ? -100 : 100;
    const tl = gsap.timeline({
      onComplete: () => finishTransition(transition.id),
    });
    tl.to(curtain, {
      yPercent: -startY,
      duration: reduce ? 0 : 1.1,
      ease: "expo.inOut",
    });

    return () => {
      tl.kill();
    };
  }, [
    coveredTransitionId,
    finishTransition,
    readyTransitionId,
    transition,
  ]);

  const value = useMemo(
    () => ({
      showProjectTransition,
      continueProjectTransition,
      updateProjectTransitionProgress,
    }),
    [
      continueProjectTransition,
      showProjectTransition,
      updateProjectTransitionProgress,
    ],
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
          className="pointer-events-auto font-sans flex-col flex fixed inset-0 z-[100] will-change-transform"
        >
          <div className="absolute flex flex-col gap-2 inset-0 flex items-center justify-center bg-[#0a0a0a] px-6 text-center text-white">
            <h1 className="font-animo text-xl capitalize uppercase font-semibold">
              <span className="relative inline-block text-white/40">
                {transition.message}
                <span
                  aria-hidden="true"
                  className="project-title-progress absolute inset-0 text-white"
                  style={{
                    clipPath: `inset(0 ${100 - transitionProgress}% 0 0)`,
                  }}
                >
                  {transition.message}
                </span>
              </span>
            </h1>
            {transition.lastViewed && (
              <p
                key={transition.id}
                ref={curtainRef}
                className="text-xs uppercase hidden font-animo font-semibold text-white/60"
              >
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
