"use client";

import { useEffect, useRef } from "react";
import LocomotiveScroll from "locomotive-scroll";
import "locomotive-scroll/dist/locomotive-scroll.css";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import FitText from "./components/FitText";

export default function Home() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let locomotive: LocomotiveScroll | null = null;

    const draw = () => {
      const scene = sceneRef.current;
      const sky = skyRef.current;
      if (!scene || !sky) return;
      const range = scene.offsetHeight - window.innerHeight;
      const p = Math.min(1, Math.max(0, window.scrollY / range)); // 0 = black, 1 = white
      sky.style.transform = `translateY(${-p * 140}vh)`;
    };

    locomotive = new LocomotiveScroll({
      lenisOptions: {
        lerp: 0.08,
        smoothWheel: true,
      },
      scrollCallback: draw,
    });

    window.addEventListener("resize", draw);
    draw();

    return () => {
      window.removeEventListener("resize", draw);
      locomotive?.destroy();
    };
  }, []);

  return (
    <div data-scroll-container>
      <Navbar />
      <div ref={sceneRef} className="h-[300vh] bg-black">
        <div className="sticky mx-auto w-full top-0 h-screen overflow-hidden">
          <div
            ref={skyRef}
            className="absolute text-center inset-x-0 top-0 h-[260vh] will-change-transform bg-[linear-gradient(#0000_40vh,#1a065099_60vh,#1c1c9ce6_73vh,#3560d8_84vh,#8fbcf5_94vh,#dcecff_104vh,#fff_122vh)]"
            data-scroll
          />

          <FitText
            className="font-semibold -z-1 mx-auto w-full"
          >
            IMAGERY
          </FitText>
        </div>


      </div>
        <div className="text-black">Gello</div>
  <Footer />
    </div>
  );
}
