import { useEffect, useState, useRef } from "react";
import { geoEquirectangular, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import atlas from "world-atlas/countries-50m.json";
import type { Row } from "./schema";
const world = feature(atlas as any, atlas.objects.countries as any);
export function ProjectMap({
  sites,
  open,
  show,
}: {
  sites: Row[];
  open: (n: number) => void;
  show: (r: Row, n: string) => string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [sites.length]);
  const points = sites.filter((s) => s.d.Širina && s.d.Dužina);
  const coords = points.map((s) => [Number(s.d.Dužina), Number(s.d.Širina)]);
  const bounds = coords.length ? coords : [[14, 47]];
  const fit: GeoJSON.MultiPoint = {
    type: "MultiPoint",
    coordinates: bounds.flatMap(([x, y]) => [
      [x - 1.5, y - 1],
      [x + 1.5, y + 1],
    ]),
  };
  const proj = geoEquirectangular()
    .fitExtent(
      [
        [34, 34],
        [866, 386],
      ],
      fit,
    )
    .clipExtent([
      [0, 0],
      [900, 420],
    ]);
  const path = geoPath(proj)(world),
    xy = coords.map(([x, y]) => proj([x, y]));
  const markers: number[][] = [];
  const scale = 900 / (width || 900);
  const clamp = (n: number, max: number) =>
    Math.min(max - 24 * scale, Math.max(24 * scale, n));
  for (const point of xy) {
    if (!point) {
      markers.push([]);
      continue;
    }
    let [x, y] = point;
    let best = Infinity;
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const a = clamp(point[0] + i * 25 * scale, 900),
          b = clamp(point[1] + j * 25 * scale, 420);
        const loss =
          Math.hypot(a - point[0], b - point[1]) +
          markers.filter(([u, v]) => Math.hypot(u - a, v - b) < 47 * scale)
            .length *
            1000;
        if (loss < best) {
          best = loss;
          x = a;
          y = b;
        }
      }
    markers.push([x, y]);
  }
  return (
    <section className="map">
      <h3>Raspoređeni radnici</h3>
      <p>
        Aktivni zaposleni s dodijeljenim projektom. Fizička prisutnost se ne
        prati.
      </p>
      {points.length > 0 && (
        <>
          <div className="geo" ref={box}>
            <svg viewBox="0 0 900 420" role="img" aria-label="Karta gradilišta">
              <path
                fill="#e8eee9"
                stroke="#97acb0"
                strokeWidth={1.5}
                d={path || ""}
              />
              {xy.map(
                (p, i) =>
                  p && (
                    <g key={i}>
                      <line
                        x1={p[0]}
                        y1={p[1]}
                        x2={markers[i][0]}
                        y2={markers[i][1]}
                        stroke="#952230"
                        strokeWidth={scale * 1.5}
                      />
                      <circle
                        cx={p[0]}
                        cy={p[1]}
                        r={scale * 3}
                        fill="#952230"
                      />
                    </g>
                  ),
              )}
            </svg>
            {points.map((s, i) => {
              const p = xy[i] && markers[i];
              return (
                p && (
                  <button
                    key={s.id}
                    style={{ left: p[0] / 9 + "%", top: p[1] / 4.2 + "%" }}
                    title={s.d.Naziv + " · " + show(s, "Status")}
                    aria-label={
                      s.d.Naziv +
                      " · " +
                      s.d.Status +
                      " · raspoređeni " +
                      s.d._count
                    }
                    onClick={() => open(s.id)}
                  >
                    {s.d._count}
                  </button>
                )
              );
            })}
          </div>
          <small>Podloga Natural Earth · world-atlas</small>
        </>
      )}
      {sites.map((r) => (
        <button className="line" key={r.id} onClick={() => open(r.id)}>
          <span>
            <b>{r.d.Naziv}</b>
            <br />
            {r.d.Mjesto} · {show(r, "Status")}
            {!r.d.Širina && " · Bez koordinata"}
          </span>
          <em>Raspoređeni · {r.d._count}</em>
        </button>
      ))}
    </section>
  );
}
