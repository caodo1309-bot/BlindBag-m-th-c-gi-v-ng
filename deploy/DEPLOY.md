# Hướng dẫn triển khai BlindBag

> ⚠️ **Trước khi deploy, thay mọi giá trị mẫu bằng thông tin thật của bạn:**
>
> | Giá trị mẫu | Nằm ở | Thay bằng |
> |---|---|---|
> | `blindbag.vn`, `www.blindbag.vn` | `deploy/nginx-blindbag.conf`, lệnh certbot bên dưới | tên miền thật (vd. `demo.tenmien.vn`) |
> | `/etc/letsencrypt/live/blindbag.vn/…` | khối HTTPS mẫu cuối file nginx | thư mục chứng chỉ Certbot tạo cho tên miền của bạn |
> | `https://thucungani.site/` | `index.html` (canonical, Open Graph, JSON-LD), `scripts/prerender.mjs` (`SITE_URL`), `public/robots.txt`, `public/sitemap.xml` | URL thật, có `/` ở cuối |
> | `203.0.113.10`, `deploy@…` | ví dụ lệnh SSH | IP / user VPS của bạn |

Bản build (`npm run build`) gồm 4 bước: sinh mã QR tải app → `vite build` → prerender HTML landing (SEO, hiển thị nhanh) → nén sẵn `.br`/`.gz` cho `/assets`. Kết quả là thư mục **`dist/`** tĩnh hoàn toàn; không cần Node.js trên server.

---

> 🗺️ **Bản đồ Google Maps (tùy chọn):** thêm biến môi trường `VITE_GOOGLE_MAPS_API_KEY` trên Vercel / Netlify / máy build. Xem cách lấy key, giới hạn referrer và quota 300 lượt/ngày trong [`GOOGLE-MAPS.md`](GOOGLE-MAPS.md). Không có key thì app vẫn chạy đầy đủ, chỉ chế độ Bản đồ hiện hướng dẫn cấu hình.

## 1. Deploy nhanh qua Git (Vercel / Netlify)

Yêu cầu: mã nguồn nằm trên GitHub / GitLab / Bitbucket và **có commit `package-lock.json`** (dùng cho `npm ci`).

### Vercel
1. Vào <https://vercel.com/new>, chọn **Import Git Repository** và chọn repo.
2. Vercel đọc `vercel.json`, nên **không cần chỉnh gì**:
   - Framework Vite
   - Build `npm run build`
   - Output `dist`
3. Bấm **Deploy**. Sau 1–2 phút bạn có URL `*.vercel.app`.
4. Gắn tên miền: **Project → Settings → Domains → Add** `blindbag.vn`, rồi trỏ DNS theo hướng dẫn hiển thị:
   - tên miền gốc: bản ghi `A`
   - `www`: `CNAME cname.vercel-dns.com`

   Vercel tự cấp SSL.
5. Mỗi lần `git push` lên nhánh chính sẽ deploy production; mỗi Pull Request có URL Preview riêng.

### Netlify
1. Vào <https://app.netlify.com/start> và chọn repo.
2. Netlify đọc `netlify.toml`:
   - lệnh build `npm run build`
   - thư mục publish `dist`
   - Node 20
3. **Deploy site**.
4. **Domain management → Add a domain**, trỏ DNS theo hướng dẫn, rồi bấm **HTTPS → Verify DNS / Provision certificate** (Let's Encrypt miễn phí).

> Cả hai nền tảng đã được cấu hình sẵn:
> - SPA fallback: mọi đường dẫn đều trả `index.html`, riêng `/assets/*` thiếu file thì trả 404 thật.
> - Cache 1 năm `immutable` cho `/assets/*`, `no-cache` cho HTML.
> - Header bảo mật: X-Content-Type-Options, X-Frame-Options, Referrer-Policy, CSP…

---

## 1b. Hostinger (gói Starter / Premium: hosting web không chạy Node.js)

Hosting web chỉ phục vụ file tĩnh, nên **không được** cho Hostinger tự deploy nhánh `main`. Nhánh này chứa mã nguồn chưa build; nếu deploy nó, trang sẽ trắng hoặc báo lỗi, và thư mục `.git` bị lộ ra web. Thay vào đó:

1. Mỗi lần push lên `main`, workflow `.github/workflows/deploy-hostinger.yml` sẽ:
   - chạy `npm ci`, lint và build;
   - thay tên miền mẫu bằng `SITE_URL` (mặc định `https://thucungani.site/`);
   - đẩy thư mục `dist/` sang nhánh **`hostinger`**.
2. Trong hPanel, vào **Websites → Manage → Advanced → Git** và bật auto-deploy với:
   - repo này
   - **branch `hostinger`**
   - thư mục: để trống (gốc `public_html`)
3. Thêm cấu hình (nếu cần) trong **GitHub → Settings → Secrets and variables → Actions**:
   - Secret `VITE_GOOGLE_MAPS_API_KEY`
   - Variable `VITE_GOOGLE_MAPS_MAP_ID`
   - Variable `SITE_URL`
4. Theo dõi tiến trình ở tab **Actions** trên GitHub. Sau khi workflow xong khoảng 1 phút, Hostinger tự lấy bản mới.

File `public/.htaccess` (được chép vào bản build) lo các phần sau trên LiteSpeed/Apache:
- SPA fallback
- chặn file ẩn (`.git`, `.env`)
- cache 1 năm cho `/assets`
- header bảo mật và CSP

Bật HTTPS và Force HTTPS trong hPanel (mục SSL).

---

## 2. VPS Ubuntu + Nginx

### 2.1 Chuẩn bị VPS (làm 1 lần)
```bash
sudo apt update && sudo apt install -y nginx rsync
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
sudo mkdir -p /var/www/blindbag/dist /var/www/certbot
sudo chown -R $USER:www-data /var/www/blindbag      # user deploy được ghi, Nginx được đọc
```

### 2.2 Cài file cấu hình Nginx
```bash
# Từ máy bạn: chép file mẫu lên VPS (nhớ sửa server_name trước!)
scp deploy/nginx-blindbag.conf deploy@203.0.113.10:/tmp/

# Trên VPS:
sudo mv /tmp/nginx-blindbag.conf /etc/nginx/sites-available/blindbag.conf
sudo ln -s /etc/nginx/sites-available/blindbag.conf /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default      # bỏ trang mặc định "Welcome to nginx"
sudo nginx -t                                    # PHẢI thấy "syntax is ok" + "test is successful"
sudo systemctl reload nginx
```
> Nếu `nginx -t` báo lỗi thì **đừng reload**: Nginx vẫn chạy cấu hình cũ. Sửa theo dòng lỗi được báo rồi chạy lại `nginx -t`.

### 2.3 Build và đẩy `dist/`
Cách 1, dùng script có sẵn (khuyên dùng). Script tự chạy `npm ci`, lint, build, rồi rsync theo thứ tự an toàn: assets trước, `index.html` sau cùng, sau đó dọn asset cũ:
```bash
SSH_TARGET=deploy@203.0.113.10 ./deploy/deploy-vps.sh
```

Cách 2, làm tay:
```bash
npm ci && npm run build
rsync -rlptz --chmod=D755,F644 --exclude=index.html dist/ deploy@203.0.113.10:/var/www/blindbag/dist/
rsync -rlptz --chmod=D755,F644 dist/index.html deploy@203.0.113.10:/var/www/blindbag/dist/
```
Chỉ đổi file tĩnh thì **không cần reload Nginx**.

### 2.4 SSL miễn phí với Certbot (Let's Encrypt)
Điều kiện: DNS `A` của `blindbag.vn` và `www.blindbag.vn` đã trỏ về IP VPS, và cổng 80/443 đã mở.
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d blindbag.vn -d www.blindbag.vn --redirect -m ban@email-that.vn --agree-tos
sudo nginx -t && sudo systemctl reload nginx
sudo certbot renew --dry-run          # kiểm tra tự gia hạn (systemd timer chạy 2 lần/ngày)
```
- Certbot tự thêm `listen 443 ssl`, đường dẫn chứng chỉ và chuyển hướng 80 → 443 vào file cấu hình.
- Sau khi HTTPS chạy ổn định vài ngày, bỏ dấu `#` ở dòng `Strict-Transport-Security` (HSTS), rồi chạy `nginx -t` và reload.
- Muốn tự viết khối HTTPS (không để Certbot sửa file), xem **khối mẫu cuối `nginx-blindbag.conf`** và dùng `certbot certonly --webroot -w /var/www/certbot -d …`.

### 2.5 (Tùy chọn) Brotli
```bash
sudo apt install -y libnginx-mod-http-brotli-filter libnginx-mod-http-brotli-static
```
Sau đó bỏ dấu `#` ở khối `brotli` trong file cấu hình, rồi chạy `nginx -t` và reload. Bản build đã có sẵn file `.br`, nên `brotli_static on` phục vụ ngay mà không tốn CPU.

---

## 3. Kiểm tra sau deploy

### Header & định tuyến (curl)
```bash
curl -I https://blindbag.vn/                       # 200 · cache-control: no-cache · content-security-policy
curl -I https://blindbag.vn/duong-dan/bat-ky        # 200 (SPA fallback về index.html)
curl -I https://blindbag.vn/assets/<tên-file>.js    # cache-control: public, max-age=31536000, immutable
curl -sI -H 'Accept-Encoding: br,gzip' https://blindbag.vn/assets/<tên-file>.js | grep -i content-encoding
curl -I http://blindbag.vn/                        # 301 → https://
```

### DevTools → Network
1. Mở trang, nhấn F12 → **Network**, tick **Disable cache**, rồi tải lại.
2. Thêm cột **Protocol** (nên là `h2` hoặc `h3`) và **Content-Encoding** (`br` hoặc `gzip`).
3. Ở trang landing, **không** được thấy `ConsumerApp-*.js` / `MerchantApp-*.js` trong lúc tải ban đầu. Chúng chỉ tải khi rê chuột vào nút "Mở ứng dụng", khi trình duyệt rảnh, hoặc khi bấm mở ứng dụng.
4. Bỏ tick Disable cache rồi tải lại: file `/assets/*` phải hiện **(memory cache)** / **(disk cache)**; `index.html` trả `304`.
5. Tab **Console**: không có lỗi CSP màu đỏ.

### Lighthouse
- Chrome DevTools → **Lighthouse** → Mobile → Analyze; hoặc dùng <https://pagespeed.web.dev>.
- Hoặc chạy dòng lệnh:
  ```bash
  npx lighthouse https://blindbag.vn/ --view
  ```
- Chạy 2–3 lần và lấy kết quả trung bình.
- Ngưỡng nên đạt: Performance ≥ 90, **CLS < 0.1**, LCP < 2.5 s, TBT < 200 ms.

---

## 4. Ghi chú vận hành
- **Cập nhật bản mới:** người đang mở tab cũ vẫn chạy bình thường, vì asset cũ được giữ thêm 7 ngày (`KEEP_DAYS`). Nếu chunk cũ đã bị xóa, ứng dụng tự tải lại trang **một lần** (sự kiện `vite:preloadError`).
- **Deploy vào thư mục con hoặc mở file trực tiếp:** dùng `npm run build:portable` (đường dẫn tương đối `./`). Bản mặc định dùng `/`, phù hợp với SPA fallback.
- **CSP** cho phép `'unsafe-inline'` cho script và style, vì `index.html` có 2 script nhỏ chạy trước (cấu hình `BLINDBAG_CONFIG` và chọn giao diện landing/app). CSP đã cho phép sẵn các tên miền Google Maps (xem `deploy/GOOGLE-MAPS.md`). Nếu thêm Google Analytics hoặc API ngoài khác, cần bổ sung domain vào `script-src` / `connect-src` ở **cả** `vercel.json`, `netlify.toml` và file Nginx.
