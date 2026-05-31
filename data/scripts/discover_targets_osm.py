#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Discover OSM destinations/facilities from a user-provided target list.

This script is a "discovery only" step:
- does NOT write DB
- does NOT create synthetic link roads
- foods are collected ONLY from OSM amenity tags

Input:
  --targets-file data/raw/manual_targets.json

Output:
  --output data/cleaned/discovery_report.json
"""

from __future__ import annotations

import argparse
import json
import re
import time
import urllib.parse
import urllib.request
from dataclasses import asdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

from build_real_dataset import (  # type: ignore
    Candidate,
    build_full_road_graph,
    element_point,
    expand_bbox,
    haversine_m,
    map_category,
    normalize_name,
    overpass,
    query_internal,
    safe_name,
)


ROOT = Path(__file__).resolve().parents[2]
DEFAULT_OUTPUT = ROOT / "data" / "cleaned" / "discovery_report.json"
DEFAULT_FACILITY_FLAT = ROOT / "data" / "cleaned" / "discovery_facilities_flat.json"

NOMINATIM_BASE = "https://nominatim.openstreetmap.org/search"
NOMINATIM_UA = "TracelDiscovery/1.0 (manual-target-osm-discovery)"
NOMINATIM_MIN_INTERVAL_S = 1.05

_last_nominatim_ts = 0.0


def _nominatim_search(q: str, limit: int = 1) -> List[Dict[str, Any]]:
    global _last_nominatim_ts
    wait = 1.2
    last_err: Optional[Exception] = None
    for _ in range(5):
        now = time.time()
        wait_s = NOMINATIM_MIN_INTERVAL_S - (now - _last_nominatim_ts)
        if wait_s > 0:
            time.sleep(wait_s)

        params = {
            "q": q,
            "format": "jsonv2",
            "limit": str(limit),
            "accept-language": "zh-CN",
        }
        url = f"{NOMINATIM_BASE}?{urllib.parse.urlencode(params)}"
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": NOMINATIM_UA,
                "Accept": "application/json",
            },
            method="GET",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                raw = resp.read().decode("utf-8")
                _last_nominatim_ts = time.time()
                return json.loads(raw)
        except Exception as err:  # noqa: BLE001
            last_err = err
            time.sleep(wait)
            wait = min(wait * 1.8, 12.0)
    raise RuntimeError(f"Nominatim request failed: {last_err}") from last_err


def _to_bounds(row: Dict[str, Any], default_pad_deg: float = 0.006) -> Tuple[float, float, float, float]:
    bb = row.get("boundingbox")
    if isinstance(bb, list) and len(bb) == 4:
        s = float(bb[0])
        n = float(bb[1])
        w = float(bb[2])
        e = float(bb[3])
        return (s, w, n, e)
    lat = float(row["lat"])
    lon = float(row["lon"])
    return (lat - default_pad_deg, lon - default_pad_deg, lat + default_pad_deg, lon + default_pad_deg)


def _split_aliases(name: str) -> List[str]:
    s = safe_name(name)
    if not s:
        return []
    parts = re.split(r"[\\/／]", s)
    out = [safe_name(x) for x in parts if safe_name(x)]
    return out or [s]


def _extra_aliases(name: str) -> List[str]:
    extras = {
        "上海交通大学": ["上海交通大学闵行校区", "上海交通大学徐汇校区", "Shanghai Jiao Tong University"],
        "东北师范大学": ["东北师范大学本部", "Northeast Normal University"],
        "石河子大学": ["石河子大学", "Shihezi University"],
        "武隆天生三桥": ["天生三桥", "武隆天坑", "Three Natural Bridges"],
        "长江三峡": ["三峡", "长江三峡风景区", "Three Gorges"],
        "净月潭国家森林公园": ["净月潭", "净月潭公园"],
        "老虎滩海洋公园": ["老虎滩", "大连老虎滩", "Tiger Beach Ocean Park"],
        "夫子庙秦淮河风光带": ["夫子庙", "秦淮河", "Confucius Temple"],
        "厦门园林植物园": ["万石植物园", "厦门植物园", "Xiamen Botanical Garden"],
        "景德镇古窑民俗博览区": ["古窑民俗博览区", "景德镇古窑", "Ancient Kiln"],
        "嵩山少林寺": ["少林寺", "嵩山景区", "Shaolin Temple"],
        "西双版纳热带雨林": ["西双版纳", "热带雨林", "Xishuangbanna Tropical Rainforest"],
        "鸟巢/国家体育场": ["国家体育场", "鸟巢"],
        "水立方/国家游泳中心": ["国家游泳中心", "水立方"],
        "三孔（孔庙孔府孔林）": ["孔庙孔府孔林", "三孔"],
        "兵马俑/秦始皇陵": ["兵马俑", "秦始皇陵"],
        "中国石油大学（华东）": ["中国石油大学", "中国石油大学华东"],
        "中国地质大学（武汉）": ["中国地质大学", "中国地质大学武汉"],
        "香港中文大学（深圳）": ["香港中文大学深圳", "香港中文大学(深圳)"],
        "哈尔滨工业大学（威海）": ["哈尔滨工业大学威海", "哈工大威海"],
    }
    return extras.get(name, [])


def _regex_for_names(names: Sequence[str]) -> str:
    escaped = [re.escape(x) for x in names if x]
    if not escaped:
        return "^$"
    return "^(" + "|".join(escaped) + ")$"


def _candidate_query(kind: str, city_lat: float, city_lon: float, name_regex: str, radius_m: int) -> str:
    if kind == "campus":
        return f"""
[out:json][timeout:90];
(
  node["amenity"~"university|college"]["name"~"{name_regex}"](around:{radius_m},{city_lat},{city_lon});
  way["amenity"~"university|college"]["name"~"{name_regex}"](around:{radius_m},{city_lat},{city_lon});
  relation["amenity"~"university|college"]["name"~"{name_regex}"](around:{radius_m},{city_lat},{city_lon});
);
out tags center bb qt;
"""

    return f"""
[out:json][timeout:90];
(
  node["tourism"~"attraction|museum|theme_park|zoo|aquarium"]["name"~"{name_regex}"](around:{radius_m},{city_lat},{city_lon});
  way["tourism"~"attraction|museum|theme_park|zoo|aquarium"]["name"~"{name_regex}"](around:{radius_m},{city_lat},{city_lon});
  relation["tourism"~"attraction|museum|theme_park|zoo|aquarium"]["name"~"{name_regex}"](around:{radius_m},{city_lat},{city_lon});
  node["leisure"~"park|garden"]["name"~"{name_regex}"](around:{radius_m},{city_lat},{city_lon});
  way["leisure"~"park|garden"]["name"~"{name_regex}"](around:{radius_m},{city_lat},{city_lon});
  relation["leisure"~"park|garden"]["name"~"{name_regex}"](around:{radius_m},{city_lat},{city_lon});
);
out tags center bb qt;
"""


def _element_to_candidate(kind: str, city: str, el: Dict[str, Any]) -> Optional[Candidate]:
    tags = el.get("tags") or {}
    name = safe_name(str(tags.get("name") or ""))
    if not name:
        return None

    if el.get("type") == "node":
        lat = float(el.get("lat"))
        lon = float(el.get("lon"))
        bounds = (lat - 0.004, lon - 0.004, lat + 0.004, lon + 0.004)
    else:
        center = el.get("center") or {}
        if "lat" not in center or "lon" not in center:
            return None
        lat = float(center["lat"])
        lon = float(center["lon"])
        bb = el.get("bounds") or {}
        if all(k in bb for k in ("minlat", "minlon", "maxlat", "maxlon")):
            bounds = (float(bb["minlat"]), float(bb["minlon"]), float(bb["maxlat"]), float(bb["maxlon"]))
        else:
            bounds = (lat - 0.004, lon - 0.004, lat + 0.004, lon + 0.004)

    return Candidate(
        kind=kind,
        city=city,
        osm_type=str(el.get("type")),
        osm_id=int(el.get("id")),
        name=name,
        lat=lat,
        lon=lon,
        bounds=bounds,
        tags=tags,
    )


def _score_candidate(
    cand: Candidate,
    aliases: Sequence[str],
    city_center: Tuple[float, float],
    city_name: str,
) -> float:
    aliases_norm = [normalize_name(x) for x in aliases if normalize_name(x)]
    cand_norm = normalize_name(cand.name)

    score = 0.0

    if cand_norm in aliases_norm:
        score += 120.0
    elif any(a in cand_norm or cand_norm in a for a in aliases_norm):
        score += 80.0

    dist_km = haversine_m(city_center[0], city_center[1], cand.lat, cand.lon) / 1000.0
    score -= min(100.0, dist_km * 0.55)

    if cand.osm_type == "relation":
        score += 10.0
    elif cand.osm_type == "way":
        score += 6.0

    amenity = str(cand.tags.get("amenity") or "").lower()
    tourism = str(cand.tags.get("tourism") or "").lower()
    leisure = str(cand.tags.get("leisure") or "").lower()

    if cand.kind == "campus" and amenity in {"university", "college"}:
        score += 20.0
    if cand.kind == "scenic" and (tourism in {"attraction", "museum", "theme_park", "zoo", "aquarium"} or leisure in {"park", "garden"}):
        score += 20.0

    addr_city = safe_name(str(cand.tags.get("addr:city") or ""))
    if addr_city and (city_name in addr_city or addr_city in city_name):
        score += 12.0

    return score


def _discover_destination(target: Dict[str, str], idx: int, city_center: Tuple[float, float]) -> Dict[str, Any]:
    kind = target["type"]
    name = target["name"]
    city = target["city"]
    aliases = _split_aliases(name) + _extra_aliases(name)
    candidates: List[Candidate] = []
    seen = set()
    for nm in aliases:
        rows = _nominatim_search(f"{nm} {city} 中国", limit=8)
        for row in rows:
            osm_type = str(row.get("osm_type") or "")
            osm_id = row.get("osm_id")
            if osm_type not in {"node", "way", "relation"} or osm_id is None:
                continue
            key = f"{osm_type}:{osm_id}"
            if key in seen:
                continue
            seen.add(key)

            try:
                lat = float(row["lat"])
                lon = float(row["lon"])
            except Exception:
                continue

            bounds = _to_bounds(row)
            tags = {
                "class": safe_name(str(row.get("class") or "")),
                "type": safe_name(str(row.get("type") or "")),
                "display_name": safe_name(str(row.get("display_name") or "")),
            }
            c = Candidate(
                kind=kind,
                city=city,
                osm_type=osm_type,
                osm_id=int(osm_id),
                name=safe_name(str(row.get("display_name") or nm).split(",")[0]) or nm,
                lat=lat,
                lon=lon,
                bounds=bounds,
                tags=tags,
            )
            candidates.append(c)

    if not candidates:
        return {
            "index": idx,
            "target": target,
            "status": "not_found",
            "reason": "no_osm_candidate",
            "chosen": None,
            "facilities": [],
            "foods": [],
            "quality": {},
        }

    scored = sorted(
        [(c, _score_candidate(c, aliases, city_center, city)) for c in candidates],
        key=lambda x: x[1],
        reverse=True,
    )
    chosen, chosen_score = scored[0]

    query_bbox = expand_bbox(chosen.bounds, pad=0.2)
    poi_elements, road_elements = query_internal(query_bbox)
    node_xy, road_segments, road_quality = build_full_road_graph(road_elements, chosen.bounds)

    facilities: List[Dict[str, Any]] = []
    foods: List[Dict[str, Any]] = []
    poi_seen = set()
    food_seen = set()

    max_link_dist = 600.0 if kind == "scenic" else 500.0
    road_nodes = list(node_xy.values())

    def nearest_road_dist(lat: float, lon: float) -> Optional[float]:
        if not road_nodes:
            return None
        best = None
        for nlat, nlon in road_nodes:
            d = haversine_m(lat, lon, nlat, nlon)
            if best is None or d < best:
                best = d
        return best

    for el in poi_elements:
        tags = el.get("tags") or {}
        pt = element_point(el)
        if not pt:
            continue
        lat, lon = pt
        name0 = safe_name(str(tags.get("name") or ""))
        if not name0 and not tags.get("entrance"):
            continue

        dedup = f"{normalize_name(name0 or 'entrance')}:{round(lat, 6)}:{round(lon, 6)}"
        if dedup in poi_seen:
            continue
        poi_seen.add(dedup)

        cat = map_category(tags, kind)
        item_name = name0 or "入口"
        d = nearest_road_dist(lat, lon)
        connected = bool(d is not None and d <= max_link_dist)

        rec = {
            "id": f"tmp-{idx}-{len(facilities)+1}",
            "name": item_name,
            "category": "other" if cat == "gate" else cat,
            "is_gate": bool(cat == "gate"),
            "lat": lat,
            "lng": lon,
            "road_nearest_m": None if d is None else round(d, 1),
            "road_connected": connected,
            "osm": {
                "type": str(el.get("type")),
                "id": int(el.get("id")),
                "tags": tags,
            },
        }
        facilities.append(rec)

        amenity = str(tags.get("amenity") or "").lower()
        if amenity in {"restaurant", "cafe", "fast_food", "canteen", "food_court"}:
            fkey = f"{normalize_name(item_name)}:{round(lat, 6)}:{round(lon, 6)}"
            if fkey in food_seen:
                continue
            food_seen.add(fkey)
            foods.append(
                {
                    "name": item_name,
                    "amenity": amenity,
                    "cuisine": safe_name(str(tags.get("cuisine") or "")),
                    "lat": lat,
                    "lng": lon,
                    "source_osm_type": str(el.get("type")),
                    "source_osm_id": int(el.get("id")),
                }
            )

    connected_count = sum(1 for f in facilities if f["road_connected"])
    quality = {
        "candidate_score": round(chosen_score, 3),
        "road_way_count": int(road_quality.get("road_way_count", 0)),
        "road_node_count": int(road_quality.get("road_node_count", 0)),
        "road_edge_count": int(road_quality.get("road_edge_count", 0)),
        "road_total_length_m": float(road_quality.get("road_total_length_m", 0.0)),
        "largest_component_ratio": float(road_quality.get("largest_component_ratio", 0.0)),
        "facility_count": len(facilities),
        "facility_connected_count": connected_count,
        "facility_connected_ratio": round((connected_count / len(facilities)) if facilities else 0.0, 4),
        "food_count": len(foods),
    }

    return {
        "index": idx,
        "target": target,
        "status": "ok",
        "reason": "matched",
        "chosen": {
            "name": chosen.name,
            "osm_type": chosen.osm_type,
            "osm_id": chosen.osm_id,
            "lat": chosen.lat,
            "lng": chosen.lon,
            "bounds": chosen.bounds,
            "tags": chosen.tags,
        },
        "candidate_count": len(candidates),
        "top_candidates": [
            {
                "name": c.name,
                "osm_type": c.osm_type,
                "osm_id": c.osm_id,
                "lat": c.lat,
                "lng": c.lon,
                "score": round(s, 3),
            }
            for c, s in scored[:5]
        ],
        "facilities": facilities,
        "foods": foods,
        "quality": quality,
    }


def load_targets(path: Path) -> List[Dict[str, str]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError("targets file must be a JSON array")

    out: List[Dict[str, str]] = []
    for i, row in enumerate(data, start=1):
        if not isinstance(row, dict):
            raise ValueError(f"row#{i} is not object")
        t = safe_name(str(row.get("type") or ""))
        n = safe_name(str(row.get("name") or ""))
        c = safe_name(str(row.get("city") or ""))
        if t not in {"campus", "scenic"}:
            raise ValueError(f"row#{i} invalid type: {t}")
        if not n or not c:
            raise ValueError(f"row#{i} missing name/city")
        out.append({"type": t, "name": n, "city": c})
    return out


def discover(
    targets: List[Dict[str, str]],
    start_index: int = 1,
    end_index: int = 0,
) -> Dict[str, Any]:
    city_cache: Dict[str, Tuple[float, float]] = {}
    city_sources: Dict[str, Dict[str, Any]] = {}
    items: List[Dict[str, Any]] = []

    total = len(targets)
    if start_index < 1:
        start_index = 1
    if end_index <= 0 or end_index > total:
        end_index = total

    for idx, t in enumerate(targets, start=1):
        if idx < start_index or idx > end_index:
            continue
        city = t["city"]
        if city not in city_cache:
            try:
                rows = _nominatim_search(f"{city}, 中国", limit=3)
            except Exception as err:  # noqa: BLE001
                items.append(
                    {
                        "index": idx,
                        "target": t,
                        "status": "failed",
                        "reason": f"city_geocode_failed:{type(err).__name__}:{err}",
                    }
                )
                print(f"[{idx}/{total}] {t['type']} {t['name']} ({t['city']}) => failed: city geocode failed")
                continue
            if not rows:
                items.append(
                    {
                        "index": idx,
                        "target": t,
                        "status": "city_not_found",
                        "reason": "nominatim_city_not_found",
                    }
                )
                continue
            chosen = rows[0]
            city_cache[city] = (float(chosen["lat"]), float(chosen["lon"]))
            city_sources[city] = {
                "display_name": chosen.get("display_name"),
                "lat": float(chosen["lat"]),
                "lon": float(chosen["lon"]),
            }

        try:
            item = _discover_destination(t, idx, city_cache[city])
            items.append(item)
            print(f"[{idx}/{total}] {t['type']} {t['name']} ({t['city']}) => {item['status']}")
        except Exception as err:  # noqa: BLE001
            items.append(
                {
                    "index": idx,
                    "target": t,
                    "status": "failed",
                    "reason": f"{type(err).__name__}: {err}",
                }
            )
            print(f"[{idx}/{total}] {t['type']} {t['name']} ({t['city']}) => failed: {err}")

    ok_count = sum(1 for x in items if x.get("status") == "ok")
    fail_count = len(items) - ok_count
    return {
        "summary": {
            "targets_total": total,
            "range_start": start_index,
            "range_end": end_index,
            "range_total": end_index - start_index + 1,
            "ok": ok_count,
            "failed": fail_count,
        },
        "city_geocoding": city_sources,
        "items": items,
    }


def build_flat_facilities(report: Dict[str, Any]) -> List[Dict[str, Any]]:
    rows: List[Dict[str, Any]] = []
    for item in report.get("items", []):
        if item.get("status") != "ok":
            continue
        target = item["target"]
        chosen = item.get("chosen") or {}
        for fac in item.get("facilities", []):
            rows.append(
                {
                    "target_index": item.get("index"),
                    "target_type": target.get("type"),
                    "target_name": target.get("name"),
                    "target_city": target.get("city"),
                    "chosen_osm_type": chosen.get("osm_type"),
                    "chosen_osm_id": chosen.get("osm_id"),
                    "facility_id": fac.get("id"),
                    "facility_name": fac.get("name"),
                    "facility_category": fac.get("category"),
                    "is_gate": fac.get("is_gate"),
                    "road_connected": fac.get("road_connected"),
                    "road_nearest_m": fac.get("road_nearest_m"),
                    "lat": fac.get("lat"),
                    "lng": fac.get("lng"),
                    "osm_type": (fac.get("osm") or {}).get("type"),
                    "osm_id": (fac.get("osm") or {}).get("id"),
                }
            )
    return rows


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--targets-file", required=True, help="JSON array of {type,name,city}")
    parser.add_argument("--output", default=str(DEFAULT_OUTPUT))
    parser.add_argument("--flat-output", default=str(DEFAULT_FACILITY_FLAT))
    parser.add_argument("--start-index", type=int, default=1)
    parser.add_argument("--end-index", type=int, default=0, help="0 means to the end")
    args = parser.parse_args()

    targets = load_targets(Path(args.targets_file))
    report = discover(targets, start_index=args.start_index, end_index=args.end_index)
    flat_rows = build_flat_facilities(report)

    write_json(Path(args.output), report)
    write_json(Path(args.flat_output), flat_rows)

    print("Discovery finished.")
    print(json.dumps(report["summary"], ensure_ascii=False, indent=2))
    print(f"facility rows: {len(flat_rows)}")


if __name__ == "__main__":
    main()
