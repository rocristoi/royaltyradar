import "server-only";

import { geoConicConformal, geoPath } from "d3-geo";
import type { Feature, Geometry, MultiPoint } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";

import type { MapGeometry } from "./types";

/** ISO 3166 numeric id -> our territory code. */
const TERRITORY_IDS: Record<string, string> = { "642": "RO", "276": "DE", "792": "TR", "250": "FR" };

/** Where each territory's label sits (lon, lat): mainland centres, so France ignores its overseas parts. */
const LABEL_AT: Record<string, [number, number]> = {
  RO: [25.0, 45.9],
  DE: [10.4, 51.0],
  TR: [34.5, 39.0],
  FR: [2.4, 46.6],
};

/** The view: western Europe to eastern Turkey. */
const VIEW: MultiPoint = {
  type: "MultiPoint",
  coordinates: [
    [-6, 36],
    [44, 36],
    [44, 56],
    [-6, 56],
  ],
};

let cached: MapGeometry | null = null;

/** Country outlines for the map, projected once on the server: the client gets path strings only. */
export function europeMap(width = 960, height = 640): MapGeometry {
  if (cached) return cached;

  const topology = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const countries = feature(topology, topology.objects.countries).features as Feature<Geometry, { name: string }>[];

  const projection = geoConicConformal()
    .rotate([-17, 0])
    .parallels([38, 56])
    .fitExtent(
      [
        [12, 12],
        [width - 12, height - 12],
      ],
      VIEW,
    );
  const path = geoPath(projection).digits(1);

  // Keep countries that touch the view; drop the rest of the world.
  const near = (f: Feature<Geometry>) => {
    const [[x0, y0], [x1, y1]] = path.bounds(f);
    return x1 > 0 && y1 > 0 && x0 < width && y0 < height;
  };

  const shapes = countries.filter(near).map((f, i) => ({
    id: f.id === undefined ? `x${i}` : String(f.id), // a few disputed areas have no ISO id
    name: f.properties.name,
    territory: TERRITORY_IDS[String(f.id)] ?? null,
    d: path(f) ?? "",
  }));

  const labels = Object.entries(LABEL_AT).map(([territory, lonLat]) => {
    const [x, y] = projection(lonLat) ?? [0, 0];
    return { territory, x: Math.round(x), y: Math.round(y) };
  });

  cached = { width, height, shapes, labels };
  return cached;
}
