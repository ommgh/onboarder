import { scaleLinear } from "d3-scale";
import { area, curveMonotoneX, line } from "d3-shape";

// A fortnight of sample sales for a single kirana: steady counter sales plus the
// online orders that started after going live on ONDC (day 6).
const DATA: Array<[counter: number, online: number]> = [
  [2100, 0],
  [2380, 0],
  [1960, 0],
  [2440, 0],
  [2610, 0],
  [2290, 420],
  [2520, 760],
  [2700, 980],
  [2480, 1240],
  [2860, 1510],
  [3020, 1380],
  [2750, 1820],
  [3140, 2060],
  [3310, 2390],
];

const W = 480;
const H = 210;
const x = scaleLinear([0, DATA.length - 1], [2, W - 2]);
const y = scaleLinear([0, 3600], [H - 2, 6]);

const SERIES = [
  { i: 0, color: "var(--chart-2)", fill: 0.28, label: "Counter" },
  { i: 1, color: "var(--chart-1)", fill: 0.16, label: "Online" },
] as const;

/** Drawn on the server: this one is a picture, so it ships no chart code. */
export function SalesPreview() {
  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Counter sales hold steady while online sales climb from day six"
        className="block h-auto w-full"
      >
        {[900, 1800, 2700].map((v) => (
          <line
            key={v}
            x1="0"
            x2={W}
            y1={y(v)}
            y2={y(v)}
            stroke="var(--chart-grid)"
          />
        ))}
        {SERIES.map((s) => {
          const at = (_: unknown, n: number) => x(n);
          const v = (d: [number, number]) => y(d[s.i]);
          const last = DATA[DATA.length - 1];
          return (
            <g key={s.label}>
              <path
                d={
                  area<[number, number]>()
                    .x(at)
                    .y0(H)
                    .y1(v)
                    .curve(curveMonotoneX)(DATA) ?? ""
                }
                fill={s.color}
                opacity={s.fill}
              />
              <path
                d={
                  line<[number, number]>().x(at).y(v).curve(curveMonotoneX)(
                    DATA,
                  ) ?? ""
                }
                fill="none"
                stroke={s.color}
                strokeWidth="2.25"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <circle
                cx={x(DATA.length - 1) - 2}
                cy={v(last)}
                r="4"
                fill={s.color}
              />
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>1 Oct</span>
        <span>14 Oct</span>
      </figcaption>
    </figure>
  );
}
