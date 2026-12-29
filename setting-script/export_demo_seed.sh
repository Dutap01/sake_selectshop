#!/usr/bin/env bash
# [개발용] 시연 모드 예시 데이터 다시 뽑기 — 개발 컨테이너 안에서, 백엔드를 한 번 띄워 시드가 들어간 뒤 실행.
#   ./setting-script/export_demo_seed.sh
# 결과: frontend/src/demo/seed.json (테이블 그대로) · frontend/public/demo-photos/ (상품 사진)
set -euo pipefail
cd "$(dirname "$0")/.."

TABLES=(region brewery sake_type importer rice tag sake sake_taste sake_photo sake_tag stock_movement qr_code setting change_log)
OUT=frontend/src/demo/seed.json
PHOTOS=frontend/public/demo-photos
export PGPASSWORD=sake_select
q() { psql -h localhost -U sake_select -d sake_select -qtAX -c "$1"; }

{
  printf '{"exportedAt":%s' "$(q "select to_json(now())")"
  for t in "${TABLES[@]}"; do
    where=""
    [[ $t == setting ]] && where="where key not like '%hash%'"   # 비밀번호 · PIN 해시는 빼고
    printf ',"%s":%s' "$t" "$(q "select coalesce(json_agg(x order by 1), '[]') from (select * from $t $where) x")"
  done
  printf '}\n'
} > "$OUT.tmp"

# 시각을 UTC 밀리초 ISO 로 맞추고 보기 좋게 줄바꿈
node -e '
const fs = require("fs");
const iso = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/;
const s = JSON.parse(fs.readFileSync(process.argv[1], "utf8"), (k, v) =>
  typeof v === "string" && iso.test(v) ? new Date(v).toISOString() : v);
fs.writeFileSync(process.argv[2], JSON.stringify(s, null, 1) + "\n");
' "$OUT.tmp" "$OUT"
rm -f "$OUT.tmp"

mkdir -p "$PHOTOS"
for f in $(q "select file_name from sake_photo"); do
  cp "backend/data/uploads/$f" "$PHOTOS/$f"
done
echo "seed.json · demo-photos 생성 ($(ls "$PHOTOS" | wc -l) 장)"
