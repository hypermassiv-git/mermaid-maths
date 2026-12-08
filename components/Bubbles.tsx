/**
 * A few soft bubbles drifting up behind every screen, like Wisdom of the Wind's motes. Purely decorative: no pointer events,
 * hidden from screen readers, and still (not removed) when someone prefers reduced motion.
 * Positions are fixed numbers, not random, so the server and browser render the same thing.
 */
const BUBBLES: { left: number; size: number; dur: number; delay: number; drift: number }[] = [
  { left: 6, size: 10, dur: 19, delay: 0, drift: 14 },
  { left: 13, size: 18, dur: 26, delay: 6, drift: -18 },
  { left: 21, size: 7, dur: 17, delay: 11, drift: 10 },
  { left: 29, size: 13, dur: 23, delay: 3, drift: -12 },
  { left: 38, size: 6, dur: 15, delay: 14, drift: 8 },
  { left: 47, size: 22, dur: 30, delay: 9, drift: 20 },
  { left: 55, size: 9, dur: 18, delay: 1, drift: -10 },
  { left: 63, size: 15, dur: 24, delay: 16, drift: 16 },
  { left: 71, size: 8, dur: 16, delay: 5, drift: -8 },
  { left: 79, size: 19, dur: 28, delay: 12, drift: -20 },
  { left: 87, size: 11, dur: 21, delay: 8, drift: 12 },
  { left: 94, size: 7, dur: 17, delay: 18, drift: -6 },
];

export function Bubbles() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      {/* The same soft glow behind the title as Wisdom of the Wind and Hook's Nook. */}
      <div className="absolute left-1/2 top-24 h-72 w-[42rem] max-w-[120vw] -translate-x-1/2">
        <div className="glow-pulse h-full w-full rounded-full bg-violet/25 blur-3xl" />
      </div>
      {BUBBLES.map((b, i) => (
        <span
          key={i}
          className="bubble"
          style={
            {
              left: `${b.left}%`,
              width: b.size,
              height: b.size,
              "--dur": `${b.dur}s`,
              "--delay": `-${b.delay}s`,
              "--drift": `${b.drift}px`,
              // Where it rests when motion is reduced: spread from near the top to near the bottom.
              "--rest": 8 + ((i * 37) % 84),
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
