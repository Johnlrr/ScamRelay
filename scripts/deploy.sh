#!/usr/bin/env bash
# Deploy lên Render (SPEC §14.4). Chỉ linh chạy, chỉ từ main, chạy tay.
#
# Render build Dockerfile từ GitHub (repo public, nhánh main), nên commit phải được push trước.
# Cần Deploy Hook (Render → service → Settings → Deploy Hook). URL có chứa key: KHÔNG commit, KHÔNG in ra.
#   Đặt trong env RENDER_DEPLOY_HOOK, hoặc ghi vào file scripts/.deploy-hook (đã gitignore).
set -euo pipefail

cd "$(dirname "$0")/.."
SERVICE_URL="${SERVICE_URL:-https://scamrelay-1.onrender.com}"

branch="$(git rev-parse --abbrev-ref HEAD)"
if [[ "$branch" != "main" ]]; then
  echo "Chỉ deploy từ main (đang ở '$branch')." >&2
  exit 1
fi
if [[ -n "$(git status --porcelain)" ]]; then
  echo "Working tree chưa sạch; commit hoặc stash trước khi deploy." >&2
  exit 1
fi
git fetch -q origin main
if [[ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]]; then
  echo "main ở máy khác origin/main. Render build từ GitHub: pull/push cho khớp rồi chạy lại." >&2
  exit 1
fi

hook="${RENDER_DEPLOY_HOOK:-}"
if [[ -z "$hook" && -f scripts/.deploy-hook ]]; then
  hook="$(tr -d '[:space:]' < scripts/.deploy-hook)"
fi
if [[ -z "$hook" ]]; then
  echo "Thiếu Deploy Hook: đặt RENDER_DEPLOY_HOOK hoặc tạo scripts/.deploy-hook." >&2
  exit 1
fi

echo "Yêu cầu Render deploy $(git rev-parse --short HEAD) (origin/main)…"
curl -fsS -X POST "$hook" -o /dev/null || { echo "Gọi Deploy Hook thất bại (không in URL vì có key)." >&2; exit 1; }
echo "Đã gửi. Theo dõi build ở dashboard Render (Events, Logs); lần đầu khoảng 5–10 phút."
echo "Khi service Live: SMOKE_PASSWORD=... scripts/smoke.sh $SERVICE_URL"
