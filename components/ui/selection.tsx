import { useLayoutEffect, useRef } from "react";

// Only the highlight moves. Selection, focus and the content update immediately.
export function Selection({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const motion = useRef({ x: 0, speed: 0, width: 0, rate: 0 });
  useLayoutEffect(() => {
    const thumb = ref.current!;
    const group = thumb.parentElement!;
    const active = group.querySelector<HTMLButtonElement>(
      'button[aria-pressed="true"]',
    );
    if (!active) {
      motion.current.width = 0;
      thumb.hidden = true;
      return;
    }
    thumb.hidden = false;
    const state = motion.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = performance.now();
    let left = active.offsetLeft,
      width = active.offsetWidth;
    thumb.style.width = width + "px";
    function paint() {
      thumb.style.transform = `translateX(${state.x}px) scaleX(${state.width / width})`;
    }
    function snap() {
      cancelAnimationFrame(frame);
      if (!active?.offsetWidth) return;
      state.speed = state.rate = 0;
      width = state.width = active.offsetWidth;
      left = state.x = active.offsetLeft;
      thumb.style.width = state.width + "px";
      thumb.style.transform = `translateX(${state.x}px)`;
    }
    // Exact critical damping, with both velocities retained on fast reversals.
    function tick(now: number) {
      const dt = Math.max(0, now - last) / 1000;
      last = now;
      const omega = (2 * Math.PI) / 0.29;
      const decay = Math.exp(-omega * dt);
      const dx = state.x - left,
        dw = state.width - width;
      const vx = state.speed + omega * dx,
        vw = state.rate + omega * dw;
      state.x = left + (dx + vx * dt) * decay;
      state.width = width + (dw + vw * dt) * decay;
      state.speed = (state.speed - omega * vx * dt) * decay;
      state.rate = (state.rate - omega * vw * dt) * decay;
      if (
        Math.abs(dx) + Math.abs(dw) < 0.2 &&
        Math.abs(state.speed) + Math.abs(state.rate) < 4
      ) {
        snap();
        return;
      }
      paint();
      frame = requestAnimationFrame(tick);
    }
    if (
      !state.width ||
      !width ||
      reduced.matches ||
      document.documentElement.dataset.motion === "reduced"
    )
      snap();
    else tick(last);
    const resize = new ResizeObserver(() => {
      if (active.offsetLeft !== left || active.offsetWidth !== width) snap();
    });
    for (const child of group.querySelectorAll("button")) resize.observe(child);
    resize.observe(group);
    reduced.addEventListener("change", snap);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      reduced.removeEventListener("change", snap);
    };
  }, [value]);
  return <span ref={ref} className="selection" aria-hidden="true" />;
}
