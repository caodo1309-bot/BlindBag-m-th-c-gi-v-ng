#!/usr/bin/env bash
# =============================================================================
# BlindBag – build và đẩy thư mục dist/ lên VPS Ubuntu chạy Nginx
#
# Cách dùng (chạy ở máy của bạn, trong thư mục gốc dự án):
#   SSH_TARGET=deploy@203.0.113.10 ./deploy/deploy-vps.sh
#   SSH_TARGET=deploy@203.0.113.10 SSH_PORT=2222 ./deploy/deploy-vps.sh
#   SSH_TARGET=local ./deploy/deploy-vps.sh     # đang đứng ngay trên VPS (build tại chỗ)
#   SKIP_BUILD=1 SSH_TARGET=... ./deploy/deploy-vps.sh   # dùng lại dist/ có sẵn
#
# Thứ tự đẩy file có chủ đích, để người đang mở trang không bị lỗi:
#   1) /assets mới (tên có hash, không đè lên file cũ)
#   2) các file tĩnh khác (favicon, robots, 404.html…)
#   3) index.html CUỐI CÙNG → lúc này mọi file nó trỏ tới đã có sẵn trên server
#   4) dọn asset cũ hơn KEEP_DAYS ngày mà bản mới không dùng
#      (tab đang mở bản cũ vẫn tải được chunk lazy trong thời gian đó)
# =============================================================================
set -euo pipefail

SSH_TARGET="${SSH_TARGET:?Đặt SSH_TARGET=user@ip-vps (hoặc SSH_TARGET=local)}"
SSH_PORT="${SSH_PORT:-22}"
REMOTE_DIR="${REMOTE_DIR:-/var/www/blindbag/dist}"
KEEP_DAYS="${KEEP_DAYS:-7}"

cd "$(dirname "$0")/.."

if [[ "${SKIP_BUILD:-0}" != "1" ]]; then
  echo "▶ Cài thư viện & build…"
  npm ci
  npm run lint
  npm run build
fi
[[ -f dist/index.html ]] || { echo "✗ Không thấy dist/index.html — build lỗi?"; exit 1; }

RSYNC_OPTS=(-rlptz --chmod=D755,F644)
if [[ "$SSH_TARGET" == "local" ]]; then
  DEST="$REMOTE_DIR"
  run() { bash -c "$1"; }
  mkdir -p "$REMOTE_DIR"
else
  DEST="$SSH_TARGET:$REMOTE_DIR"
  RSYNC_OPTS+=(-e "ssh -p $SSH_PORT")
  run() { ssh -p "$SSH_PORT" "$SSH_TARGET" "$1"; }
  run "mkdir -p '$REMOTE_DIR/assets'"
fi

echo "▶ 1/4 Đẩy assets (js/css/font + bản nén .br/.gz)…"
rsync "${RSYNC_OPTS[@]}" dist/assets/ "$DEST/assets/"

echo "▶ 2/4 Đẩy file tĩnh khác…"
rsync "${RSYNC_OPTS[@]}" --exclude=assets/ --exclude=index.html dist/ "$DEST/"

echo "▶ 3/4 Đẩy index.html (chuyển sang bản mới)…"
rsync "${RSYNC_OPTS[@]}" dist/index.html "$DEST/index.html"

echo "▶ 4/4 Dọn asset cũ (> ${KEEP_DAYS} ngày, không thuộc bản hiện tại)…"
( cd dist/assets && ls -1 ) > /tmp/blindbag-assets-manifest.txt
if [[ "$SSH_TARGET" == "local" ]]; then
  cp /tmp/blindbag-assets-manifest.txt "$REMOTE_DIR/.assets-manifest"
else
  rsync "${RSYNC_OPTS[@]}" /tmp/blindbag-assets-manifest.txt "$DEST/.assets-manifest"
fi
run "cd '$REMOTE_DIR/assets' && find . -maxdepth 1 -type f -mtime +$KEEP_DAYS -printf '%f\n' \
     | grep -vxF -f ../.assets-manifest | xargs -r rm -v --"

echo "✓ Xong. Kiểm tra nhanh:"
echo "  curl -I https://blindbag.vn/            # Cache-Control: no-cache"
echo "  curl -I https://blindbag.vn/assets/<file>.js   # max-age=31536000, immutable"
echo "  (Không cần reload Nginx khi chỉ đổi file tĩnh.)"
