#!/usr/bin/env bash
# Everything the ground builders read, into one directory outside the repo
# (~900 MB): AWMC's ancient water, Natural Earth, the vegetation raster.
#   scripts/fetch-ground-sources.sh <dir>
# Needs python3 with: numpy scipy pillow shapely pyogrio geopandas rasterio
# Elevation tiles are fetched by build-ground-tiles.ts itself (--fetch).
set -euo pipefail
dir=${1:?usage: fetch-ground-sources.sh <dir>}
mkdir -p "$dir/raw/osm" "$dir/water" "$dir/tint"
cd "$dir"
awmc="https://raw.githubusercontent.com/AWMC/geodata/master"
ne="https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson"
get() { [ -s "$2" ] || curl -sSfL --retry 3 -o "$2" "$1"; }

regions="Adriatic_Tyrhhenian Aegean East_Med Black_Sea Iberia British Red_Sea Atlantic Caspian Arabian Persian_Sea"
for r in $regions; do get "$awmc/Physical%20Data/open_water_osm_edits/OW_$r.geojson" "raw/osm/$r.geojson" & done
work="$awmc/Physical%20Data/open_water_awmc_work"
for e in shp shx dbf prj; do
  for k in archaic classical hellenistic roman late; do get "$work/${k}_open_water/${k}_open_water.$e" "raw/$k.$e" & done
  get "$work/openwater_base/open_water_base.$e" "raw/base.$e" &
done
get "$awmc/Physical%20Data/inland_water/inland-water.zip" raw/inland.zip &
get "$awmc/Physical%20Shapefiles%20Apr%202024.zip" raw/phys.zip &
for f in ne_10m_land ne_50m_land ne_10m_lakes ne_10m_rivers_lake_centerlines; do get "$ne/$f.geojson" "water/$f.json" & done
get "https://naciscdn.org/naturalearth/10m/raster/NE2_LR_LC.zip" raw/tint.zip &
wait

unzip -qjo raw/tint.zip '*.tif' '*.tfw' '*.prj' -d tint
cp water/ne_50m_land.json tint/
unzip -qjo raw/inland.zip '*inland-water-osm.*' -d water || unzip -qjo raw/phys.zip '*inland-water-osm.*' -d water
unzip -qjo raw/phys.zip '*awmc-osm-rivers.*' -d water || unzip -qjo raw/inland.zip '*awmc-osm-rivers.*' -d water

# FlatGeobuf, one polygon per row: the GeoJSON takes minutes to parse, this seconds
SHAPE_RESTORE_SHX=YES python3 - <<'PY'
import glob, os
import geopandas as gpd, pyogrio
jobs = [(p, f"water/osm_{os.path.basename(p)[:-8]}.fgb") for p in glob.glob("raw/osm/*.geojson")]
jobs += [(f"raw/{k}.shp", f"water/{k}.fgb") for k in ("base", "archaic", "classical", "hellenistic", "roman", "late")]
for src, dst in jobs:
    g = pyogrio.read_dataframe(src, on_invalid="ignore").geometry
    pyogrio.write_dataframe(gpd.GeoDataFrame(geometry=g[~g.isna()].explode(ignore_index=True), crs=4326), dst)
    print(dst, flush=True)
PY
echo "Ready. Now:
  python3 scripts/build-water-tiles.py $dir/water
  python3 scripts/build-ground-tint.py $dir/tint
  npx tsx scripts/build-ground-tiles.ts $dir/elevation --levels=0-7 --fetch
  python3 scripts/extend-to-sea.py $dir/water territories   (then: empires)"
