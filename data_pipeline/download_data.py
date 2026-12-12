#!/usr/bin/env python3
"""
Smart Agro AI - data yuklovchi (tekshirilgan va tuzatilgan).

Ishlatish:
  python download_data.py status          # hajm va byudjetni ko'rish
  python download_data.py weather         # Open-Meteo tarixiy ob-havo (Xorazm)
  python download_data.py nasa            # NASA POWER agroiqlim
  python download_data.py soil            # SoilGrids tuproq (Xorazm dala nuqtalari)
  python download_data.py fao             # FAOSTAT -> faqat O'zbekiston qatorlari
  python download_data.py images          # PlantDoc (git) + Kaggle datasetlar
  python download_data.py all             # rasmlardan boshqa hammasi

Hammasi ./data/ ichiga tushadi. Byudjet: 10 GB.
"""
import argparse
import csv
import io
import os
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from datetime import date, timedelta
from pathlib import Path

import requests


def _default_root() -> Path:
    env_dir = os.getenv("SMARTAGRO_DATA_DIR")
    if env_dir:
        return Path(env_dir)
    d_drive = Path("/mnt/d") if Path("/mnt/d").exists() else Path("D:/") if Path("D:/").exists() else None
    if d_drive is not None:
        return d_drive / "smartagro_data"
    return Path(__file__).parent / "data"


ROOT = _default_root()
LIMIT_GB = 10.0

# Xorazm viloyati dala nuqtalari (shahar markazidan tashqari — SoilGrids bo'sh qaytarmasligi uchun)
POINTS = {
    "urgench": (41.51, 60.53),
    "khiva": (41.34, 60.31),
    "shovot": (41.68, 60.26),
    "xonqa": (41.45, 60.81),
    "hazorasp": (41.29, 61.03),
}

START_YEAR = 2015

# Kaggle datasetlari (kaggle.com -> ~/.kaggle/kaggle.json kerak)
KAGGLE = {
    "plantvillage": "abdallahalidev/plantvillage-dataset",
    "cotton": "janmejaybhoi/cotton-disease-dataset",
    "rice": "vbookshelf/rice-leaf-diseases",
    "fruits360": "moltean/fruits",
}
GIT = {
    "plantdoc": "https://github.com/pratikkayal/PlantDoc-Dataset.git",
}

FAO = {
    "production": "https://bulks-faostat.fao.org/production/Production_Crops_Livestock_E_All_Data_(Normalized).zip",
    "prices": "https://bulks-faostat.fao.org/production/Prices_E_All_Data_(Normalized).zip",
}


def dir_size_gb(p: Path) -> float:
    if not p.exists():
        return 0.0
    return sum(f.stat().st_size for f in p.rglob("*") if f.is_file()) / 1e9


def check_budget(extra_gb: float = 0.0):
    used = dir_size_gb(ROOT)
    if used + extra_gb > LIMIT_GB:
        sys.exit(f"Byudjet oshdi: {used:.2f} GB ishlatilgan, limit {LIMIT_GB} GB.")


def get(url, params=None, retries=4, timeout=120, stream=False):
    last = None
    for i in range(retries):
        try:
            r = requests.get(url, params=params, timeout=timeout, stream=stream)
            if r.status_code == 429:
                time.sleep(10 * (i + 1))
                continue
            r.raise_for_status()
            return r
        except Exception as e:
            last = e
            time.sleep(3 * (i + 1))
    raise RuntimeError(f"So'rov muvaffaqiyatsiz: {url} ({last})")


def write_csv(path: Path, header, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)


def cmd_weather(_):
    out = ROOT / "weather"
    end = date.today() - timedelta(days=7)
    daily = (
        "temperature_2m_max,temperature_2m_min,temperature_2m_mean,"
        "precipitation_sum,et0_fao_evapotranspiration,"
        "shortwave_radiation_sum,windspeed_10m_max"
    )
    cols = daily.split(",")
    for name, (lat, lon) in POINTS.items():
        print(f"[weather] {name} ...")
        j = get(
            "https://archive-api.open-meteo.com/v1/archive",
            {
                "latitude": lat,
                "longitude": lon,
                "start_date": f"{START_YEAR}-01-01",
                "end_date": end.isoformat(),
                "daily": daily,
                "timezone": "Asia/Tashkent",
            },
        ).json()
        d = j["daily"]
        rows = [[name, d["time"][i]] + [d[c][i] for c in cols] for i in range(len(d["time"]))]
        write_csv(out / f"history_{name}.csv", ["point", "date"] + cols, rows)
        time.sleep(1)

        f = get(
            "https://api.open-meteo.com/v1/forecast",
            {
                "latitude": lat,
                "longitude": lon,
                "daily": daily,
                "forecast_days": 16,
                "timezone": "Asia/Tashkent",
            },
        ).json()["daily"]
        rows = [[name, f["time"][i]] + [f[c][i] for c in cols] for i in range(len(f["time"]))]
        write_csv(out / f"forecast_{name}.csv", ["point", "date"] + cols, rows)
        time.sleep(1)
    print("[weather] tayyor")


def cmd_nasa(_):
    out = ROOT / "nasa_power"
    params_list = "T2M,T2M_MAX,T2M_MIN,PRECTOTCORR,ALLSKY_SFC_SW_DWN,RH2M,WS2M"
    end = (date.today() - timedelta(days=10)).strftime("%Y%m%d")
    for name, (lat, lon) in POINTS.items():
        print(f"[nasa] {name} ...")
        j = get(
            "https://power.larc.nasa.gov/api/temporal/daily/point",
            {
                "parameters": params_list,
                "community": "AG",
                "latitude": lat,
                "longitude": lon,
                "start": f"{START_YEAR}0101",
                "end": end,
                "format": "JSON",
            },
            timeout=300,
        ).json()
        p = j["properties"]["parameter"]
        keys = list(p.keys())
        days = sorted(p[keys[0]].keys())
        rows = [[name, d] + [p[k][d] for k in keys] for d in days]
        write_csv(out / f"nasa_{name}.csv", ["point", "date"] + keys, rows)
        time.sleep(2)
    print("[nasa] tayyor (-999 = ma'lumot yo'q)")


def cmd_soil(_):
    out = ROOT / "soil"
    props = ["phh2o", "clay", "sand", "silt", "soc", "cec", "nitrogen"]
    depths = ["0-5cm", "5-15cm", "15-30cm"]
    rows = []
    for name, (lat, lon) in POINTS.items():
        print(f"[soil] {name} ...")
        try:
            j = get(
                "https://rest.isric.org/soilgrids/v2.0/properties/query",
                {
                    "lat": lat,
                    "lon": lon,
                    "property": props,
                    "depth": depths,
                    "value": "mean",
                },
                timeout=180,
            ).json()
        except RuntimeError as e:
            print("  o'tkazib yuborildi:", e)
            continue
        for layer in j["properties"]["layers"]:
            unit_factor = layer["unit_measure"].get("d_factor", 1) or 1
            for dep in layer["depths"]:
                v = dep["values"].get("mean")
                rows.append(
                    [
                        name,
                        lat,
                        lon,
                        layer["name"],
                        dep["label"],
                        None if v is None else round(v / unit_factor, 3),
                    ]
                )
        time.sleep(2)
    write_csv(out / "soilgrids_points.csv", ["point", "lat", "lon", "property", "depth", "mean_value"], rows)
    print("[soil] tayyor (d_factor ga bo'lingan real qiymatlar).")


def cmd_fao(_):
    out = ROOT / "fao"
    out.mkdir(parents=True, exist_ok=True)
    for name, url in FAO.items():
        print(f"[fao] {name} yuklanmoqda (stream orqali, RAM tejaydi) ...")
        try:
            r = get(url, timeout=600, stream=True)
            with tempfile.NamedTemporaryFile(suffix=".zip", delete=False) as tmp:
                tmp_path = Path(tmp.name)
                for chunk in r.iter_content(chunk_size=1024 * 1024):
                    if chunk:
                        tmp.write(chunk)
        except RuntimeError as e:
            print("  xato:", e)
            continue

        try:
            with zipfile.ZipFile(tmp_path) as z:
                member = next(
                    n
                    for n in z.namelist()
                    if n.endswith(".csv")
                    and "Flags" not in n
                    and "AreaCodes" not in n
                    and "ItemCodes" not in n
                )
                kept = 0
                with z.open(member) as raw:
                    text = io.TextIOWrapper(raw, encoding="latin-1", newline="")
                    reader = csv.DictReader(text)
                    dst = out / f"{name}_uzbekistan.csv"
                    with open(dst, "w", newline="", encoding="utf-8") as f:
                        w = csv.DictWriter(f, fieldnames=reader.fieldnames)
                        w.writeheader()
                        for row in reader:
                            if row.get("Area") == "Uzbekistan":
                                w.writerow(row)
                                kept += 1
                print(f"  {kept} qator saqlandi -> {dst.name}")
        finally:
            tmp_path.unlink(missing_ok=True)

    print("[fao] tayyor (faqat O'zbekiston qoldirildi, xom zip o'chirildi)")


def cmd_images(_):
    out = ROOT / "images_raw"
    out.mkdir(parents=True, exist_ok=True)
    if shutil.which("git"):
        for name, url in GIT.items():
            dst = out / name
            if dst.exists():
                print(f"[images] {name} bor, o'tkazildi")
                continue
            check_budget(1.0)
            print(f"[images] git clone {name} ...")
            subprocess.run(["git", "clone", "--depth", "1", url, str(dst)], check=False)
    else:
        print("[images] git topilmadi, PlantDoc o'tkazildi")

    if shutil.which("kaggle"):
        for name, slug in KAGGLE.items():
            dst = out / name
            if dst.exists() and any(dst.iterdir()):
                print(f"[images] {name} bor, o'tkazildi")
                continue
            check_budget(2.0)
            print(f"[images] kaggle {slug} ...")
            subprocess.run(["kaggle", "datasets", "download", "-d", slug, "-p", str(dst), "--unzip"], check=False)
    else:
        print("[images] kaggle CLI yo'q. 'pip install kaggle' va ~/.kaggle/kaggle.json kerak.")
    print("[images] keyin: python prepare_images.py")


def cmd_status(_):
    used_gb = dir_size_gb(ROOT)
    used_mb = used_gb * 1000
    print(f"Jami: {used_gb:.3f} GB ({used_mb:.1f} MB) / {LIMIT_GB} GB")
    if ROOT.exists():
        for sub in sorted(p for p in ROOT.iterdir() if p.is_dir()):
            sgb = dir_size_gb(sub)
            print(f"  {sub.name:15s} {sgb * 1000:7.2f} MB ({sgb:.3f} GB)")


def cmd_all(args):
    for fn in (cmd_weather, cmd_nasa, cmd_soil, cmd_fao):
        try:
            fn(args)
        except Exception as e:
            print(f"XATO ({fn.__name__}): {e}")
    cmd_status(args)


def main():
    global ROOT
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["status", "weather", "nasa", "soil", "fao", "images", "all"])
    ap.add_argument("--dir", default="", help="Saqlash papkasi (default: D:/smartagro_data agar D disk bo'lsa)")
    a = ap.parse_args()
    if a.dir:
        ROOT = Path(a.dir)
    print(f"[storage] Data papkasi: {ROOT}")
    ROOT.mkdir(parents=True, exist_ok=True)
    {
        "status": cmd_status,
        "weather": cmd_weather,
        "nasa": cmd_nasa,
        "soil": cmd_soil,
        "fao": cmd_fao,
        "images": cmd_images,
        "all": cmd_all,
    }[a.cmd](a)


if __name__ == "__main__":
    main()
