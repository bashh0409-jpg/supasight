"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import NextImage from "next/image";

export type LogoGradientProps = {
  /** Logo image URL, e.g. "/logo.png" from your public folder. PNG or SVG with transparency works best. */
  src: string;
  /** 2 to 8 hex colors, blended in order. */
  colors?: string[];
  /** Hex color behind the logo. Leave out for a transparent background. */
  background?: string;
  seed?: number;
  speed?: number;
  angle?: number;
  scale?: number;
  amplitude?: number;
  frequency?: number;
  /** 1 to 8 */
  definition?: number;
  bands?: number;
  /** Size of the logo's shorter side, from 0 to 1 of the canvas. */
  size?: number;
  /** Seconds before the motion repeats. */
  loopSeconds?: number;
  /** Render the logo as either its animated gradient or translucent glass. */
  variant?: "gradient" | "glass";
  /** Multiplier for glass opacity; values above 1 make the glass more visible. */
  glassVisibility?: number;
  /** Blend the animated palette into glass, from 0 to 1. */
  glassColorMix?: number;
  /** Canvas resolution in pixels. The element itself scales with CSS. */
  resolution?: number;
  className?: string;
  style?: CSSProperties;
  alt?: string;
};

const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}";
const FRAG = `precision highp float;
uniform sampler2D logo;
uniform float phase,radius,seed,angle,scale,amplitude,frequency,definition,bands,size,aspect,count,bgA,res,glassMode,glassVisibility,glassColorMix;
uniform vec3 pal[8],bg;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<8;i++){if(float(i)>=definition)break;v+=a*n(p);p=p*2.02+7.3;a*=.45;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/res;
  float r=radians(angle);
  vec2 p=mat2(cos(r),sin(r),-sin(r),cos(r))*(uv-.5)/scale*3.*frequency+seed*.137;
  vec2 o=vec2(cos(phase),sin(phase))*radius;
  vec2 q=vec2(fbm(p+o),fbm(p+5.2-o.yx));
  vec2 w=vec2(fbm(p+q*amplitude*10.+o*.6),fbm(p+q*amplitude*10.+8.1));
  float s=fract(fbm(p+w*amplitude*8.)*bands)*count;
  vec3 col=pal[0];
  for(int i=0;i<8;i++){
    float k=float(i);
    if(k>=count)break;
    if(s>=k){
      vec3 nxt=pal[0];
      for(int j=0;j<8;j++){if(float(j)==k+1.&&float(j)<count)nxt=pal[j];}
      col=mix(pal[i],nxt,smoothstep(.1,.9,s-k));
    }
  }
  vec2 l=(uv-.5)/size;l.y*=aspect;if(aspect>1.)l/=aspect;l+=.5;l.y=1.-l.y;
  float m=(l.x<0.||l.x>1.||l.y<0.||l.y>1.)?0.:texture2D(logo,l).a;
  if(glassMode>0.5){
    vec2 texel=vec2(0.002);
    float left=texture2D(logo,l-vec2(texel.x,0.)).a;
    float right=texture2D(logo,l+vec2(texel.x,0.)).a;
    float top=texture2D(logo,l-vec2(0.,texel.y)).a;
    float bottom=texture2D(logo,l+vec2(0.,texel.y)).a;
    float rim=clamp(length(vec2(right-left,bottom-top))*2.5,0.,1.);
    float sheen=pow(max(0.,sin((uv.x*6.+uv.y*2.+w.x*2.+phase*.1)*3.14159)),12.);
    float alpha=min(m*(.16+rim*.52+sheen*.35)*glassVisibility,.88);
    vec3 glassBase=mix(vec3(.62,.72,.82),vec3(1.),sheen);
    vec3 glassTint=mix(glassBase,col,glassColorMix);
    gl_FragColor=vec4(glassTint*alpha,alpha);
  }else{
    gl_FragColor=mix(vec4(bg*bgA,bgA),vec4(col,1.),m);
  }
}`;

const rgb = (hex: string) => {
  const h = hex.replace("#", "");
  const f =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255);
};

export default function LogoGradient({
  src,
  colors = ["#000000", "#f5c850", "#da7350", "#000000"],
  background,
  seed = 0,
  speed = 0.7,
  angle = 0,
  scale = 2,
  amplitude = 0.7,
  frequency = 2,
  definition = 3,
  bands = 4.7,
  size = 0.32,
  loopSeconds = 4,
  variant = "gradient",
  glassVisibility = 1,
  glassColorMix = 0,
  resolution = 720,
  className,
  style,
  alt = "Logo",
}: LogoGradientProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [renderedSource, setRenderedSource] = useState<{
    src: string;
    resolution: number;
  } | null>(null);
  const hasRendered =
    renderedSource?.src === src && renderedSource.resolution === resolution;
  const hasRenderedRef = useRef(false);
  const live = useRef({
    colors,
    background,
    seed,
    speed,
    angle,
    scale,
    amplitude,
    frequency,
    definition,
    bands,
    size,
    loopSeconds,
    variant,
    glassVisibility,
    glassColorMix,
  });
  const dirty = useRef(true);

  // redraw once when props change (matters for reduced motion, where we don't animate)
  useEffect(() => {
    live.current = {
      colors,
      background,
      seed,
      speed,
      angle,
      scale,
      amplitude,
      frequency,
      definition,
      bands,
      size,
      loopSeconds,
      variant,
      glassVisibility,
      glassColorMix,
    };
    dirty.current = true;
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    hasRenderedRef.current = false;
    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
    });
    if (!gl) return;

    const program = gl.createProgram();
    if (!program) {
      console.error("Could not create LogoGradient WebGL program.");
      return;
    }

    for (const [type, code] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, FRAG],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) {
        console.error("Could not create LogoGradient WebGL shader.");
        gl.deleteProgram(program);
        return;
      }
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error(
          "Could not compile LogoGradient WebGL shader:",
          gl.getShaderInfoLog(shader),
        );
        gl.deleteShader(shader);
        gl.deleteProgram(program);
        return;
      }
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.bindAttribLocation(program, 0, "a");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(
        "Could not link LogoGradient WebGL program:",
        gl.getProgramInfoLog(program),
      );
      gl.deleteProgram(program);
      return;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const U = (name: string) => gl.getUniformLocation(program, name);
    gl.uniform1f(U("res"), resolution);

    let ready = false;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      const w = img.naturalWidth || 1024;
      const h = img.naturalHeight || 1024;
      const k = 1024 / Math.max(w, h);
      const c = document.createElement("canvas");
      c.width = Math.round(w * k);
      c.height = Math.round(h * k);
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const data = ctx.getImageData(0, 0, c.width, c.height);
      const a = data.data;
      // a logo with a solid background: use the corner color as the background and cut it out
      if (a[3] > 250) {
        const [r, g, b] = [a[0], a[1], a[2]];
        for (let i = 0; i < a.length; i += 4) {
          a[i + 3] = Math.min(
            255,
            Math.max(
              0,
              (Math.hypot(a[i] - r, a[i + 1] - g, a[i + 2] - b) - 20) * 5,
            ),
          );
        }
        ctx.putImageData(data, 0, 0);
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.uniform1f(U("aspect"), c.width / c.height);
      ready = true;
      dirty.current = true;
    };
    img.onerror = () => {
      if (!cancelled) {
        console.error(`Could not load LogoGradient image: ${src}`);
      }
    };
    img.src = src;

    const draw = (sec: number) => {
      const v = live.current;
      const list = v.colors.slice(0, 8);
      const padded = [
        ...list,
        ...Array(8 - list.length).fill(list[0] ?? "#000000"),
      ];
      const loop = Math.max(0.5, v.loopSeconds);
      gl.uniform1f(U("phase"), ((sec % loop) / loop) * Math.PI * 2);
      gl.uniform1f(U("radius"), (v.speed * 0.35 * loop) / (2 * Math.PI));
      gl.uniform1f(U("seed"), v.seed);
      gl.uniform1f(U("angle"), v.angle);
      gl.uniform1f(U("scale"), v.scale);
      gl.uniform1f(U("amplitude"), v.amplitude);
      gl.uniform1f(U("frequency"), v.frequency);
      gl.uniform1f(U("definition"), v.definition);
      gl.uniform1f(U("bands"), v.bands);
      gl.uniform1f(U("size"), v.size);
      gl.uniform1f(U("count"), Math.max(2, list.length));
      gl.uniform3fv(U("pal[0]"), padded.flatMap(rgb));
      gl.uniform3fv(U("bg"), rgb(v.background ?? "#000000"));
      gl.uniform1f(U("bgA"), v.background ? 1 : 0);
      gl.uniform1f(U("glassMode"), v.variant === "glass" ? 1 : 0);
      gl.uniform1f(U("glassVisibility"), v.glassVisibility);
      gl.uniform1f(U("glassColorMix"), v.glassColorMix);
      gl.viewport(0, 0, resolution, resolution);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!hasRenderedRef.current) {
        hasRenderedRef.current = true;
        setRenderedSource({ src, resolution });
      }
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = true;
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (!ready || !visible) return;
      if (reduced.matches && !dirty.current) return;
      dirty.current = false;
      draw(reduced.matches ? 0 : now / 1000);
    };
    frame = requestAnimationFrame(tick);

    // pause while scrolled out of view
    const io = new IntersectionObserver(
      ([entry]) => (visible = entry.isIntersecting),
    );
    io.observe(canvas);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      io.disconnect();
    };
  }, [src, resolution]);

  return (
    <div
      role="img"
      aria-label={alt}
      className={className}
      style={{
        display: "block",
        width: "100%",
        aspectRatio: "1 / 1",
        position: "relative",
        overflow: "hidden",
        ...style,
      }}
    >
      {!hasRendered && (
        <NextImage
          src={src}
          alt=""
          aria-hidden="true"
          width={resolution}
          height={resolution}
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: `${size * 100}%`,
            height: `${size * 100}%`,
            transform: "translate(-50%, -50%)",
            objectFit: "fill",
          }}
        />
      )}
      <canvas
        ref={canvasRef}
        width={resolution}
        height={resolution}
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          display: "block",
          width: "100%",
          height: "100%",
        }}
      />
    </div>
  );
}
