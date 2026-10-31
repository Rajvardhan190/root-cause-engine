import { useEffect, useRef } from "react";

// Ported 1:1 from the Stitch export's embedded "data river" background
// (shader_1/2/3, STITCH_SHADER markers) — a mouse-reactive simplex-noise
// WebGL shader used as the ambient backdrop on the Overview and
// Dependencies screens. Kept as raw WebGL (matching the source) rather
// than pulled through a shader library, since it's a single self-contained
// effect.
const VERTEX_SHADER = `attribute vec2 a_position;
varying vec2 v_texCoord;
void main() {
  v_texCoord = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `precision highp float;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
varying vec2 v_texCoord;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }

float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i  = floor(v + dot(v, C.yy) );
    vec2 x0 = v -   i + dot(i, C.xx);
    vec2 i1;
    i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 )) + i.x + vec3(0.0, i1.x, 1.0 ));
    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
    m = m*m ;
    m = m*m ;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
    vec3 g;
    g.x  = a0.x  * x0.x  + h.x  * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
}

void main() {
    vec2 uv = v_texCoord;
    vec2 m = u_mouse / u_resolution;
    float t = u_time * 0.2;
    float n1 = snoise(uv * 3.0 + t + snoise(uv * 1.5 - t));
    float n2 = snoise(uv * 5.0 - t * 0.8 + m * 0.5);
    vec3 color1 = vec3(0.02, 0.02, 0.03);
    vec3 color2 = vec3(0.0, 0.94, 1.0) * 0.15;
    vec3 color3 = vec3(0.75, 0.0, 1.0) * 0.1;
    float mask1 = smoothstep(-0.2, 0.8, n1);
    float mask2 = smoothstep(-0.5, 0.5, n2);
    vec3 finalColor = mix(color1, color2, mask1);
    finalColor = mix(finalColor, color3, mask2 * 0.5);
    float scanline = sin(uv.y * u_resolution.y * 0.5) * 0.02;
    finalColor += scanline;
    gl_FragColor = vec4(finalColor, 1.0);
}`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

interface ShaderBackgroundProps {
  className?: string;
}

/**
 * Full-bleed ambient background. Renders one static frame (no rAF loop,
 * no mouse listener) when the user prefers reduced motion — the visual
 * mood survives, the motion doesn't.
 */
export function ShaderBackground({ className }: ShaderBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const gl = canvas.getContext("webgl") ?? canvas.getContext("experimental-webgl");
    if (!gl || !(gl instanceof WebGLRenderingContext)) return;
    // Re-bind as a concretely-typed const: the `instanceof` narrowing above
    // doesn't survive into the nested closures (syncSize/draw) below.
    const webgl: WebGLRenderingContext = gl;

    function syncSize() {
      if (!canvas) return;
      const w = canvas.clientWidth || 1280;
      const h = canvas.clientHeight || 720;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }

    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(canvas);
    syncSize();

    const vertexShader = compileShader(webgl, webgl.VERTEX_SHADER, VERTEX_SHADER);
    const fragmentShader = compileShader(webgl, webgl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = webgl.createProgram();
    if (!program || !vertexShader || !fragmentShader) return;
    webgl.attachShader(program, vertexShader);
    webgl.attachShader(program, fragmentShader);
    webgl.linkProgram(program);
    webgl.useProgram(program);

    const buffer = webgl.createBuffer();
    webgl.bindBuffer(webgl.ARRAY_BUFFER, buffer);
    webgl.bufferData(webgl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), webgl.STATIC_DRAW);
    const positionLoc = webgl.getAttribLocation(program, "a_position");
    webgl.enableVertexAttribArray(positionLoc);
    webgl.vertexAttribPointer(positionLoc, 2, webgl.FLOAT, false, 0, 0);

    const uTime = webgl.getUniformLocation(program, "u_time");
    const uRes = webgl.getUniformLocation(program, "u_resolution");
    const uMouse = webgl.getUniformLocation(program, "u_mouse");

    const mouse = { x: canvas.width / 2, y: canvas.height / 2 };
    function handleMouseMove(event: MouseEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width && rect.height) {
        const nx = (event.clientX - rect.left) / rect.width;
        const ny = 1.0 - (event.clientY - rect.top) / rect.height;
        mouse.x = nx * canvas.width;
        mouse.y = ny * canvas.height;
      }
    }
    if (!prefersReducedMotion) {
      window.addEventListener("mousemove", handleMouseMove);
    }

    let rafId = 0;
    function draw(t: number) {
      if (!canvas) return;
      webgl.viewport(0, 0, canvas.width, canvas.height);
      if (uTime) webgl.uniform1f(uTime, t * 0.001);
      if (uRes) webgl.uniform2f(uRes, canvas.width, canvas.height);
      if (uMouse) webgl.uniform2f(uMouse, mouse.x, mouse.y);
      webgl.drawArrays(webgl.TRIANGLE_STRIP, 0, 4);
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    }
    draw(prefersReducedMotion ? 4000 : 0);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className ?? "pointer-events-none absolute inset-0 h-full w-full"}
    />
  );
}
