#!/usr/bin/env python3
"""
2-bosqich (2.2): CSV fayllarni (weather_daily, soil_points, crop_stats_uz)
Supabase REST orqali yuklash yoki SQL fayl yaratish.

Ishlatish:
  python scripts/load_csv_to_supabase.py --sql-only
  SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... python scripts/load_csv_to_supabase.py
"""
import argparse
import csv
import os
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATA = Path("/mnt/d/smartagro_data") if Path("/mnt/d/smartagro_data").exists() else ROOT / "data_pipeline" / "data"


def ffloat(v):
    if v is None or v == "":
        return None
    try:
        return float(v)
    except ValueError:
        return None


def sqlesc(s: str) -> str:
    return str(s).replace("'", "''")


def load_weather(data_dir: Path, limit_days_per_point: int = 120):
    rows = []
    wdir = data_dir / "weather"
    if not wdir.exists():
        return rows
    for path in sorted(wdir.glob("*.csv")):
        with path.open("r", encoding="utf-8") as f:
            file_rows = list(csv.DictReader(f))
            if "history_" in path.name and limit_days_per_point > 0:
                file_rows = file_rows[-limit_days_per_point:]
            for r in file_rows:
                rows.append({
                    "point": r["point"],
                    "date": r["date"],
                    "temperature_2m_max": ffloat(r.get("temperature_2m_max")),
                    "temperature_2m_min": ffloat(r.get("temperature_2m_min")),
                    "temperature_2m_mean": ffloat(r.get("temperature_2m_mean")),
                    "precipitation_sum": ffloat(r.get("precipitation_sum")),
                    "et0_fao_evapotranspiration": ffloat(r.get("et0_fao_evapotranspiration")),
                    "shortwave_radiation_sum": ffloat(r.get("shortwave_radiation_sum")),
                    "windspeed_10m_max": ffloat(r.get("windspeed_10m_max")),
                })
    return rows


def load_soil(data_dir: Path):
    path = data_dir / "soil" / "soilgrids_points.csv"
    if not path.exists():
        return []
    out = []
    with path.open("r", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            out.append({
                "point": r["point"],
                "lat": float(r["lat"]),
                "lon": float(r["lon"]),
                "property": r["property"],
                "depth": r["depth"],
                "mean_value": ffloat(r.get("mean_value")),
            })
    return out


def load_fao(data_dir: Path):
    path = data_dir / "fao" / "production_uzbekistan.csv"
    if not path.exists():
        return []
    out = []
    with path.open("r", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            yr = int(r.get("Year") or 0)
            val = ffloat(r.get("Value"))
            if yr < 2015 or val is None:
                continue
            if r.get("Element") not in ("Production", "Yield", "Area harvested"):
                continue
            out.append({
                "domain": "production",
                "item": r["Item"],
                "element": r["Element"],
                "year": yr,
                "unit": r.get("Unit", ""),
                "value": val,
            })
    return out


def upsert_batch(url: str, key: str, table: str, rows: list, on_conflict: str):
    if not rows:
        return
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates",
    }
    endpoint = f"{url.rstrip('/')}/rest/v1/{table}?on_conflict={on_conflict}"
    for i in range(0, len(rows), 250):
        batch = rows[i:i + 250]
        r = requests.post(endpoint, headers=headers, json=batch, timeout=60)
        r.raise_for_status()
    print(f"  [Supabase] {table}: {len(rows)} qator yuklandi")


def write_sql_seed(out_path: Path, weather: list, soil: list, fao: list):
    lines = [
        "-- Stage 2.2: Sampled weather_daily, soil_points, crop_stats_uz seed",
        "",
    ]
    for r in soil:
        mv = "NULL" if r["mean_value"] is None else str(r["mean_value"])
        lines.append(
            f"insert into soil_points (point, lat, lon, property, depth, mean_value) "
            f"values ('{sqlesc(r['point'])}', {r['lat']}, {r['lon']}, '{sqlesc(r['property'])}', '{sqlesc(r['depth'])}', {mv}) "
            f"on conflict (point, property, depth) do update set mean_value=excluded.mean_value;"
        )
    for r in weather[:200]:
        vals = [
            "NULL" if r[k] is None else str(r[k])
            for k in (
                "temperature_2m_max", "temperature_2m_min", "temperature_2m_mean",
                "precipitation_sum", "et0_fao_evapotranspiration",
                "shortwave_radiation_sum", "windspeed_10m_max"
            )
        ]
        lines.append(
            f"insert into weather_daily (point, date, temperature_2m_max, temperature_2m_min, temperature_2m_mean, precipitation_sum, et0_fao_evapotranspiration, shortwave_radiation_sum, windspeed_10m_max) "
            f"values ('{sqlesc(r['point'])}', '{r['date']}', {', '.join(vals)}) "
            f"on conflict (point, date) do update set temperature_2m_mean=excluded.temperature_2m_mean;"
        )
    for r in fao[:300]:
        lines.append(
            f"insert into crop_stats_uz (domain, item, element, year, unit, value) "
            f"values ('{r['domain']}', '{sqlesc(r['item'])}', '{sqlesc(r['element'])}', {r['year']}, '{sqlesc(r['unit'])}', {r['value']}) "
            f"on conflict (domain, item, element, year) do update set value=excluded.value;"
        )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"[SQL] Yozildi -> {out_path} ({len(soil)} soil, {min(len(weather), 200)} weather, {min(len(fao), 300)} fao)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir", default=str(DEFAULT_DATA))
    ap.add_argument("--sql-only", action="store_true")
    args = ap.parse_args()

    ddir = Path(args.data_dir)
    if not ddir.exists() and (ROOT / "data_pipeline" / "data").exists():
        ddir = ROOT / "data_pipeline" / "data"

    weather = load_weather(ddir)
    soil = load_soil(ddir)
    fao = load_fao(ddir)
    print(f"Topildi: weather={len(weather)}, soil={len(soil)}, fao={len(fao)}")

    if args.sql_only or not os.getenv("SUPABASE_SERVICE_ROLE_KEY"):
        write_sql_seed(ROOT / "supabase" / "SEED_TIMESERIES.sql", weather, soil, fao)
        if not args.sql_only:
            print("SUPABASE_URL va SUPABASE_SERVICE_ROLE_KEY berilmagani uchun SQL fayl yaratildi.")
        return

    url = os.environ["SUPABASE_URL"]
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    upsert_batch(url, key, "soil_points", soil, "point,property,depth")
    upsert_batch(url, key, "weather_daily", weather, "point,date")
    upsert_batch(url, key, "crop_stats_uz", fao, "domain,item,element,year")


if __name__ == "__main__":
    main()
