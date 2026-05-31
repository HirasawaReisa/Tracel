#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Build final cleaned dataset from discovery report.

Strict rules:
- import only status=ok targets from discovery_report_merged_fixed.json
- roads come from OSM original road geometry only (no synthetic link roads)
- foods come only from OSM amenity tags
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Set, Tuple

from build_real_dataset import (  # type: ignore
    build_full_road_graph,
    expand_bbox,
    query_internal,
    road_node_key,
    haversine_m,
)


ROOT = Path(__file__).resolve().parents[2]
CLEANED = ROOT / "data" / "cleaned"
DISCOVERY = CLEANED / "discovery_report_merged_fixed.json"


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def profile_for(tp: str) -> Tuple[str, List[str]]:
    if tp == "campus":
        return "综合大学", ["高校", "校园"]
    return "自然风光", ["景区", "旅游"]


def cuisine_by_amenity(tags: Dict[str, Any], amenity: str) -> str:
    c = str(tags.get("cuisine") or "").strip()
    if c:
        return c
    return {
        "cafe": "咖啡轻食",
        "canteen": "食堂",
        "fast_food": "快餐",
        "food_court": "综合餐饮",
        "restaurant": "本地餐饮",
    }.get(amenity, "本地餐饮")


def build() -> Dict[str, int]:
    report = json.loads(DISCOVERY.read_text(encoding="utf-8"))
    items = [x for x in report.get("items", []) if x.get("status") == "ok"]

    destinations: List[Dict[str, Any]] = []
    facilities: List[Dict[str, Any]] = []
    roads: List[Dict[str, Any]] = []
    foods: List[Dict[str, Any]] = []
    tour_routes: List[Dict[str, Any]] = []

    fac_counter = 1
    gate_counter = 1
    food_counter = 1
    road_counter = 1

    for di, item in enumerate(items, start=1):
        t = item["target"]
        chosen = item.get("chosen") or {}
        did = f"dest-{di:03d}"
        category, tags = profile_for(str(t["type"]))

        destinations.append(
            {
                "id": did,
                "name": str(t["name"]),
                "type": str(t["type"]),
                "category": category,
                "tags": tags,
                "description": str(t["name"]),
                "coverImage": "",
                "location": {
                    "lat": float(chosen.get("lat") or 0.0),
                    "lng": float(chosen.get("lng") or 0.0),
                    "address": str(t["city"]),
                    "city": str(t["city"]),
                },
                "hotScore": None,
                "rating": None,
                "ratingCount": None,
                "visitCount": None,
            }
        )

        # destination bbox for road query
        bounds = chosen.get("bounds") or [float(chosen.get("lat") or 0.0) - 0.01, float(chosen.get("lng") or 0.0) - 0.01, float(chosen.get("lat") or 0.0) + 0.01, float(chosen.get("lng") or 0.0) + 0.01]
        core_bbox = (float(bounds[0]), float(bounds[1]), float(bounds[2]), float(bounds[3]))
        query_bbox = expand_bbox(core_bbox, pad=0.2)

        _, road_elements = query_internal(query_bbox)
        node_xy, road_segments, _ = build_full_road_graph(road_elements, core_bbox)

        # ingest discovered facilities first
        src_facilities = item.get("facilities", [])
        src_to_new: Dict[str, str] = {}
        seen_food_sig: Set[str] = set()

        for f in src_facilities:
            src_id = str(f.get("id") or "")
            is_gate = bool(f.get("is_gate"))
            if is_gate:
                fid = f"gate-{gate_counter:05d}"
                gate_counter += 1
            else:
                fid = f"fac-{fac_counter:05d}"
                fac_counter += 1
            src_to_new[src_id] = fid

            facilities.append(
                {
                    "id": fid,
                    "destinationId": did,
                    "name": str(f.get("name") or "未命名设施"),
                    "category": str(f.get("category") or "other"),
                    "lat": float(f.get("lat") or 0.0),
                    "lng": float(f.get("lng") or 0.0),
                    "floor": None,
                    "buildingId": None,
                    "hotScore": None,
                    "isOpen": True,
                    "is_gate": is_gate,
                }
            )

            tags0 = ((f.get("osm") or {}).get("tags") or {})
            amenity = str(tags0.get("amenity") or "").lower()
            if amenity in {"restaurant", "cafe", "fast_food", "canteen", "food_court"}:
                sig = f"{str(f.get('name') or '')}|{round(float(f.get('lat') or 0.0),6)}|{round(float(f.get('lng') or 0.0),6)}"
                if sig in seen_food_sig:
                    continue
                seen_food_sig.add(sig)
                foods.append(
                    {
                        "id": f"food-{food_counter:06d}",
                        "destinationId": did,
                        "name": str(f.get("name") or "未命名餐饮"),
                        "cuisine": cuisine_by_amenity(tags0, amenity),
                        "restaurant": str(f.get("name") or "未命名餐饮"),
                        "price": None,
                        "rating": None,
                        "hotScore": None,
                        "image": "",
                        "facilityId": fid,
                    }
                )
                food_counter += 1

        # add road nodes as facilities (so roads endpoints are valid facility IDs)
        road_node_to_fac: Dict[str, str] = {}
        for ni, (k, (lat, lon)) in enumerate(sorted(node_xy.items()), start=1):
            fid = f"fac-rn-{di:03d}-{ni:05d}"
            road_node_to_fac[k] = fid
            facilities.append(
                {
                    "id": fid,
                    "destinationId": did,
                    "name": f"路网节点-{ni:05d}",
                    "category": "other",
                    "lat": lat,
                    "lng": lon,
                    "floor": None,
                    "buildingId": None,
                    "hotScore": None,
                    "isOpen": True,
                    "is_gate": False,
                }
            )

        # roads from original OSM road segments only
        for seg in road_segments:
            fk = str(seg.get("from_key"))
            tk = str(seg.get("to_key"))
            from_id = road_node_to_fac.get(fk)
            to_id = road_node_to_fac.get(tk)
            if not from_id or not to_id or from_id == to_id:
                continue
            roads.append(
                {
                    "id": f"road-{road_counter:06d}",
                    "destinationId": did,
                    "name": str(seg.get("name") or ""),
                    "fromFacilityId": from_id,
                    "toFacilityId": to_id,
                    "distance": float(seg.get("distance") or 0.0),
                    "transportTypes": ["walk", "bicycle"],
                    "isBidirectional": not bool(seg.get("oneway")),
                    "polyline": [{"lat": float(p[0]), "lng": float(p[1])} for p in (seg.get("polyline") or [])],
                }
            )
            road_counter += 1

    gates = [f for f in facilities if f.get("is_gate")]
    summary = {
        "destinations": len(destinations),
        "facilities": len(facilities),
        "gates": len(gates),
        "roads": len(roads),
        "foods": len(foods),
        "tour_routes": len(tour_routes),
    }

    write_json(CLEANED / "destinations.json", destinations)
    write_json(CLEANED / "facilities.json", facilities)
    write_json(CLEANED / "gates.json", gates)
    write_json(CLEANED / "roads.json", roads)
    write_json(CLEANED / "foods.json", foods)
    write_json(CLEANED / "tour_routes.json", tour_routes)
    write_json(
        CLEANED / "import_report.json",
        {
            "summary": {
                "target_scenic": sum(1 for x in items if x["target"]["type"] == "scenic"),
                "target_campus": sum(1 for x in items if x["target"]["type"] == "campus"),
                "actual_scenic": sum(1 for x in items if x["target"]["type"] == "scenic"),
                "actual_campus": sum(1 for x in items if x["target"]["type"] == "campus"),
            },
            "generated_counts": summary,
        },
    )
    return summary


def main() -> None:
    s = build()
    print(json.dumps(s, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

