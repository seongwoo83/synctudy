import { useEffect, useRef } from "react";
import styles from "./landing.module.scss";

const STRANDS = 13;
/** 강조색으로 그리는 선. 나머지는 바탕에 묻히는 굵은 선이다. */
const ACCENTED = new Set([2, 6, 10]);
const STEP = 16;

type Scene = { width: number; height: number; time: number; merge: number };

const smooth = (value: number) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};
const mix = (from: number, to: number, ratio: number) => from + (to - from) * ratio;

/** 선들이 모이는 점. 스크롤할수록(merge 0 → 1) 화면 밖에서 안으로 들어온다. */
function focusOf({ width, height, merge }: Scene) {
  const y = height * mix(0.55, 0.5, merge);
  if (width >= 768) return { x: width * mix(1.2, 0.84, merge), y };
  // 좁은 화면에서는 문구를 지나는 동안 밖에 있다가, 마지막 문구와 버튼 사이의 한가운데로 들어온다.
  const arrived = smooth((merge - 0.8) / 0.2);
  return { x: width * mix(mix(1.2, 1.1, merge), 0.5, arrived), y };
}

function strandY(index: number, x: number, scene: Scene): number {
  const { width, height, time, merge } = scene;
  const focus = focusOf(scene);
  const gathered = smooth(1 - (focus.x - x) / (width * mix(0.85, 0.7, merge)));
  const lane = height * mix(-0.05, 1.05, index / (STRANDS - 1));
  const wave =
    Math.sin(x / 260 + time * 0.5 + index * 1.7) * 26 +
    Math.sin(x / 130 - time * 0.35 + index * 2.9) * 9;
  return mix(lane + wave, focus.y, gathered);
}

function draw(context: CanvasRenderingContext2D, scene: Scene, surface: string, accent: string) {
  const { width, height, time, merge } = scene;
  const focus = focusOf(scene);
  const end = Math.min(focus.x, width + STEP);
  context.clearRect(0, 0, width, height);
  context.lineCap = "round";
  context.lineJoin = "round";

  // 강조색 선이 굵은 선에 가려지지 않도록 나중에 그린다.
  for (const accented of [false, true]) {
    context.strokeStyle = accented ? accent : surface;
    context.lineWidth = accented ? 2 : 14;
    for (let index = 0; index < STRANDS; index += 1) {
      if (ACCENTED.has(index) !== accented) continue;
      context.beginPath();
      for (let x = -STEP; x < end; x += STEP) context.lineTo(x, strandY(index, x, scene));
      context.lineTo(end, strandY(index, end, scene));
      context.stroke();
    }
  }

  // 선을 따라 흘러가 한 점으로 들어가는 알갱이
  context.fillStyle = accent;
  for (let index = 0; index < STRANDS; index += 1) {
    const progress = (time * (0.045 + (index % 4) * 0.008) + index * 0.381) % 1;
    const x = progress * focus.x;
    context.beginPath();
    context.arc(x, strandY(index, x, scene), 5, 0, Math.PI * 2);
    context.fill();
  }

  const radius = Math.min(width, height) * 0.055 * merge * (1 + Math.sin(time * 1.6) * 0.05);
  context.beginPath();
  context.arc(focus.x, focus.y, radius, 0, Math.PI * 2);
  context.fill();
}

function scrollProgress(): number {
  const { scrollHeight, clientHeight } = document.documentElement;
  const distance = scrollHeight - clientHeight;
  return distance > 0 ? smooth(window.scrollY / distance) : 0;
}

/** 여러 갈래의 선이 흘러가다 하나로 모이는 배경 */
export function Flow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const colors = getComputedStyle(canvas);
    const scene: Scene = { width: 0, height: 0, time: 0, merge: scrollProgress() };
    let previous = performance.now();
    let frame = 0;

    // 탭이 가려지면 브라우저가 requestAnimationFrame을 멈추므로 따로 멈추지 않는다.
    function render(now: number) {
      frame = requestAnimationFrame(render);
      const elapsed = Math.min(0.05, Math.max(0, (now - previous) / 1000));
      previous = now;
      if (reduced.matches) {
        // 움직임 줄이기를 켠 사용자에게는 모이는 모습을 멈춘 그림으로 보여준다.
        scene.time = 0;
        scene.merge = 0.5;
      } else {
        scene.time += elapsed;
        scene.merge = mix(scene.merge, scrollProgress(), 1 - Math.exp(-elapsed * 6));
      }
      // 화면 모드가 바뀌어도 따라가도록 색은 그릴 때마다 읽는다.
      draw(
        context as CanvasRenderingContext2D,
        scene,
        colors.getPropertyValue("--surface"),
        colors.getPropertyValue("--accent"),
      );
    }

    const observer = new ResizeObserver(() => {
      const ratio = Math.min(2, window.devicePixelRatio);
      scene.width = canvas.clientWidth;
      scene.height = canvas.clientHeight;
      canvas.width = Math.round(scene.width * ratio);
      canvas.height = Math.round(scene.height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    });
    observer.observe(canvas);
    frame = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <div aria-hidden="true" className={styles.flow}>
      <canvas ref={ref} />
    </div>
  );
}
