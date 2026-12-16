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
LIMIT_GB = 150.0 if ("/mnt/d" in str(ROOT) or "D:" in str(ROOT)) else 25.0

# Xorazm viloyati dala nuqtalari (shahar markazidan tashqari — SoilGrids bo'sh qaytarmasligi uchun)
POINTS = {
    "urgench": (41.51, 60.53),
    "khiva": (41.34, 60.31),
    "shovot": (41.68, 60.26),
    "xonqa": (41.45, 60.81),
    "hazorasp": (41.29, 61.03),
}

START_YEAR = 2015

# Barcha 9 ta tasvir datasetining katalogi va tijorat litsenziyasi holati
DATASET_CATALOG = {
    "plantvillage": {
        "source_type": "git_or_kaggle",
        "target": "abdallahalidev/plantvillage-dataset",
        "git_fallback": "https://github.com/spMohanty/PlantVillage-Dataset.git",
        "git_sparse_path": "raw/color",
        "classes": 38,
        "est_gb": 1.8,
        "license": "CC0 / Public Domain",
        "commercial_safe": True,
        "note": "14 ekin, 38 sinf, laboratoriya foni (~54k rasm).",
    },
    "plantdoc": {
        "source_type": "git",
        "target": "https://github.com/pratikkayal/PlantDoc-Dataset.git",
        "classes": 27,
        "est_gb": 0.9,
        "license": "CC BY 4.0",
        "commercial_safe": True,
        "note": "Real dala sharoitidagi 27 sinf rasmlari.",
    },
    "rice_v1": {
        "source_type": "kaggle",
        "target": "vbookshelf/rice-leaf-diseases",
        "classes": 3,
        "est_gb": 0.1,
        "license": "CC0 / Open",
        "commercial_safe": True,
        "note": "Sholi barg kasalliklari (Bacterial leaf blight, Brown spot, Leaf smut).",
    },
    "rice_v2": {
        "source_type": "kaggle",
        "target": "minhhuy2810/rice-diseases-image-dataset",
        "classes": 4,
        "est_gb": 0.8,
        "license": "CC BY / Open",
        "commercial_safe": True,
        "note": "Sholi barg kasalliklari kengaytirilgan to'plam (LeafBlast, Hispa, BrownSpot).",
    },
    "wheat_rust": {
        "source_type": "kaggle",
        "target": "kushagra3204/wheat-plant-diseases",
        "classes": 15,
        "est_gb": 1.2,
        "license": "CC BY / Research-Open",
        "commercial_safe": True,
        "note": "Bug'doy zang (yellow/brown/stem rust) va boshqa kasalliklar.",
    },
    "crop_diseases": {
        "source_type": "kaggle",
        "target": "shubhamsharma21/five-crop-diseases-dataset",
        "classes": 17,
        "est_gb": 1.5,
        "license": "Kaggle Open",
        "commercial_safe": True,
        "note": "Bug'doy, sholi, makkajo'xori, kartoshka, shakarqamish kasalliklari.",
    },
    "cotton": {
        "source_type": "kaggle",
        "target": "janmejaybhoi/cotton-disease-dataset",
        "classes": 4,
        "est_gb": 0.3,
        "license": "Kaggle Open",
        "commercial_safe": True,
        "note": "Paxta bargi va ko'sak kasalliklari.",
    },
    "ip102": {
        "source_type": "git_or_kaggle",
        "target": "asyncrobot/ip102-dataset",
        "git_fallback": "https://github.com/xpwu95/IP102.git",
        "classes": 102,
        "est_gb": 4.2,
        "license": "Academic © Authors (Roboflow subset CC BY 4.0)",
        "commercial_safe": False,
        "note": "102 sinf zararkunanda, 75,000+ rasm. Tijorat ilovasi uchun alohida ruxsat yoki CC-BY subset kerak.",
    },
    "plantwild": {
        "source_type": "huggingface",
        "target": "uqtwei2/PlantWild",
        "classes": 89,
        "est_gb": 3.5,
        "license": "CC-BY-NC-ND-4.0 (FAQAT NO-TIJORAT)",
        "commercial_safe": False,
        "note": "Real tabiiy dala rasmlari. Faqat R&D va benchmark uchun — pullik obunada ishlatmang!",
    },
    "cassava": {
        "source_type": "kaggle_comp",
        "target": "cassava-leaf-disease-classification",
        "classes": 5,
        "est_gb": 5.5,
        "license": "Kaggle Competition (Research / Non-commercial)",
        "commercial_safe": False,
        "note": "5 sinf manioka bargi; O'zbekistonda ekilmasa-da pretraining uchun foydali.",
    },
    "ai_challenger": {
        "source_type": "kaggle",
        "target": "lavaman151/plantifydr-dataset",
        "classes": 61,
        "est_gb": 4.5,
        "license": "Restricted / No clear commercial license (PDR2018)",
        "commercial_safe": False,
        "note": "AI Challenger PDR2018 (Xitoy): asl sayt yopilgan, tijorat litsenziyasi aniq emas — ehtiyot bo'ling.",
    },
    "fruits360": {
        "source_type": "kaggle",
        "target": "moltean/fruits",
        "classes": 278,
        "est_gb": 2.4,
        "license": "CC BY-SA 4.0 / Kaggle Open",
        "commercial_safe": True,
        "note": "Fruits-360: 278 xil meva, sabzavot, yong'oq va qo'ziqorin rasmlari (bozor sifati uchun).",
    },
    "leaf_species_100": {
        "source_type": "direct_zip",
        "target": "https://archive.ics.uci.edu/static/public/241/one+hundred+plant+species+leaves+data+set.zip",
        "classes": 100,
        "est_gb": 0.04,
        "license": "CC BY 4.0 (UCI ML Repo #241)",
        "commercial_safe": True,
        "note": "100 tur o'simlik bargi (1,600 rasm + shakl/tekstura deskriptorlari).",
    },
    "folio": {
        "source_type": "direct_zip",
        "target": "https://archive.ics.uci.edu/static/public/338/folio.zip",
        "classes": 32,
        "est_gb": 0.25,
        "license": "CC BY 4.0 (UCI ML Repo #338)",
        "commercial_safe": True,
        "note": "32 turdagi o'simlik barglari (har biridan 20 tadan rasm).",
    },
    "uci_seeds": {
        "source_type": "direct_zip",
        "target": "https://archive.ics.uci.edu/static/public/236/seeds.zip",
        "classes": 3,
        "est_gb": 0.01,
        "license": "CC BY 4.0 (UCI ML Repo #236)",
        "commercial_safe": True,
        "note": "Bug'doy donasi o'lchovlari (210 misol: Kama, Rosa, Canadian).",
    },
    "uci_aba_signaling": {
        "source_type": "direct_zip",
        "target": "https://archive.ics.uci.edu/static/public/173/abscisic+acid+signaling+network.zip",
        "classes": 2,
        "est_gb": 0.01,
        "license": "CC BY 4.0 (UCI ML Repo #173)",
        "commercial_safe": True,
        "note": "Abscisic Acid (ABA) qurg'oqchilik va barg og'izchasi signal tarmog'i (300 simulyatsiya).",
    },
    "oxford_flowers_102": {
        "source_type": "huggingface",
        "target": "dpdl-benchmark/oxford_flowers102",
        "classes": 102,
        "est_gb": 0.4,
        "license": "Open Academic / HuggingFace",
        "commercial_safe": True,
        "note": "Oxford 102 Flower dataseti (gullash bosqichi va umumiy CV benchmarki).",
    },
    "iris": {
        "source_type": "direct_zip",
        "target": "https://archive.ics.uci.edu/static/public/53/iris.zip",
        "classes": 3,
        "est_gb": 0.01,
        "license": "CC BY 4.0 (UCI ML Repo #53)",
        "commercial_safe": True,
        "note": "Iris (150 namuna) klassik gul biologiyasi to'plami.",
    },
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
    free_gb = shutil.disk_usage(ROOT if ROOT.exists() else ROOT.parent).free / 1e9
    if free_gb < max(1.0, extra_gb):
        sys.exit(f"Diskda bo'sh joy yetarli emas: {free_gb:.2f} GB qolgan, kamida {extra_gb:.1f} GB kerak.")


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


def cmd_catalog(_):
    print("\nFermerchi AI — 9+ Tasvir Datasetlari Katalogi va Litsenziya Tekshiruvi\n")
    total_safe = 0.0
    total_all = 0.0
    for name, info in DATASET_CATALOG.items():
        badge = "TIJORAT MUMKIN" if info["commercial_safe"] else "FAQAT R&D / LITSENZIYA XAVFI"
        print(f"- {name:14s} | {info['classes']:3d} sinf | ~{info['est_gb']:4.1f} GB | {badge}")
        print(f"    Manba ({info['source_type']}): {info['target']}")
        print(f"    Litsenziya: {info['license']}")
        print(f"    Izoh: {info['note']}")
        total_all += info["est_gb"]
        if info["commercial_safe"]:
            total_safe += info["est_gb"]
    print(f"\nJami xavfsiz tijorat hajmi: ~{total_safe:.1f} GB | Barchasi (--include-research bilan): ~{total_all:.1f} GB")


def _has_kaggle_auth() -> bool:
    if not shutil.which("kaggle") and not (Path(sys.executable).parent / "kaggle").exists():
        return False
    return (Path.home() / ".kaggle" / "kaggle.json").exists() or bool(os.getenv("KAGGLE_USERNAME") and os.getenv("KAGGLE_KEY"))


def _git_clone(url: str, dst: Path, sparse_path: str = ""):
    if sparse_path:
        subprocess.run(["git", "clone", "--depth", "1", "--filter=blob:none", "--sparse", url, str(dst)], check=False)
        subprocess.run(["git", "-C", str(dst), "sparse-checkout", "set", sparse_path], check=False)
    else:
        subprocess.run(["git", "clone", "--depth", "1", url, str(dst)], check=False)


def cmd_images(args):
    out = ROOT / "images_raw"
    out.mkdir(parents=True, exist_ok=True)
    include_research = bool(getattr(args, "include_research", False))
    only_list = [x.strip() for x in getattr(args, "datasets", "").split(",") if x.strip()]
    kaggle_ok = _has_kaggle_auth()
    kaggle_bin = shutil.which("kaggle") or str(Path(sys.executable).parent / "kaggle")
    hf_bin = shutil.which("huggingface-cli") or str(Path(sys.executable).parent / "huggingface-cli")

    for name, info in DATASET_CATALOG.items():
        if only_list and name not in only_list:
            continue
        if not info["commercial_safe"] and not include_research:
            print(f"[skip-license] {name} ({info['license']}) -> yuklash uchun '--include-research' qo'shing.")
            continue

        dst = out / name
        if dst.exists() and any(dst.iterdir()):
            print(f"[images] {name} mavjud, o'tkazildi")
            continue

        check_budget(float(info["est_gb"]))
        stype = info["source_type"]
        target = info["target"]

        if stype == "git":
            if not shutil.which("git"):
                print(f"[warn] git yo'q: {name} o'tkazildi")
                continue
            print(f"[images] git clone {name} ...")
            _git_clone(target, dst, info.get("git_sparse_path", ""))

        elif stype in ("kaggle", "git_or_kaggle"):
            if kaggle_ok:
                print(f"[images] kaggle datasets download {target} ...")
                subprocess.run([kaggle_bin, "datasets", "download", "-d", target, "-p", str(dst), "--unzip"], check=False)
            elif info.get("git_fallback") and shutil.which("git"):
                print(f"[images] kaggle.json yo'q, rasmiy GitHub fallback yuklanmoqda: {info['git_fallback']} ...")
                _git_clone(info["git_fallback"], dst, info.get("git_sparse_path", ""))
            else:
                print(f"[warn] {name} uchun ~/.kaggle/kaggle.json kerak (kaggle.com -> Account -> Create New Token).")

        elif stype == "kaggle_comp":
            if kaggle_ok:
                print(f"[images] kaggle competitions download {target} ...")
                subprocess.run([kaggle_bin, "competitions", "download", "-c", target, "-p", str(dst)], check=False)
            else:
                print(f"[warn] {name} uchun ~/.kaggle/kaggle.json va musobaqa qoidalariga rozilik kerak.")

        elif stype == "huggingface":
            if Path(hf_bin).exists() or shutil.which("huggingface-cli"):
                print(f"[images] huggingface-cli download {target} ...")
                subprocess.run([hf_bin, "download", target, "--repo-type", "dataset", "--local-dir", str(dst)], check=False)
            else:
                print(f"[warn] {name} (HuggingFace) uchun 'pip install huggingface_hub' kerak -> {target}")

        elif stype == "direct_zip":
            try:
                print(f"[uci/zip] {name} yuklanmoqda -> {target} ...")
                r = get(target, timeout=180, stream=True)
                dst.mkdir(parents=True, exist_ok=True)
                with zipfile.ZipFile(io.BytesIO(r.content)) as z:
                    z.extractall(dst)
                print(f"[uci/zip] {name} ochildi -> {dst}")
            except Exception as exc:
                print(f"[warn] {name} yuklanmadi: {exc}")

    print("[images] keyingi qadam: python prepare_images.py --src ... --dst ...")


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
    global ROOT, LIMIT_GB
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["status", "catalog", "weather", "nasa", "soil", "fao", "images", "all"])
    ap.add_argument("--dir", default="", help="Saqlash papkasi (default: D:/smartagro_data agar D disk bo'lsa)")
    ap.add_argument("--budget-gb", type=float, default=0.0, help="Maksimal hajm limiti (GB)")
    ap.add_argument("--include-research", action="store_true", help="PlantWild/IP102/Cassava/AI Challenger kabi R&D datasetlarni ham yuklash")
    ap.add_argument("--datasets", default="", help="Vergul bilan tanlangan dataset nomlari (masalan: plantvillage,plantdoc,wheat_rust)")
    a = ap.parse_args()
    if a.dir:
        ROOT = Path(a.dir)
    if a.budget_gb > 0:
        LIMIT_GB = a.budget_gb
    print(f"[storage] Data papkasi: {ROOT} (Limit: {LIMIT_GB} GB)")
    ROOT.mkdir(parents=True, exist_ok=True)
    {
        "status": cmd_status,
        "catalog": cmd_catalog,
        "weather": cmd_weather,
        "nasa": cmd_nasa,
        "soil": cmd_soil,
        "fao": cmd_fao,
        "images": cmd_images,
        "all": cmd_all,
    }[a.cmd](a)


if __name__ == "__main__":
    main()
