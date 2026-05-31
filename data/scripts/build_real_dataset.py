#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Build real destinations/facilities/roads dataset from OpenStreetMap Overpass API.

Output files (UTF-8 JSON):
  data/cleaned/destinations.json
  data/cleaned/facilities.json
  data/cleaned/gates.json
  data/cleaned/roads.json
  data/cleaned/foods.json
  data/cleaned/tour_routes.json
  data/cleaned/import_report.json

Design goals:
- Real internal roads (not sparse synthetic node chains)
- Strong quality gates with automatic rejection + replacement
- Deterministic UTF-8 read/write behavior
"""

from __future__ import annotations

import argparse
import heapq
import json
import math
import random
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Set, Tuple


OVERPASS_URLS = [
    "https://overpass-api.de/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
    "https://z.overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]
USER_AGENT = "TracelDataBuilder/2.0 (utf-8, full-road-network)"

ROOT = Path(__file__).resolve().parents[2]
CLEANED_DIR = ROOT / "data" / "cleaned"

EARTH_R = 6371000.0

CITY_NAME_CN = {
    "Beijing": "北京", "Shanghai": "上海", "Guangzhou": "广州", "Shenzhen": "深圳",
    "Nanjing": "南京", "Hangzhou": "杭州", "Chengdu": "成都", "Tianjin": "天津",
    "Harbin": "哈尔滨", "Dalian": "大连", "Wuhan": "武汉", "Suzhou": "苏州",
    "Chongqing": "重庆", "Qingdao": "青岛", "Ningbo": "宁波", "Zhuhai": "珠海",
    "Xiamen": "厦门", "Xi'an": "西安", "Hefei": "合肥", "Jinan": "济南",
    "Taiyuan": "太原", "Changsha": "长沙", "Shenyang": "沈阳", "Fuzhou": "福州",
    "Nanning": "南宁", "Nanchang": "南昌",
}

# city, lat, lon, around-radius(m)
CITY_SEEDS: List[Tuple[str, float, float, int]] = [
    ("Beijing", 39.9042, 116.4074, 45000),
    ("Shanghai", 31.2304, 121.4737, 45000),
    ("Guangzhou", 23.1291, 113.2644, 45000),
    ("Shenzhen", 22.5431, 114.0579, 45000),
    ("Chengdu", 30.5728, 104.0668, 45000),
    ("Hangzhou", 30.2741, 120.1551, 42000),
    ("Nanjing", 32.0603, 118.7969, 42000),
    ("Wuhan", 30.5928, 114.3055, 45000),
    ("Xi'an", 34.3416, 108.9398, 42000),
    ("Chongqing", 29.5630, 106.5516, 45000),
    ("Tianjin", 39.3434, 117.3616, 40000),
    ("Suzhou", 31.2989, 120.5853, 38000),
    ("Changsha", 28.2282, 112.9388, 38000),
    ("Zhengzhou", 34.7473, 113.6249, 38000),
    ("Qingdao", 36.0671, 120.3826, 36000),
    ("Xiamen", 24.4798, 118.0894, 34000),
    ("Ningbo", 29.8683, 121.5440, 34000),
    ("Fuzhou", 26.0745, 119.2965, 34000),
    ("Jinan", 36.6512, 117.1201, 34000),
    ("Shenyang", 41.8057, 123.4315, 36000),
    ("Harbin", 45.8038, 126.5349, 36000),
    ("Dalian", 38.9140, 121.6147, 34000),
    ("Kunming", 24.8801, 102.8329, 36000),
    ("Guiyang", 26.6470, 106.6302, 32000),
    ("Nanchang", 28.6829, 115.8582, 32000),
    ("Hefei", 31.8206, 117.2290, 32000),
    ("Taiyuan", 37.8706, 112.5489, 32000),
    ("Urumqi", 43.8256, 87.6168, 32000),
    ("Lanzhou", 36.0611, 103.8343, 32000),
    ("Hohhot", 40.8426, 111.7492, 30000),
    ("Nanning", 22.8170, 108.3669, 32000),
    ("Haikou", 20.0440, 110.1999, 30000),
    ("Sanya", 18.2528, 109.5121, 26000),
    ("Wuxi", 31.4912, 120.3119, 30000),
    ("Changzhou", 31.8107, 119.9737, 30000),
    ("Foshan", 23.0218, 113.1219, 30000),
    ("Dongguan", 23.0207, 113.7518, 30000),
    ("Zhuhai", 22.2710, 113.5767, 28000),
    ("Quanzhou", 24.8741, 118.6757, 28000),
    ("Wenzhou", 27.9949, 120.6994, 28000),
    ("Nantong", 31.9802, 120.8943, 28000),
    ("Jiaxing", 30.7461, 120.7555, 26000),
    ("Jinhua", 29.0792, 119.6474, 26000),
]


QUALITY_THRESHOLDS = {
    "scenic": {
        "min_poi": 8,
        "min_way": 18,
        "min_node": 30,
        "min_edge": 45,
        "min_total_length_m": 1800.0,
        "min_component_ratio": 0.55,
        "min_link_success_rate": 0.85,
        "min_food": 3,
        "min_tour_routes": 2,
    },
    "campus": {
        "min_poi": 8,
        "min_way": 16,
        "min_node": 28,
        "min_edge": 42,
        "min_total_length_m": 1600.0,
        "min_component_ratio": 0.55,
        "min_link_success_rate": 0.85,
        "min_food": 2,
        "min_tour_routes": 2,
    },
}


def sleep_s(seconds: float) -> None:
    time.sleep(seconds)


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    a1 = math.radians(lat1)
    a2 = math.radians(lat2)
    dlat = a2 - a1
    dlon = math.radians(lon2 - lon1)
    h = math.sin(dlat / 2) ** 2 + math.cos(a1) * math.cos(a2) * math.sin(dlon / 2) ** 2
    return 2 * EARTH_R * math.asin(math.sqrt(h))


def bbox_area_m2(b: Tuple[float, float, float, float]) -> float:
    s, w, n, e = b
    mid_lat = (s + n) / 2.0
    h = haversine_m(s, w, n, w)
    width = haversine_m(mid_lat, w, mid_lat, e)
    return max(1.0, h * width)


def expand_bbox(bounds: Tuple[float, float, float, float], pad: float = 0.15) -> Tuple[float, float, float, float]:
    s, w, n, e = bounds
    dh = max(0.002, (n - s) * pad)
    dw = max(0.002, (e - w) * pad)
    return (s - dh, w - dw, n + dh, e + dw)


def in_bbox(lat: float, lon: float, bbox: Tuple[float, float, float, float]) -> bool:
    s, w, n, e = bbox
    return s <= lat <= n and w <= lon <= e


def overpass(query: str, retries: int = 5) -> Dict[str, Any]:
    payload = urllib.parse.urlencode({"data": query}).encode("utf-8")
    wait = 1.5
    last_err: Optional[Exception] = None
    for i in range(retries):
        endpoint = OVERPASS_URLS[i % len(OVERPASS_URLS)]
        req = urllib.request.Request(
            endpoint,
            data=payload,
            headers={"User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                raw = resp.read().decode("utf-8")
                return json.loads(raw)
        except urllib.error.HTTPError as err:
            last_err = err
            if err.code in {429, 502, 503, 504}:
                sleep_s(wait + random.random() * 1.2)
                wait = min(wait * 2.0, 30.0)
                continue
            sleep_s(wait)
        except Exception as err:  # noqa: BLE001
            last_err = err
            sleep_s(wait + random.random() * 1.0)
            wait = min(wait * 2.0, 30.0)
    raise RuntimeError(f"Overpass request failed: {last_err}") from last_err


def safe_name(v: str) -> str:
    return re.sub(r"\s+", " ", (v or "")).strip()


def normalize_name(v: str) -> str:
    x = safe_name(v).lower()
    x = re.sub(r"[^\w\u4e00-\u9fff]+", "", x)
    return x


def is_bad_name(name: str) -> bool:
    bad_keywords = [
        "停车场", "停车", "公交", "地铁", "收费站", "高速", "出入口", "便道", "临时", "口袋公园",
    ]
    return any(k in name for k in bad_keywords)


def is_valid_candidate_name(name: str, kind: str) -> bool:
    n = safe_name(name)
    if len(n) < 3:
        return False
    if kind == "campus":
        return bool(re.search(r"(大学|学院|University|College)", n, re.IGNORECASE))
    scenic_bad = ["活动场地", "广场", "小游园", "绿地", "街心公园", "口袋"]
    scenic_good = ["景区", "公园", "博物馆", "古镇", "遗址", "风景区", "动物园", "植物园", "纪念馆", "乐园", "湿地", "长城"]
    if any(k in n for k in scenic_bad):
        return False
    return any(k in n for k in scenic_good)


@dataclass
class Candidate:
    kind: str
    city: str
    osm_type: str
    osm_id: int
    name: str
    lat: float
    lon: float
    bounds: Tuple[float, float, float, float]
    tags: Dict[str, str]


def candidate_query(city: Tuple[str, float, float, int], kind: str) -> str:
    _, lat, lon, radius = city
    if kind == "campus":
        body = f"""
        (
          node["amenity"~"university|college"]["name"](around:{radius},{lat},{lon});
          way["amenity"~"university|college"]["name"](around:{radius},{lat},{lon});
          relation["amenity"~"university|college"]["name"](around:{radius},{lat},{lon});
        );
        """
    else:
        body = f"""
        (
          node["tourism"~"attraction|museum|theme_park|zoo|aquarium"]["name"](around:{radius},{lat},{lon});
          node["leisure"~"park|garden"]["name"](around:{radius},{lat},{lon});
          way["tourism"~"attraction|museum|theme_park|zoo|aquarium"]["name"](around:{radius},{lat},{lon});
          relation["tourism"~"attraction|museum|theme_park|zoo|aquarium"]["name"](around:{radius},{lat},{lon});
          way["leisure"~"park|garden"]["name"](around:{radius},{lat},{lon});
          relation["leisure"~"park|garden"]["name"](around:{radius},{lat},{lon});
        );
        """
    return f"""
[out:json][timeout:90];
{body}
out tags center bb qt;
"""


def extract_candidates(kind: str, min_needed: int, city_limit: Optional[int] = None) -> List[Candidate]:
    out: List[Candidate] = []
    seen: Set[str] = set()
    cities = CITY_SEEDS[:city_limit] if city_limit else CITY_SEEDS

    for city in cities:
        city_name = city[0]
        q = candidate_query(city, kind)
        try:
            result = overpass(q)
        except Exception:
            continue

        for el in result.get("elements", []):
            tags = el.get("tags") or {}
            name = safe_name(tags.get("name", ""))
            if not name or is_bad_name(name) or not is_valid_candidate_name(name, kind):
                continue

            if el.get("type") == "node":
                lat, lon = float(el.get("lat")), float(el.get("lon"))
                bounds = (lat - 0.004, lon - 0.004, lat + 0.004, lon + 0.004)
            else:
                center = el.get("center") or {}
                if "lat" not in center or "lon" not in center:
                    continue
                lat, lon = float(center["lat"]), float(center["lon"])
                bb = el.get("bounds") or {}
                if all(k in bb for k in ("minlat", "minlon", "maxlat", "maxlon")):
                    bounds = (float(bb["minlat"]), float(bb["minlon"]), float(bb["maxlat"]), float(bb["maxlon"]))
                else:
                    bounds = (lat - 0.004, lon - 0.004, lat + 0.004, lon + 0.004)

            key = f"{kind}:{normalize_name(name)}:{round(lat, 4)}:{round(lon, 4)}"
            if key in seen:
                continue
            seen.add(key)

            out.append(
                Candidate(
                    kind=kind,
                    city=city_name,
                    osm_type=str(el.get("type")),
                    osm_id=int(el.get("id")),
                    name=name,
                    lat=lat,
                    lon=lon,
                    bounds=bounds,
                    tags=tags,
                )
            )

        if len(out) >= min_needed * 5:
            break

    return out


def map_category(tags: Dict[str, str], target_type: str) -> str:
    amenity = tags.get("amenity", "")
    tourism = tags.get("tourism", "")
    leisure = tags.get("leisure", "")
    building = tags.get("building", "")

    if tags.get("entrance"):
        return "gate"
    if tourism in {"attraction", "museum", "zoo", "aquarium", "theme_park"}:
        return "scenic_spot"
    if amenity in {"toilets"}:
        return "restroom"
    if amenity in {"restaurant", "fast_food", "food_court"}:
        return "restaurant"
    if amenity in {"cafe"}:
        return "cafe"
    if amenity in {"canteen"}:
        return "canteen"
    if amenity in {"information"}:
        return "information"
    if amenity in {"parking"}:
        return "parking"
    if amenity in {"hospital", "clinic", "pharmacy", "first_aid"}:
        return "firstaid"
    if amenity in {"university", "college", "school", "library"}:
        return "building"
    if building and building != "no":
        return "building"
    if target_type == "scenic" and leisure in {"park", "garden"}:
        return "scenic_spot"
    return "other"


def query_internal(bbox: Tuple[float, float, float, float]) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    s, w, n, e = bbox
    bb = f"{s},{w},{n},{e}"

    road_q = f"""
[out:json][timeout:120];
(
  way["highway"~"footway|path|pedestrian|steps|living_street|service|residential|unclassified|track|cycleway|tertiary|secondary|primary|tertiary_link|secondary_link|primary_link"]({bb});
);
out tags geom qt;
"""
    poi_q = f"""
[out:json][timeout:120];
(
  node["tourism"~"attraction|museum|zoo|aquarium|theme_park"]({bb});
  node["amenity"~"toilets|restaurant|fast_food|cafe|food_court|canteen|information|parking|library|school|university|college|hospital|clinic|pharmacy|first_aid"]({bb});
  node["entrance"]({bb});

  way["tourism"~"attraction|museum|zoo|aquarium|theme_park"]({bb});
  way["amenity"~"toilets|restaurant|fast_food|cafe|food_court|canteen|information|parking|library|school|university|college|hospital|clinic|pharmacy|first_aid"]({bb});
  way["entrance"]({bb});
  way["building"]({bb});

  relation["tourism"~"attraction|museum|zoo|aquarium|theme_park"]({bb});
  relation["amenity"~"toilets|restaurant|fast_food|cafe|food_court|canteen|information|parking|library|school|university|college|hospital|clinic|pharmacy|first_aid"]({bb});
  relation["entrance"]({bb});
  relation["building"]({bb});
);
out tags geom center qt;
"""
    road_result = overpass(road_q)
    poi_result = overpass(poi_q)
    poi: List[Dict[str, Any]] = []
    roads: List[Dict[str, Any]] = []

    for el in road_result.get("elements", []):
        tags = el.get("tags") or {}
        if "highway" in tags and el.get("type") == "way" and el.get("geometry"):
            roads.append(el)

    for el in poi_result.get("elements", []):
        tags = el.get("tags") or {}
        if "name" not in tags and not tags.get("entrance"):
            continue

        if ("tourism" in tags) or ("amenity" in tags) or ("building" in tags) or tags.get("entrance"):
            poi.append(el)

    return poi, roads


def road_node_key(lat: float, lon: float) -> str:
    return f"{round(lat, 7)}:{round(lon, 7)}"


def element_point(el: Dict[str, Any]) -> Optional[Tuple[float, float]]:
    if el.get("type") == "node" and "lat" in el and "lon" in el:
        return float(el["lat"]), float(el["lon"])

    center = el.get("center") or {}
    if "lat" in center and "lon" in center:
        return float(center["lat"]), float(center["lon"])

    geom = el.get("geometry") or []
    if geom:
        p = geom[0]
        if "lat" in p and "lon" in p:
            return float(p["lat"]), float(p["lon"])

    return None


def largest_component_ratio(nodes: Set[str], edges: Sequence[Tuple[str, str]]) -> float:
    if not nodes:
        return 0.0

    adj: Dict[str, Set[str]] = {n: set() for n in nodes}
    for a, b in edges:
        if a in adj and b in adj:
            adj[a].add(b)
            adj[b].add(a)

    seen: Set[str] = set()
    best = 0

    for node in nodes:
        if node in seen:
            continue
        stack = [node]
        seen.add(node)
        size = 0
        while stack:
            cur = stack.pop()
            size += 1
            for nxt in adj.get(cur, ()):
                if nxt in seen:
                    continue
                seen.add(nxt)
                stack.append(nxt)
        if size > best:
            best = size

    return best / max(1, len(nodes))


def build_road_adjacency(roads: Sequence[Dict[str, Any]]) -> Dict[str, List[Tuple[str, float]]]:
    adj: Dict[str, List[Tuple[str, float]]] = {}
    for r in roads:
        a = str(r.get("fromFacilityId", ""))
        b = str(r.get("toFacilityId", ""))
        if not a or not b or a == b:
            continue
        dist = float(r.get("distance") or 0.0)
        if dist <= 0.0:
            continue
        adj.setdefault(a, []).append((b, dist))
        if bool(r.get("isBidirectional", True)):
            adj.setdefault(b, []).append((a, dist))
    return adj


def shortest_distance(
    adj: Dict[str, List[Tuple[str, float]]],
    start: str,
    goal: str,
) -> float:
    if start == goal:
        return 0.0
    if start not in adj or goal not in adj:
        return float("inf")

    dist: Dict[str, float] = {start: 0.0}
    pq: List[Tuple[float, str]] = [(0.0, start)]
    seen: Set[str] = set()

    while pq:
        cur_d, u = heapq.heappop(pq)
        if u in seen:
            continue
        seen.add(u)
        if u == goal:
            return cur_d

        for v, w in adj.get(u, []):
            if v in seen:
                continue
            nd = cur_d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd
                heapq.heappush(pq, (nd, v))

    return float("inf")


def facility_priority(cat: str) -> int:
    weight = {
        "scenic_spot": 100,
        "building": 90,
        "information": 75,
        "restaurant": 70,
        "cafe": 65,
        "canteen": 65,
        "restroom": 55,
        "parking": 45,
    }
    return weight.get(cat, 40)


def build_full_road_graph(
    road_elements: List[Dict[str, Any]],
    core_bbox: Tuple[float, float, float, float],
) -> Tuple[
    Dict[str, Tuple[float, float]],
    List[Dict[str, Any]],
    Dict[str, float],
]:
    """
    Build a dense, real road graph using all available road geometries.

    Strategy:
    1) Keep all ways that intersect core bbox.
    2) Build anchor nodes at endpoints + intersections.
    3) Split every way into anchor-to-anchor segments while preserving polyline.
    """

    valid_ways: List[Dict[str, Any]] = []
    way_key_lists: List[List[str]] = []
    key_xy: Dict[str, Tuple[float, float]] = {}
    key_way_appearance: Dict[str, int] = {}

    for way in road_elements:
        geom = way.get("geometry") or []
        if len(geom) < 2:
            continue

        pts: List[Tuple[float, float]] = []
        for p in geom:
            lat = float(p.get("lat"))
            lon = float(p.get("lon"))
            pts.append((lat, lon))

        if not any(in_bbox(lat, lon, core_bbox) for lat, lon in pts):
            continue

        keys = [road_node_key(lat, lon) for lat, lon in pts]
        for k, (lat, lon) in zip(keys, pts):
            if k not in key_xy:
                key_xy[k] = (lat, lon)

        for k in set(keys):
            key_way_appearance[k] = key_way_appearance.get(k, 0) + 1

        valid_ways.append(way)
        way_key_lists.append(keys)

    anchor_nodes: Set[str] = set()

    for keys in way_key_lists:
        if len(keys) < 2:
            continue
        anchor_nodes.add(keys[0])
        anchor_nodes.add(keys[-1])

    for k, cnt in key_way_appearance.items():
        if cnt >= 2:
            anchor_nodes.add(k)

    segments: List[Dict[str, Any]] = []

    for way, keys in zip(valid_ways, way_key_lists):
        tags = way.get("tags") or {}
        rname = safe_name(tags.get("name", "")) or f"way-{way.get('id')}"
        highway = tags.get("highway", "unknown")
        oneway = str(tags.get("oneway", "")).lower() in {"yes", "1", "true"}

        anchor_indices = [i for i, k in enumerate(keys) if k in anchor_nodes]
        if not anchor_indices:
            continue

        if anchor_indices[0] != 0:
            anchor_indices = [0] + anchor_indices
        if anchor_indices[-1] != len(keys) - 1:
            anchor_indices = anchor_indices + [len(keys) - 1]

        dedup_idx: List[int] = []
        last = None
        for idx in anchor_indices:
            if idx != last:
                dedup_idx.append(idx)
                last = idx
        anchor_indices = dedup_idx

        if len(anchor_indices) < 2:
            continue

        for a_i, b_i in zip(anchor_indices[:-1], anchor_indices[1:]):
            if b_i <= a_i:
                continue
            sub_keys = keys[a_i : b_i + 1]
            if len(sub_keys) < 2:
                continue

            polyline: List[Tuple[float, float]] = [key_xy[k] for k in sub_keys]
            dist = 0.0
            for (lat0, lon0), (lat1, lon1) in zip(polyline[:-1], polyline[1:]):
                dist += haversine_m(lat0, lon0, lat1, lon1)

            if dist < 2.0:
                continue

            from_key = sub_keys[0]
            to_key = sub_keys[-1]
            if from_key == to_key:
                continue

            segments.append(
                {
                    "from_key": from_key,
                    "to_key": to_key,
                    "distance": max(5.0, round(dist, 1)),
                    "name": rname,
                    "highway": highway,
                    "oneway": oneway,
                    "polyline": polyline,
                }
            )

    node_xy = {k: key_xy[k] for k in anchor_nodes if k in key_xy}

    total_length = sum(seg["distance"] for seg in segments)
    undirected_edges = [(seg["from_key"], seg["to_key"]) for seg in segments]
    component_ratio = largest_component_ratio(set(node_xy.keys()), undirected_edges)

    quality = {
        "road_way_count": float(len(valid_ways)),
        "road_node_count": float(len(node_xy)),
        "road_edge_count": float(len(segments)),
        "road_total_length_m": float(round(total_length, 1)),
        "largest_component_ratio": float(round(component_ratio, 4)),
    }
    return node_xy, segments, quality


def build_one_destination(cand: Candidate, dest_idx: int) -> Tuple[Optional[Dict[str, Any]], str, Dict[str, Any]]:
    _ = dest_idx

    core_bbox = cand.bounds
    query_bbox = expand_bbox(core_bbox, pad=0.16)

    try:
        poi_elements, road_elements = query_internal(query_bbox)
    except Exception as err:  # noqa: BLE001
        return None, f"query_internal_failed:{type(err).__name__}", {}

    node_xy, road_segments, road_quality = build_full_road_graph(road_elements, core_bbox)

    facilities: List[Dict[str, Any]] = []
    gates: List[Dict[str, Any]] = []
    food_candidates: List[Dict[str, Any]] = []
    poi_seen: Set[str] = set()
    poi_count = 0

    poi_tmp_counter = 1
    gate_tmp_counter = 1

    for el in poi_elements:
        tags = el.get("tags") or {}
        name = safe_name(tags.get("name", ""))
        if not name and not tags.get("entrance"):
            continue

        pt = element_point(el)
        if not pt:
            continue
        lat, lon = pt

        if not in_bbox(lat, lon, query_bbox):
            continue

        norm = normalize_name(name or f"gate-{lat:.6f}-{lon:.6f}")
        dedup = f"{norm}:{round(lat, 5)}:{round(lon, 5)}"
        if dedup in poi_seen:
            continue

        cat = map_category(tags, cand.kind)

        rec = {
            "id": "",
            "destinationId": "",
            "name": name or "入口",
            "category": "other" if cat == "gate" else cat,
            "lat": lat,
            "lng": lon,
            "hotScore": None,
            "isOpen": True,
            "is_gate": cat == "gate",
        }

        if cat == "gate":
            rec["id"] = f"tmp-gate-{gate_tmp_counter:04d}"
            gate_tmp_counter += 1
            gates.append(rec)
        else:
            rec["id"] = f"tmp-poi-{poi_tmp_counter:05d}"
            poi_tmp_counter += 1
            facilities.append(rec)
            poi_count += 1

            amenity = str(tags.get("amenity", ""))
            if amenity in {"restaurant", "fast_food", "cafe", "food_court", "canteen"}:
                food_candidates.append(
                    {
                        "name": name or rec["name"],
                        "amenity": amenity,
                        "cuisine": safe_name(str(tags.get("cuisine", ""))),
                        "facilityId": rec["id"],
                        "lat": lat,
                        "lng": lon,
                    }
                )

        poi_seen.add(dedup)

    th = QUALITY_THRESHOLDS[cand.kind]
    baseline_quality = {
        "poi_count": float(poi_count),
        **road_quality,
        "bbox_area_km2": round(bbox_area_m2(core_bbox) / 1_000_000.0, 4),
    }

    if baseline_quality["poi_count"] < th["min_poi"]:
        return None, "poi_count_too_low", baseline_quality
    if baseline_quality["road_way_count"] < th["min_way"]:
        return None, "road_way_count_too_low", baseline_quality
    if baseline_quality["road_node_count"] < th["min_node"]:
        return None, "road_node_count_too_low", baseline_quality
    if baseline_quality["road_edge_count"] < th["min_edge"]:
        return None, "road_edge_count_too_low", baseline_quality
    if baseline_quality["road_total_length_m"] < th["min_total_length_m"]:
        return None, "road_total_length_too_low", baseline_quality
    if baseline_quality["largest_component_ratio"] < th["min_component_ratio"]:
        return None, "road_connectivity_too_low", baseline_quality

    if not gates:
        if node_xy:
            boundary_candidates = sorted(
                node_xy.items(),
                key=lambda kv: min(
                    abs(kv[1][0] - core_bbox[0]),
                    abs(kv[1][0] - core_bbox[2]),
                    abs(kv[1][1] - core_bbox[1]),
                    abs(kv[1][1] - core_bbox[3]),
                ),
            )
            _k, (glat, glon) = boundary_candidates[0]
            gates.append(
                {
                    "id": "tmp-gate-fallback-0001",
                    "destinationId": "",
                    "name": f"{cand.name}入口",
                    "category": "other",
                    "lat": glat,
                    "lng": glon,
                    "hotScore": None,
                    "isOpen": True,
                    "is_gate": True,
                }
            )
        else:
            return None, "gate_missing", baseline_quality

    gates = gates[:6]

    road_fac_id: Dict[str, str] = {}
    for idx, (k, (lat, lon)) in enumerate(sorted(node_xy.items()), start=1):
        fid = f"rn-{idx:05d}"
        road_fac_id[k] = fid
        facilities.append(
            {
                "id": fid,
                "destinationId": "",
                "name": f"路网节点-{idx:05d}",
                "category": "other",
                "lat": lat,
                "lng": lon,
                "hotScore": None,
                "isOpen": True,
                "is_gate": False,
            }
        )

    roads: List[Dict[str, Any]] = []
    for seg in road_segments:
        from_id = road_fac_id.get(seg["from_key"])
        to_id = road_fac_id.get(seg["to_key"])
        if not from_id or not to_id or from_id == to_id:
            continue

        roads.append(
            {
                "id": "",
                "destinationId": "",
                "name": seg["name"],
                "fromFacilityId": from_id,
                "toFacilityId": to_id,
                "distance": seg["distance"],
                "transportTypes": ["walk", "bicycle"],
                "isBidirectional": not seg["oneway"],
                "polyline": [{"lat": p[0], "lng": p[1]} for p in seg["polyline"]],
            }
        )

    road_node_items = [(fid, lat, lon) for k, fid in road_fac_id.items() for (lat, lon) in [node_xy[k]]]
    road_node_xy_by_fid = {fid: node_xy[k] for k, fid in road_fac_id.items()}

    max_link_dist = 600.0 if cand.kind == "scenic" else 500.0
    link_targets = [f for f in facilities if not str(f["id"]).startswith("rn-")] + gates
    link_success = 0

    for t in link_targets:
        best: Optional[Tuple[str, float]] = None
        for nid, nlat, nlon in road_node_items:
            d = haversine_m(float(t["lat"]), float(t["lng"]), nlat, nlon)
            if best is None or d < best[1]:
                best = (nid, d)

        if best is None:
            continue

        if best[1] > max_link_dist:
            continue

        link_success += 1
        roads.append(
            {
                "id": "",
                "destinationId": "",
                "name": f"{t['name']}-连接路",
                "fromFacilityId": t["id"],
                "toFacilityId": best[0],
                "distance": max(5.0, round(best[1], 1)),
                "transportTypes": ["walk"],
                "isBidirectional": True,
                "polyline": [
                    {"lat": float(t["lat"]), "lng": float(t["lng"])} ,
                    {"lat": road_node_xy_by_fid[best[0]][0], "lng": road_node_xy_by_fid[best[0]][1]},
                ],
            }
        )

    link_success_rate = (link_success / len(link_targets)) if link_targets else 0.0

    non_road_facilities = [f for f in facilities if not str(f.get("id", "")).startswith("rn-")]
    facility_by_id = {str(f["id"]): f for f in non_road_facilities}
    if not food_candidates:
        for f in non_road_facilities:
            if str(f.get("category")) in {"restaurant", "cafe", "canteen"}:
                food_candidates.append(
                    {
                        "name": str(f.get("name") or ""),
                        "amenity": str(f.get("category") or ""),
                        "cuisine": "",
                        "facilityId": str(f["id"]),
                        "lat": float(f["lat"]),
                        "lng": float(f["lng"]),
                    }
                )

    foods: List[Dict[str, Any]] = []
    seen_food_fac: Set[str] = set()
    seen_food_name: Set[str] = set()
    food_tmp_counter = 1

    for fc in food_candidates:
        fid = str(fc.get("facilityId") or "")
        if not fid or fid not in facility_by_id or fid in seen_food_fac:
            continue

        name = safe_name(str(fc.get("name") or ""))
        if not name:
            continue
        nkey = normalize_name(name)
        if nkey and nkey in seen_food_name:
            continue

        amenity = str(fc.get("amenity") or "").lower()
        cuisine = safe_name(str(fc.get("cuisine") or ""))
        if not cuisine:
            cuisine = {
                "cafe": "咖啡轻食",
                "canteen": "食堂",
                "fast_food": "快餐",
                "food_court": "综合餐饮",
                "restaurant": "本地餐饮",
            }.get(amenity, "本地餐饮")

        if cand.kind == "campus":
            price_ranges = {
                "canteen": (10, 35),
                "fast_food": (18, 55),
                "cafe": (22, 68),
                "food_court": (20, 65),
                "restaurant": (28, 95),
            }
        else:
            price_ranges = {
                "canteen": (12, 45),
                "fast_food": (22, 68),
                "cafe": (30, 88),
                "food_court": (28, 78),
                "restaurant": (42, 168),
            }
        lo, hi = price_ranges.get(amenity, price_ranges["restaurant"])

        foods.append(
            {
                "id": f"tmp-food-{food_tmp_counter:05d}",
                "destinationId": "",
                "name": name,
                "cuisine": cuisine,
                "restaurant": name,
                "price": None,
                "rating": None,
                "hotScore": None,
                "image": "",
                "facilityId": fid,
            }
        )
        food_tmp_counter += 1
        seen_food_fac.add(fid)
        if nkey:
            seen_food_name.add(nkey)

    road_adj = build_road_adjacency(roads)
    route_candidates = sorted(
        non_road_facilities,
        key=lambda f: (facility_priority(str(f.get("category", ""))) + int(f.get("hotScore") or 0)),
        reverse=True,
    )
    candidate_ids = [str(f["id"]) for f in route_candidates[:18]]

    dist_cache: Dict[Tuple[str, str], float] = {}

    def route_dist(a: str, b: str) -> float:
        if a == b:
            return 0.0
        key = (a, b) if a < b else (b, a)
        if key in dist_cache:
            return dist_cache[key]
        d = shortest_distance(road_adj, a, b)
        dist_cache[key] = d
        return d

    def build_route(seed_id: str, route_type: str, route_name: str, max_stops: int) -> Optional[Dict[str, Any]]:
        if seed_id not in candidate_ids:
            return None
        if seed_id not in road_adj:
            return None

        remaining = [x for x in candidate_ids if x != seed_id]
        stops = [seed_id]
        total_distance = 0.0
        cur = seed_id

        while len(stops) < max_stops and remaining:
            best_id: Optional[str] = None
            best_dist = float("inf")
            for nid in remaining:
                d = route_dist(cur, nid)
                if math.isfinite(d) and d < best_dist:
                    best_dist = d
                    best_id = nid
            if best_id is None or not math.isfinite(best_dist):
                break
            stops.append(best_id)
            total_distance += best_dist
            remaining = [x for x in remaining if x != best_id]
            cur = best_id

        if len(stops) < 3:
            return None

        est_time = int(math.ceil(total_distance / 75.0 + max(0, len(stops) - 1) * 12))
        return {
            "id": "",
            "destinationId": "",
            "type": route_type,
            "name": route_name,
            "description": f"{cand.name}{route_name}，基于园区内部真实道路网络生成。",
            "stops": stops,
            "estimatedTime": max(20, est_time),
            "season": "all",
            "hotScore": None,
        }

    tour_routes: List[Dict[str, Any]] = []
    route_seen: Set[str] = set()
    route_templates = [
        ("popular", "热门路线"),
        ("classic", "经典路线"),
        ("relax", "轻松路线"),
        ("adventure", "探索路线"),
    ]
    desired_stops = 5 if cand.kind == "scenic" else 4
    for idx, (rtype, rname) in enumerate(route_templates):
        if idx >= len(candidate_ids):
            break
        route = build_route(candidate_ids[idx], rtype, rname, desired_stops)
        if not route:
            continue
        key = ",".join(route["stops"])
        if key in route_seen:
            continue
        route_seen.add(key)
        tour_routes.append(route)
        if len(tour_routes) >= max(2, int(th["min_tour_routes"])):
            break

    quality = {
        **baseline_quality,
        "gate_count": float(len(gates)),
        "navigable_road_count": float(len(roads)),
        "link_target_count": float(len(link_targets)),
        "link_success_count": float(link_success),
        "link_success_rate": float(round(link_success_rate, 4)),
        "food_count": float(len(foods)),
        "tour_route_count": float(len(tour_routes)),
    }

    if quality["link_success_rate"] < th["min_link_success_rate"]:
        return None, "poi_or_gate_link_rate_too_low", quality
    if quality["food_count"] < th["min_food"]:
        return None, "food_count_too_low", quality
    if quality["tour_route_count"] < th["min_tour_routes"]:
        return None, "tour_route_count_too_low", quality

    if cand.kind == "campus":
        category = "综合大学"
        tags = ["高校", "校园"]
        dtype = "campus"
    else:
        category = "自然风光"
        tags = ["景区", "旅游"]
        dtype = "scenic"

    destination = {
        "id": "",
        "name": cand.name,
        "type": dtype,
        "category": category,
        "tags": tags,
        "description": cand.name,
        "coverImage": "",
        "location": {
            "lat": cand.lat,
            "lng": cand.lon,
            "address": CITY_NAME_CN.get(cand.city, cand.city),
            "city": CITY_NAME_CN.get(cand.city, cand.city),
        },
        "hotScore": None,
        "rating": None,
        "ratingCount": None,
        "visitCount": None,
        "_facilities": facilities,
        "_gates": gates,
        "_roads": roads,
        "_foods": foods,
        "_tour_routes": tour_routes,
        "_quality": quality,
    }
    return destination, "ok", quality
def assign_ids(
    destinations: List[Dict[str, Any]]
) -> Tuple[
    List[Dict[str, Any]],
    List[Dict[str, Any]],
    List[Dict[str, Any]],
    List[Dict[str, Any]],
    List[Dict[str, Any]],
    List[Dict[str, Any]],
]:
    out_dest: List[Dict[str, Any]] = []
    out_fac: List[Dict[str, Any]] = []
    out_gate: List[Dict[str, Any]] = []
    out_road: List[Dict[str, Any]] = []
    out_food: List[Dict[str, Any]] = []
    out_route: List[Dict[str, Any]] = []

    fac_counter = 1
    gate_counter = 1
    road_counter = 1
    food_counter = 1
    route_counter = 1

    for i, d in enumerate(destinations, start=1):
        did = f"dest-{i:03d}"
        dd = {k: v for k, v in d.items() if not k.startswith("_")}
        dd["id"] = did
        out_dest.append(dd)

        fac_map: Dict[str, str] = {}

        for f in d["_facilities"]:
            src_id = str(f.get("id") or f"poi-{fac_counter}")
            if src_id.startswith("rn-"):
                fid = f"fac-rn-{i:03d}-{src_id.split('-')[-1]}"
            else:
                fid = f"fac-{fac_counter:05d}"
                fac_counter += 1
            fac_map[src_id] = fid

            rec = dict(f)
            rec["id"] = fid
            rec["destinationId"] = did
            out_fac.append(rec)

        for g in d["_gates"]:
            gid = f"gate-{gate_counter:05d}"
            gate_counter += 1

            rec = dict(g)
            rec["id"] = gid
            rec["destinationId"] = did
            out_gate.append(rec)
            fac_map[str(g.get("id") or g["name"])] = gid

        for r in d["_roads"]:
            rf = str(r["fromFacilityId"])
            rt = str(r["toFacilityId"])
            from_id = fac_map.get(rf, rf)
            to_id = fac_map.get(rt, rt)
            if from_id == to_id:
                continue

            rec = dict(r)
            rec["id"] = f"road-{road_counter:06d}"
            rec["destinationId"] = did
            rec["fromFacilityId"] = from_id
            rec["toFacilityId"] = to_id
            road_counter += 1
            out_road.append(rec)

        for f in d.get("_foods", []):
            rec = dict(f)
            rec["id"] = f"food-{food_counter:06d}"
            rec["destinationId"] = did
            food_counter += 1

            src_fac = str(f.get("facilityId") or "")
            if src_fac:
                rec["facilityId"] = fac_map.get(src_fac)
            else:
                rec["facilityId"] = None
            out_food.append(rec)

        for tr in d.get("_tour_routes", []):
            rec = dict(tr)
            rec["id"] = f"route-{route_counter:06d}"
            rec["destinationId"] = did
            route_counter += 1

            remapped_stops: List[str] = []
            for sid in tr.get("stops", []):
                mapped = fac_map.get(str(sid))
                if mapped and mapped not in remapped_stops:
                    remapped_stops.append(mapped)
            rec["stops"] = remapped_stops
            if len(remapped_stops) >= 2:
                out_route.append(rec)

    return out_dest, out_fac, out_gate, out_road, out_food, out_route


def build_dataset(target_scenic: int, target_campus: int, per_city_cap: int, city_limit: Optional[int]) -> Dict[str, Any]:
    scenic_candidates = extract_candidates("scenic", target_scenic, city_limit)
    campus_candidates = extract_candidates("campus", target_campus, city_limit)

    random.shuffle(scenic_candidates)
    random.shuffle(campus_candidates)

    selected: List[Dict[str, Any]] = []
    rejected: List[Dict[str, Any]] = []
    city_usage: Dict[Tuple[str, str], int] = {}
    used_names: Set[str] = set()

    counters = {"scenic": 0, "campus": 0}
    limits = {"scenic": target_scenic, "campus": target_campus}

    stream: List[Candidate] = []
    s_idx, c_idx = 0, 0
    while s_idx < len(scenic_candidates) or c_idx < len(campus_candidates):
        if s_idx < len(scenic_candidates):
            stream.append(scenic_candidates[s_idx])
            s_idx += 1
        if c_idx < len(campus_candidates):
            stream.append(campus_candidates[c_idx])
            c_idx += 1

    for cand in stream:
        if counters[cand.kind] >= limits[cand.kind]:
            continue

        norm = normalize_name(cand.name)
        if not norm or norm in used_names:
            continue

        cap_key = (cand.kind, cand.city)
        if city_usage.get(cap_key, 0) >= per_city_cap:
            rejected.append(
                {
                    "name": cand.name,
                    "kind": cand.kind,
                    "city": cand.city,
                    "reason": "city_cap_reached",
                    "quality": {},
                }
            )
            continue

        built, reason, quality = build_one_destination(cand, len(selected) + 1)
        if built is None:
            rejected.append(
                {
                    "name": cand.name,
                    "kind": cand.kind,
                    "city": cand.city,
                    "reason": reason,
                    "quality": quality,
                }
            )
            continue

        selected.append(built)
        used_names.add(norm)
        counters[cand.kind] += 1
        city_usage[cap_key] = city_usage.get(cap_key, 0) + 1

        if counters["scenic"] >= target_scenic and counters["campus"] >= target_campus:
            break

    return {
        "selected": selected,
        "rejected": rejected,
        "summary": {
            "target_scenic": target_scenic,
            "target_campus": target_campus,
            "actual_scenic": counters["scenic"],
            "actual_campus": counters["campus"],
        },
    }


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # Force UTF-8 output and preserve Chinese names.
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--scenic", type=int, default=100)
    parser.add_argument("--campus", type=int, default=100)
    parser.add_argument("--per-city-cap", type=int, default=12)
    parser.add_argument("--city-limit", type=int, default=0, help="limit number of seeded cities for faster test")
    args = parser.parse_args()

    random.seed(42)
    city_limit = args.city_limit if args.city_limit > 0 else None

    result = build_dataset(args.scenic, args.campus, args.per_city_cap, city_limit)
    destinations_raw: List[Dict[str, Any]] = result["selected"]
    destinations, facilities, gates, roads, foods, tour_routes = assign_ids(destinations_raw)

    write_json(CLEANED_DIR / "destinations.json", destinations)
    write_json(CLEANED_DIR / "facilities.json", facilities)
    write_json(CLEANED_DIR / "gates.json", gates)
    write_json(CLEANED_DIR / "roads.json", roads)
    write_json(CLEANED_DIR / "foods.json", foods)
    write_json(CLEANED_DIR / "tour_routes.json", tour_routes)

    report = {
        "summary": result["summary"],
        "generated_counts": {
            "destinations": len(destinations),
            "facilities": len(facilities),
            "gates": len(gates),
            "roads": len(roads),
            "foods": len(foods),
            "tour_routes": len(tour_routes),
        },
        "selected_names": [
            {
                "name": d["name"],
                "type": d["type"],
                "city": d["location"]["city"],
                "quality": src["_quality"],
            }
            for d, src in zip(destinations, destinations_raw)
        ],
        "rejected": result["rejected"],
    }
    write_json(CLEANED_DIR / "import_report.json", report)

    print("Dataset build finished.")
    print(json.dumps(report["summary"], ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
