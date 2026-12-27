import { StatusBadge } from "./badge";
import { useEffect, useState, useRef } from "react";
import type { Row } from "./schema";
import type { Map as LeafMap, LatLngTuple } from "leaflet";
import { feature } from "topojson-client";
import land from "world-atlas/land-50m.json";

type City = [string, number, number, number, string];
type Base = {
  cities: City[];
  roads: LatLngTuple[][];
  lakes: LatLngTuple[][];
  rivers: LatLngTuple[][];
  borders: LatLngTuple[][];
};
let pending: Promise<Base> | undefined;
function regional(): Promise<Base> {
  return (pending ??= fetch("/regional-v1.json")
    .then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    })
    .catch(() => {
      pending = undefined;
      throw Error();
    }));
}
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll("đ", "d");
export function CityPicker() {
  const [found, set] = useState<City[]>(),
    [note, tell] = useState("");
  return (
    <div className="cityPick">
      <button
        type="button"
        className="soft"
        onClick={async (e) => {
          const name = fold(
            String(
              new FormData(e.currentTarget.form!).get("Mjesto") || "",
            ).trim(),
          );
          set(undefined);
          if (name.length < 2) {
            tell("Upišite naziv mjesta.");
            return;
          }
          try {
            const matches = (await regional()).cities
              .filter((c) => fold(c[0]).startsWith(name))
              .sort(
                (a, b) =>
                  Number(fold(b[0]) === name) - Number(fold(a[0]) === name),
              )
              .slice(0, 8);
            set(matches);
            tell(
              matches.length
                ? "Odaberite centar grada ili ručno unesite tačne koordinate."
                : "Grad nije pronađen. Upišite koordinate ručno.",
            );
          } catch {
            tell("Popis gradova trenutno nije dostupan.");
          }
        }}
      >
        Pronađi grad na karti
      </button>
      <div role="status">{note}</div>
      {found?.map(([name, lat, lng, , code]) => (
        <button
          key={lat + ":" + lng}
          type="button"
          className="soft"
          onClick={(e) => {
            const f = e.currentTarget.form!;
            for (const [k, v] of Object.entries({
              Mjesto: name,
              Širina: lat,
              Dužina: lng,
            }))
              (f.elements.namedItem(k) as HTMLInputElement).value = String(v);
            set(undefined);
            tell(
              "Odabran centar grada · " +
                name +
                " (" +
                code +
                "). Provjerite državu i sačuvajte projekt.",
            );
          }}
        >
          {name} · {code} · {lat}, {lng}
        </button>
      ))}
    </div>
  );
}
export function ProjectMap({
  sites,
  open,
  show,
}: {
  sites: Row[];
  open: (n: number) => void;
  show: (r: Row, n: string) => string;
}) {
  const ref = useRef<HTMLDivElement>(null),
    map = useRef<LeafMap | null>(null),
    reset = useRef(() => {}),
    go = useRef(open);
  go.current = open;
  const [failed, fail] = useState(false);
  const points = sites.filter((s) => s.d.Širina && s.d.Dužina);
  const signature = JSON.stringify(
    points.map((s) => [
      s.id,
      s.d.Širina,
      s.d.Dužina,
      s.d.Mjesto,
      s.d.Naziv,
      s.d._count,
      s.d.Status,
    ]),
  );
  useEffect(() => {
    let gone = false,
      watch: ResizeObserver | undefined;
    if (!ref.current || !points.length) return;
    fail(false);
    Promise.all([import("leaflet"), regional()])
      .then(([L, base]) => {
        if (gone || !ref.current) return;
        const m = (map.current = L.map(ref.current, {
          preferCanvas: true,
          attributionControl: false,
          minZoom: 3,
          maxZoom: 12,
          zoomSnap: 0.25,
          zoomDelta: 1,
          zoomControl: false,
          scrollWheelZoom: true,
          worldCopyJump: true,
        }));
        L.control
          .zoom({
            position: "topright",
            zoomInTitle: "Približi",
            zoomOutTitle: "Udalji",
          })
          .addTo(m);
        const coords = points.map(
          (s) => [Number(s.d.Širina), Number(s.d.Dužina)] as LatLngTuple,
        );
        const fit = () =>
          m.fitBounds(L.latLngBounds(coords), {
            paddingTopLeft: [32, 64],
            paddingBottomRight: [36, 64],
            maxZoom: 9,
            animate: false,
          });
        reset.current = fit;
        fit();
        L.geoJSON(feature(land as any, land.objects.land as any) as any, {
          interactive: false,
          style: { stroke: false, fillColor: "#e7efdc", fillOpacity: 1 },
        }).addTo(m);
        const layer = L.layerGroup().addTo(m),
          names = L.layerGroup().addTo(m);
        const title = (str: string) => {
          const el = document.createElement("span");
          el.textContent = str;
          return el;
        };
        const markers = points.map((s, i) => {
          const el = document.createElement("span");
          const count = document.createElement("b");
          count.textContent = s.d._count;
          el.append(count);
          const label =
            s.d.Mjesto +
            " · " +
            s.d.Naziv +
            " · " +
            s.d.Status +
            " · Raspoređeni " +
            s.d._count;
          const marker = L.marker(coords[i], {
            title: label,
            icon: L.divIcon({
              className: "sitePin",
              html: el,
              iconSize: [44, 44],
              iconAnchor: [22, 42],
            }),
            riseOnHover: true,
          }).addTo(m);
          marker.getElement()?.setAttribute("aria-label", label);
          marker.on("click", () => go.current(s.id));
          return marker;
        });
        function draw() {
          const bounds = m.getBounds().pad(0.12),
            z = m.getZoom(),
            size = m.getSize();
          layer.clearLayers();
          names.clearLayers();
          const drawLines = (
            lines: LatLngTuple[][],
            color: string,
            weight: number,
            dashArray?: string,
          ) => {
            const visible = lines.filter(
              (a) =>
                a.some((v) => bounds.contains(v)) ||
                L.latLngBounds(a).intersects(bounds),
            );
            L.polyline(visible, {
              color,
              weight,
              dashArray,
              interactive: false,
              smoothFactor: 1.25,
            }).addTo(layer);
          };
          if (z >= 5) {
            for (const ring of base.lakes)
              if (L.latLngBounds(ring).intersects(bounds))
                L.polygon(ring, {
                  fillColor: "#9dcfe6",
                  fillOpacity: 1,
                  stroke: false,
                  interactive: false,
                }).addTo(layer);
            drawLines(base.rivers, "#89c5e5", z >= 8 ? 2 : 1.2);
            if (z >= 5.5) {
              drawLines(base.roads, "#fffdf5", z >= 8 ? 4 : 2.5);
              drawLines(base.roads, "#e5b55e", z >= 8 ? 2 : 1);
            }
          }
          drawLines(base.borders, "#8c859d", 1.4, "5 3");
          const used = [[size.x - 67, 0, size.x, 116]];
          const projectNames = new Set(points.map((s) => fold(s.d.Mjesto)));
          for (const marker of markers) {
            const { x, y } = m.latLngToContainerPoint(marker.getLatLng());
            used.push([x - 22, y - 43, x + 22, y + 1]);
          }
          const put = (name: string, at: LatLngTuple, site: boolean) => {
            const { x, y } = m.latLngToContainerPoint(at),
              w = 8 + name.length * 7;
            for (const [a, b] of site
              ? [
                  [x - w / 2, y + 4],
                  [x - w - 24, y - 30],
                  [x + 24, y - 30],
                  [x - w / 2, y - 66],
                ]
              : [
                  [x + 5, y - 11],
                  [x - w - 5, y - 11],
                ]) {
              if (
                a < 2 ||
                b < 0 ||
                a + w > size.x ||
                b + 22 > size.y ||
                used.some(
                  ([l, t, r, d]) => a < r && a + w > l && b < d && b + 22 > t,
                )
              )
                continue;
              used.push([a - 4, b - 2, a + w + 4, b + 24]);
              if (!site)
                L.circleMarker(at, {
                  radius: 2.5,
                  color: "#607383",
                  fillOpacity: 1,
                  weight: 1,
                  interactive: false,
                }).addTo(layer);
              L.marker(at, {
                interactive: false,
                keyboard: false,
                zIndexOffset: -1000,
                icon: L.divIcon({
                  className: site ? "placeLabel projectPlace" : "placeLabel",
                  html: title(name),
                  iconSize: [w, 22],
                  iconAnchor: [x - a, y - b],
                }),
              }).addTo(names);
              break;
            }
          };
          points.forEach((s, i) => put(s.d.Mjesto, coords[i], true));
          for (const [name, lat, lng, pop] of base.cities) {
            if (pop < Math.max(0, 250000 / 2 ** (z - 5) - 7000)) break;
            if (bounds.contains([lat, lng]) && !projectNames.has(fold(name)))
              put(name, [lat, lng], false);
          }
        }
        draw();
        m.on("moveend", draw);
        watch = new ResizeObserver(() => {
          m.invalidateSize({ pan: false });
          draw();
        });
        watch.observe(ref.current);
      })
      .catch(() => {
        if (!gone) fail(true);
      });
    return () => {
      gone = true;
      watch?.disconnect();
      map.current?.remove();
      map.current = null;
    };
  }, [signature]);
  return (
    <section className="map">
      <div className="mapHead">
        <h3>Raspoređeni radnici</h3>
        {!!points.length && (
          <button className="soft" onClick={() => reset.current()}>
            Sva gradilišta
          </button>
        )}
      </div>
      <p>
        Broj na oznaci prikazuje aktivne rasporede. Fizička prisutnost se ne
        prati.
      </p>
      {points.length > 0 && (
        <>
          <div ref={ref} className="realMap" aria-label="Karta gradilišta" />
          {failed && (
            <p role="alert">Karta nije dostupna. Koristite popis gradilišta.</p>
          )}
          <div className="mapCredit">
            Regionalna karta · Natural Earth ·{" "}
            <a
              href="https://www.geonames.org/"
              rel="noreferrer"
              target="_blank"
            >
              GeoNames
            </a>{" "}
            (
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 4.0
            </a>
            ) · Leaflet
          </div>
        </>
      )}
      {sites.map((r) => (
        <div key={r.id} className="siteLine">
          <button className="line" onClick={() => open(r.id)}>
            <span>
              <b>{r.d.Naziv}</b>
              <br />
              {r.d.Mjesto} ·{" "}
              <StatusBadge status={r.d.Status} text={show(r, "Status")} />
              {!r.d.Širina && " · Bez koordinata"}
            </span>
            <em className="siteCrew">Raspoređeni · {r.d._count}</em>
          </button>
          {r.d.Širina && r.d.Dužina && (
            <button
              className="soft"
              onClick={() => {
                map.current?.setView([+r.d.Širina, +r.d.Dužina], 10);
                ref.current?.scrollIntoView({ block: "center" });
              }}
            >
              Prikaži na karti
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
