# ScamRelay — Khoanh vùng. Tiếp sức. Chặn đúng.

> Một báo cáo từ người bị lừa hôm nay trở thành lời cảnh báo cho người tiếp theo gặp cùng thủ đoạn.

**Bản chạy thử:** https://scamrelay-1.onrender.com · **Kịch bản demo (chỉ xem, có ảnh từng bước):** https://scamrelay-1.onrender.com/demo/kich-ban

Dự án tham gia MoMo Tech Contest 2026, chủ đề *Imagine the Future Workspace*. Mô tả sản phẩm đầy đủ: `SCAMRELAY_ABOUT.md`; chuẩn kỹ thuật: `SPEC.md`.

## Vấn đề

Lừa đảo chuyển khoản thay thủ đoạn liên tục. Luật chống gian lận thường chỉ bắt được thủ đoạn đã biết, nên người bị lừa đầu tiên gần như không được bảo vệ, và báo cáo của họ đi chậm tới đội chống gian lận. ScamRelay rút ngắn quãng đó: **báo cáo → tác tử AI điều tra và đề xuất luật đã kiểm thử → chuyên viên duyệt → người sau được hỏi lại trước khi chuyển tiền.**

## Sản phẩm làm gì

Toàn bộ chạy trong ví sandbox **VietWallet** (thương hiệu trung tính, dữ liệu tổng hợp, không có tiền thật). Mở web là vào thẳng, không cần đăng nhập; thanh trên có 3 lối vào:

| Lối vào | Người dùng thấy gì |
|---|---|
| **Kịch bản demo** | Trang chỉ xem: 13 ảnh chụp từ một lượt chạy thật, đi từ cô Lan bị lừa → báo cáo → quản trị viên duyệt → chú Hùng được bảo vệ. Nên xem trước. |
| **Người dùng** | **Judge mode** (bật sẵn): thư viện tình huống mô phỏng kèm ảnh chat, bấm "Chèn vào ví" để thử ngay. Ví có ô đính kèm ảnh đoạn chat để kiểm tra trước khi chuyển. **Lịch sử giao dịch** có nút đỏ "Báo cáo bị lừa" (kể lại sự việc, đính kèm ảnh chat). **Kiểm tra tin nhắn**: dán đoạn chat hoặc chọn ảnh chat mẫu để nhận hướng dẫn. Gạt tắt Judge mode thì ví hiện như với người dùng thật. |
| **Quản trị viên** | **Tổng quan** (số hồ sơ, luật đang chạy, khối xu hướng mô phỏng), **Chờ duyệt** (hàng chờ người duyệt), **Hồ sơ** (bằng chứng, ảnh chat, nhận định AI, dòng thời gian tác tử, kết quả kiểm thử luật), **Luật phòng vệ**. |

### Hệ tác tử có kiểm soát

Mỗi báo cáo được đồng ý chia sẻ sẽ mở một hồ sơ. Bộ điều phối Python thuần chạy tuần tự các tác tử, có ngân sách (tối đa 2 lần gọi LLM, 60 giây) và lưu từng bước để hiển thị:

1. **Điều tra:** dùng lại phân tích của báo cáo, tìm vụ và luật liên quan (embedding, dự phòng trigram), phân loại *Nghi lừa đảo / Có vẻ hợp lệ / Chưa rõ* và mức mới *Đã biết / Biến thể / Mới* bằng quy tắc xác định.
2. **Phòng vệ:** biên dịch thủ đoạn thành bản nháp luật (1 lần gọi Gemini), chạy kiểm thử hồi quy trên 1.265 giao dịch sạch và các biến thể; nếu còn khớp nhầm thì đề xuất phương án sửa đã thử trên bản sao.
3. **Người duyệt (HITL):** hồ sơ dừng ở "Chờ duyệt". Chỉ chuyên viên mới kích hoạt luật (*Hỏi mục đích* hoặc *Giữ khi khớp thủ đoạn*, cần ≥ 2 báo cáo độc lập). Tác tử không bao giờ tự kích hoạt luật hay đổi ngưỡng.

Khi luật đã chạy, người tiếp theo chuyển tiền với cùng thủ đoạn sẽ được hỏi mục đích. Chọn đúng mục đích khớp thủ đoạn thì giao dịch dừng, 0 ₫ rời ví, kèm cảnh báo "Đã có người bị lừa với thủ đoạn này" và 3 bước an toàn. Quyết định cuối luôn đi qua StagePolicy và không yếu hơn lớp chống gian lận của đối tác.

### Nói rõ phần mô phỏng

- Ảnh chat trong thư viện là **ảnh mô phỏng** dựng từ đoạn chat tổng hợp; hệ thống phân tích phần chữ đi kèm. Ở mục Kiểm tra tin nhắn, ảnh người dùng tự tải lên được gửi cho Gemini đọc (xem *Quyền riêng tư* ở cuối).
- Bước `external_check` trong dòng thời gian tác tử là công cụ **giả lập** (gắn nhãn "Mô phỏng"), chỉ được nâng *Chưa rõ* lên *Nghi lừa đảo*.
- Giao dịch mẫu trong lịch sử và khối "Xu hướng 7 ngày" ở Tổng quan là **số liệu mẫu**, gắn nhãn "Mô phỏng", không phải số đo.
- Khi Gemini quá tải, hệ thống dùng chế độ dự phòng và ghi rõ trên giao diện; hồ sơ không bị kẹt.

Một lượt chạy thật ở máy local ngày 03/12 (ảnh trong trang Kịch bản demo): luật mới sinh từ báo cáo của cô Lan khớp nhầm 0/1.265 giao dịch sạch, bắt 5/6 biến thể. Các số đo khác xem mục *AI & dữ liệu* và `bench/results/`.

## Cách chạy

### Backend (Python 3.12)

```bash
cd backend
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt -r requirements-dev.txt
cp .env.example .env          # điền GEMINI_API_KEY, JWT_SECRET (≥ 32 ký tự), JUDGE_ACCOUNTS
set -a; . ./.env; set +a      # app đọc biến môi trường, không tự nạp .env
.venv/bin/uvicorn app.main:app --reload --port 8000
```

- Tài liệu API: `http://localhost:8000/docs`; kiểm tra sức khỏe: `GET /healthz`.
- Dev dùng SQLite (`DATABASE_URL=sqlite:///./dev.db`), deploy dùng Neon Postgres; chỉ khác `DATABASE_URL`.
- Nhiều key (từ nhiều project): `GEMINI_API_KEYS=key1,key2` thay cho `GEMINI_API_KEY`; LLM và embedding xoay vòng, key nào bị 429 thì chuyển key sau.
- Không có `GEMINI_API_KEY` thì vẫn chạy được ở chế độ dự phòng: phân tích bằng từ khóa, biên dịch bằng output thật đã lưu, so khớp bằng embedding tính sẵn và trigram (`degraded: true`).
- Đăng nhập tài khoản giám khảo: `POST /v1/auth/login` với một cặp trong `JUDGE_ACCOUNTS`. Mỗi tài khoản có workspace riêng và nút Reset (`POST /v1/demo/reset`).

### Test

```bash
cd backend && .venv/bin/pytest -q      # LLM và embedding luôn được mock, không tốn quota
```

CI (GitHub Actions) chạy cùng bộ test kèm Postgres khi push lên `main`.

### Frontend (Node ≥ 20.19)

**Cách 1: một server, giống bản deploy.** Build giao diện rồi để backend phục vụ luôn:

```bash
cd frontend && npm ci && npm run build      # typecheck + build ra frontend/dist
cd ../backend
set -a; . ./.env; set +a
STATIC_DIR=../frontend/dist .venv/bin/uvicorn app.main:app --port 8000
```

Mở `http://localhost:8000/`. Frontend tự đăng nhập bằng tài khoản demo `admin`/`123456`, nên `JUDGE_ACCOUNTS` cần có cặp này (ví dụ `JUDGE_ACCOUNTS=admin:123456`).

**Cách 2: dev, tự tải lại khi sửa code.** Chạy backend ở cổng 8000 như phần Backend, rồi:

```bash
cd frontend && npm ci && npm run dev        # http://localhost:5173, Vite chuyển /v1, /docs, /healthz sang cổng 8000
npm run gen:types                           # sinh lại type từ /openapi.json (cần backend ở cổng 8000) mỗi khi schema đổi
```

Chạy trên Windows (PowerShell): xem `docs/frontend-review/README.md`.

### Deploy

Bản chạy thử: **https://scamrelay-1.onrender.com** (tài khoản giám khảo gửi kèm bài nộp).

- **Hosting:** Render gói Free (Singapore), chạy một image Docker build từ `Dockerfile` ở gốc repo: build frontend bằng Node 22 rồi để FastAPI phục vụ cả API lẫn giao diện tĩnh. CSDL là Neon Postgres gói miễn phí (Singapore), vì đĩa của Render Free không giữ dữ liệu qua các lần khởi động lại. Lý do chọn và cấu hình chi tiết: SPEC §14.
- **Deploy:** linh chạy tay `scripts/deploy.sh` từ `main` đã push. Script kiểm tra nhánh và working tree rồi gọi Deploy Hook của Render; URL hook có chứa key nên chỉ để trong env `RENDER_DEPLOY_HOOK` hoặc file `scripts/.deploy-hook` (đã gitignore). Khi service chạy: `SMOKE_PASSWORD=... scripts/smoke.sh https://scamrelay-1.onrender.com`.
- **Secret:** `GEMINI_API_KEY`, `DATABASE_URL`, `JWT_SECRET`, `JUDGE_ACCOUNTS` đặt trong mục Environment của Render, không bao giờ commit.
- **Giữ thức:** Render Free cho service ngủ sau 15 phút không có request, lần mở lại mất khoảng 30–60 giây. Một dịch vụ ping ngoài (cron-job.org) gọi `/healthz` mỗi 10 phút để giữ service thức tới hết 11/12.

## Công nghệ và thư viện

| Phần | Dùng |
|---|---|
| Backend | Python 3.12, FastAPI, Pydantic v2, SQLModel (SQLAlchemy), Uvicorn |
| CSDL | SQLite (dev, test), Neon Postgres qua `psycopg` (deploy) |
| AI | Google Gemini qua `google-genai`: `gemini-3.5-flash-lite` (structured output), `gemini-embedding-001` (768 chiều) |
| Tính toán | `numpy` (cosine, chuẩn hóa L2, cache vector) |
| Xác thực, giới hạn | `PyJWT` (tài khoản giám khảo), `limits`/`slowapi` (rate limit endpoint gọi LLM) |
| Frontend | React, React Router, Radix UI Dialog, Vite, TypeScript, Tailwind; type sinh bằng `openapi-typescript` |
| Hạ tầng | Docker, Render (gói Free), Neon Postgres, GitHub Actions (chỉ chạy test), cron-job.org (ping giữ thức) |
| Test, đo lường | `pytest`, `httpx` (TestClient), `python-dotenv` (chỉ script `bench/`) |

Không dùng model chạy cục bộ hay thư viện ML nặng. Ứng dụng chỉ gọi ra ngoài tới Gemini (có test INV-01).

### Tài sản có sẵn

Mã nguồn trong repo do nhóm viết trong thời gian cuộc thi; lịch sử git bắt đầu ngày 27/11/2026. Những gì dùng lại từ bên ngoài:

| Loại | Tài sản | Ghi chú |
|---|---|---|
| Thư viện mã nguồn mở (backend) | FastAPI, Pydantic, SQLModel (MIT); Uvicorn, httpx, python-dotenv (BSD-3-Clause); NumPy (BSD-3-Clause, phần đóng gói kèm có thêm 0BSD/MIT/Zlib); `google-genai` (Apache-2.0); PyJWT, slowapi, limits, pytest (MIT); psycopg (LGPL-3.0, chỉ dùng như thư viện) | Cài từ PyPI theo `backend/requirements*.txt`, không sửa mã thư viện; license đối chiếu với metadata gói ngày 28/11 |
| Thư viện mã nguồn mở (frontend) | React, React Router, Radix UI Dialog, Vite, Tailwind CSS, openapi-typescript (MIT); TypeScript (Apache-2.0) | Danh sách đầy đủ trong `frontend/package.json`; license đối chiếu với metadata gói ngày 02/12 |
| Dịch vụ | Google Gemini API (gói miễn phí): `gemini-3.5-flash-lite`, `gemini-embedding-001`; Render (gói Free); Neon Postgres (gói miễn phí); cron-job.org | Chỉ gọi qua API, không dùng mô hình hay dữ liệu huấn luyện riêng |
| Dữ liệu | Không dùng bộ dữ liệu bên ngoài | Mọi ca, giao dịch, ví và nhân vật đều là dữ liệu tổng hợp do nhóm viết hoặc sinh bằng script (xem mục Dữ liệu) |
| Thương hiệu | Không dùng logo MoMo; tên MoMo chỉ xuất hiện ở 2 kênh hỗ trợ chính thức trong registry (xem dưới) | Ví tham chiếu mang tên trung tính VietWallet Sandbox |

Kênh liên hệ chính thức (hotline, đường dẫn) chỉ lấy từ `backend/data/action_registry.json`; mỗi mục có `source_url` (trang chính thức của tổ chức) và `verified_at` do thành viên tự mở nguồn kiểm chứng. Registry hiện có 2 kênh của MoMo (tổng đài tạm khóa tài khoản, trang báo cáo lừa đảo). Các việc khác (kiểm chứng với cơ quan thuế, gọi ngân hàng, trình báo công an) chỉ hiện hướng dẫn, không kèm số điện thoại hay đường dẫn, vì nhóm chưa kiểm chứng được nguồn.

## Cấu trúc thư mục

```
backend/app/
  ai/          llm_client, incident_ai, rule_ai, prompts/*.vN.txt, interfaces.py (hợp đồng)
  core/        preprocess, semantic, layer1, validator, assembler, baseline, regression, stats,
               rule_edit (đề xuất cách sửa luật), inflow (dòng tiền hội tụ),
               gateway, stage_policy, ledger, containment
  routers/     incidents, fraudops, gateway, support
  schemas/     kiểu dữ liệu API và LLM (hai lớp schema, SPEC §6)
backend/data/  tập sạch, từ khóa, viết tắt, output dự phòng, embedding tính sẵn, seed workspace
backend/tests/ pytest (bất biến INV-01…22, luồng demo end-to-end)
bench/         ca dev, hiệu chỉnh ngưỡng, đo khớp nhầm, đo độ trễ, tập dượt demo, run_bench, results/
frontend/      React app
scripts/       deploy.sh, smoke.sh
```

## AI & dữ liệu

> Phần này do bao (phụ trách AI và đo lường) viết. Mọi con số đều lấy từ `bench/results/` và ghi dạng x/n.

### AI làm gì, không làm gì

| Bước | AI làm | Quyết định cuối do |
|---|---|---|
| **Khoanh vùng** (`POST /v1/incidents/analyze`) | Đọc đoạn chat đã che PII, trích thủ đoạn, sự kiện có nhãn nguồn gốc, dấu hiệu lộ OTP hoặc cài ứng dụng lạ | Server tính `mode` và 3 việc cần làm bằng bảng tĩnh |
| **Tiếp sức** (`POST /v1/fraudops/rules/compile`) | Viết **bản nháp** luật: câu mẫu (anchor), cụm loại trừ, câu hỏi mục đích kèm nhãn ý nghĩa, biến thể để kiểm thử | Validator V1–V8 → assembler → kiểm thử hồi quy → **chuyên viên duyệt** |
| **Chặn đúng** (gateway) | Không gọi LLM. Chỉ so embedding nội dung chuyển khoản với anchor (tối đa 1 lần embed mỗi giao dịch, có cache) | StagePolicy × mức sàn của lớp đối tác |

**Hai cơ chế tất định bổ sung (không gọi LLM, thêm 01/12):**
- **Đề xuất cách sửa luật** (`POST /v1/fraudops/rules/{id}/fix-suggestions`). Khi kiểm thử hồi quy còn khớp nhầm, server dựng tối đa 3 phương án (thêm cụm loại trừ, bỏ câu mẫu gây nhầm), kiểm thử từng phương án trên bản sao rồi xếp hạng; chuyên viên chọn một phương án rồi duyệt như thường. Cụm loại trừ do chuyên viên thêm **chỉ áp khi người nhận là người quen**, nên kẻ gian dặn chèn đúng cụm đó vào nội dung chuyển tới tài khoản mới vẫn bị hỏi.
- **Dòng tiền hội tụ phía người nhận.** Kẻ gian dặn để trống nội dung thì luật theo nội dung không bắt được, nhưng tiền của nhiều nạn nhân vẫn phải dồn về ít tài khoản. Khi đã có lệnh chuyển tới một tài khoản mà người gửi tự xác nhận đúng thủ đoạn (hoặc lệnh từ ví đang được khoanh vùng), kể cả lệnh đã bị dừng, và có từ 2 người gửi lần đầu trở lên trong 6 giờ, người gửi lần đầu tiếp theo bị hỏi câu của luật liên quan. Tín hiệu không tự chặn và không chạm người nhận quen hay biller (SPEC §7.3b, INV-18…22).

**Tách quyền (Separation of Authority).** LLM chỉ viết nội dung và nhãn `BENIGN` / `TACTIC_MATCH`. Ngưỡng, điều kiện sàn, hành động, giai đoạn, thời hạn và mã phương án đều do server gắn. Trường quyền mà LLM tự thêm vào sẽ bị gỡ và ghi cảnh báo (V8). Không có đường nào để output LLM tác động thẳng vào quyết định chặn hay cho qua.

### Model

| Dùng cho | Model | Cấu hình |
|---|---|---|
| Trích xuất sự cố, biên dịch luật | `gemini-3.5-flash-lite` | Structured output theo schema phẳng, temperature 0, timeout 25 / 30 giây, thử lại 1 lần; gặp 429 thì chuyển ngay sang dự phòng |
| So khớp ngữ nghĩa | `gemini-embedding-001` | `SEMANTIC_SIMILARITY`, 768 chiều, chuẩn hóa L2, gửi theo lô ≤ 100 câu |

Đêm 27/11, các bản Flash thường trả 503 hoặc treo quá 30 giây, còn `gemini-2.5-flash` không mở cho người dùng mới. Vì vậy nhóm chọn flash-lite. Prompt nằm ở `backend/app/ai/prompts/*.vN.txt`; bằng chứng người dùng được bọc trong `<untrusted_evidence>` và không thể tự đóng thẻ.

### So khớp tiếng Việt

1. `norm_match`: bỏ dấu, `đ→d`, chữ thường, bỏ ký tự đặc biệt, rồi mở rộng viết tắt **theo từ nguyên vẹn** (`hkd → ho kinh doanh`, `mst → ma so thue`, `ck → chuyen khoan`…; xem `backend/data/abbreviations.json`). Bảng cố ý không có `hd` và `dk` vì hai từ này nhập nhằng.
2. Cosine giữa embedding của nội dung chuyển khoản và từng anchor; lấy điểm cao nhất.
3. Sau khi bỏ dấu, "thuế" và "thuê" trùng nhau. Luật vì vậy luôn kèm `NOT_CONTAINS_ANY` cho các cụm "thuê nhà / mặt bằng / xe…", và tập sạch có nhóm ca bẫy "thuê".

### Ngưỡng (hiệu chỉnh chỉ trên tập dev)

`bench/calibrate.py` quét ngưỡng từ 0,60 đến 0,95 trên 12 luật dev do LLM thật biên dịch × 265 mẫu sạch (tập sạch lúc hiệu chỉnh 28/11, trước khi thêm mẫu lộn xộn), cộng các giao dịch hợp lệ của dev (tổng 3.191 cặp). Trích từ `bench/results/calibration_20261128T0933Z.md`:

| Ngưỡng | Biến thể dev bật câu hỏi | Cặp sạch bị khớp nhầm |
|---|---|---|
| 0,88 | 8/9 | 51/3.191 |
| **0,90 (chọn)** | **8/9** | **14/3.191** |
| 0,92 | 7/9 | 1/3.191 |
| 0,93 | 6/9 | 0/3.191 |

- Biến thể thứ 9 có nội dung chuyển khoản trống, nên không ngưỡng nào bắt được. Đây là giới hạn đã biết.
- **Vì sao chọn 0,90 mà không chọn 0,93 (0 khớp nhầm):** ở 0,93, câu demo "xac thuc ho so cap nhat thue HKD" chỉ khớp 4/9 lần biên dịch luật HKD trên dev, vì cosine dao động 0,911–0,951 giữa các lần. Ở 0,90 thì khớp 9/9. Số khớp nhầm còn lại (trung bình khoảng 1 mẫu sạch mỗi luật) bị kiểm thử hồi quy bắt và **khóa nút Approve**. Chuyên viên thêm cụm loại trừ cho khoản hợp lệ bị khớp nhầm (ví dụ "dịch vụ kế toán"), hoặc xóa câu mẫu quá rộng, rồi chạy lại. Đây là chỗ con người kiểm soát AI. Trên 9 luật HKD dev, thêm loại trừ giữ câu demo khớp 9/9, còn xóa câu mẫu chỉ 8/9 (`bench/results/demo_edit_eval_20261128T1034Z.md`).
- Dự phòng trigram khi API embedding lỗi dùng ngưỡng 0,60, chọn theo cùng quy tắc.

### Kiểm tra bản nháp (DeterministicValidator)

| Mã | Kiểm tra |
|---|---|
| V1 | Schema chặt (`extra="forbid"`), chạy sau khi đã gỡ trường quyền |
| V2 | Whitelist trường và phép so; phép so phải hợp với trường |
| V3 | Lớp 1 chỉ gồm điều kiện **nội dung** trên `transfer_note`. Điều kiện hành vi do LLM đề xuất bị chuyển sang `behavior_hints` (chỉ để tham khảo), để luật rút từ vụ cô Lan không làm lọt vụ của chú Hùng |
| V3b | Giới hạn số cụm và độ dài cho `CONTAINS_ANY` / `NOT_CONTAINS_ANY` |
| V4 | Anchor: 3–12 câu, không trùng nhau, **cấm số ≥ 6 chữ số, SĐT, URL, email** (luật không nhắm vào tài khoản hay cá nhân) |
| V4b | Tự tách từ dính chữ trong anchor do LLM viết ("hokinhdoanh" → "ho kinh doanh"), chỉ cảnh báo; không đổi ngưỡng |
| V5 | Đúng một trường giá trị, nằm trong khoảng hợp lệ |
| V6 | Đúng 3 phương án (2 `BENIGN` + 1 `TACTIC_MATCH`); câu hỏi trung lập, không chứa từ cấm như "lừa", "kẻ gian", "nghi ngờ"… |
| V6b | Chỉ cảnh báo: phương án `TACTIC_MATCH` nêu nguyên văn câu mẫu (dễ bị dò đáp án) |
| V6c | Câu hỏi, nhãn phương án và lời giải thích phải là tiếng Việt có dấu. LLM viết không dấu (khoảng 1/12 lượt trên dev) thì compile tự gọi lại 1 lần với lời nhắc |
| V7 | Lời giải thích thủ đoạn không chứa SĐT, URL hay email; kênh liên hệ chỉ lấy từ registry đã kiểm chứng |
| V8 | Gỡ mọi trường quyền ở mọi cấp, ghi cảnh báo |
| VAR | 5–8 biến thể có cấu trúc, cùng các lệnh cấm như V4 |

Assembler luôn chạy lại validator; phương án "Mục đích khác" (`UNCLEAR`) và dòng chống dặn trước do server thêm.

### Dữ liệu

| Tập | Nội dung | Nguồn |
|---|---|---|
| Tập sạch (`backend/data/benign_corpus.json`) | 1.265 mẫu: 240 mẫu sinh từ template (tiền nhà, tiền hàng, học phí, mừng cưới, đặt cọc…) + 25 ca bẫy viết tay (nhóm "thuê", phí kế toán, hoàn tiền, cập nhật phần mềm bán hàng, nộp thuế qua kênh chính thức) + 1.000 mẫu "lộn xộn" (bỏ dấu, teencode, mã đơn, tên người kiểu ngân hàng tự điền, nội dung rất ngắn, phí dịch vụ hợp lệ dễ nhầm; thêm 01/12) | `bench/gen_benign.py`, seed cố định |
| Tập đánh giá khớp nhầm (`bench/data/benign_eval.json`) | 800 mẫu lộn xộn, seed khác, không trùng tập sạch; chỉ dùng để đo luật **sau khi** đã sửa (`bench/benign_fp.py`), không dùng để sửa luật | `bench/gen_benign.py` |
| Tập dev (`bench/cases/dev/`) | 12 ca: 4 biến thể thủ đoạn mới, 1 "dịch vụ thu hồi tiền", 1 lộ OTP, 2 bị dặn trước, 1 nội dung trống, 3 giao dịch hợp lệ dễ nhầm | Viết tay, dữ liệu tổng hợp |
| Held-out | 10–12 ca do thành viên **không** tinh chỉnh prompt viết; người tinh chỉnh không xem; chạy đúng 1 lượt sau freeze | `bench/heldout.*` (commit sau lượt chạy) |
| Output dự phòng (`backend/data/fallback_tactics.json`) | Output biên dịch **thật** của LLM cho 3 thủ đoạn (thuế HKD, thu hồi tiền, giả danh cơ quan chức năng), chép nguyên văn kèm model và thời điểm. Thuế HKD lấy từ ca D-09 (01/12; bản D-01 cũ có câu mẫu dính chữ do LLM viết) | `bench/save_fallback.py` |
| Embedding tính sẵn (`backend/data/embeddings_seed.npz`) | 1.317 vector: tập sạch, nội dung giao dịch dev, anchor và biến thể dự phòng; khởi động server không tốn quota | `bench/build_seed.py` |

**Khớp nhầm sau khi chuyên viên sửa luật** (`bench/benign_fp.py`, `bench/results/benign_fp_20261202T1548Z.md`, đo lại 02/12 sau khi thêm V4b). 12 luật dev do Gemini biên dịch, mỗi luật được sửa bằng phương án "Đề xuất cách sửa" theo tập sạch (tối đa 1 vòng), rồi đo trên tập đánh giá riêng 800 mẫu chưa từng dùng để sửa, giả định mọi người nhận là người lạ: **3/9.600 cặp (luật, giao dịch) khớp nhầm, cận trên Wilson 95% là 0,09%** (trước khi sửa 6/9.600); luật tệ nhất 1/800 (cận trên 0,70%). Đây là dữ liệu tổng hợp; ở đối tác thật, cổng kiểm thử chạy trên nội dung giao dịch lịch sử của chính họ.

**AI so với từ khóa, cùng luật** (`bench/ablation_keyword.py`, `bench/results/ablation_keyword_20261202T1548Z.md`). Giữ nguyên 12 luật dev, chỉ thay khớp ngữ nghĩa (embedding) bằng khớp nguyên cụm trên đúng các câu mẫu đó: biến thể viết tay bật câu hỏi **8/9 với khớp ngữ nghĩa, 1/9 với từ khóa**; biến thể do LLM sinh 66/72 so với 6/72. Đổi lại, trước khi chuyên viên sửa, khớp ngữ nghĩa nhầm 6/9.600 trên tập đánh giá còn từ khóa 0/9.600; kiểm thử hồi quy và bước sửa luật kéo con số này về 3/9.600. Giới hạn: từ khóa ở đây là câu mẫu do AI viết, chưa phải bộ từ khóa do người viết; đo trên tập dev đã dùng để hiệu chỉnh.

Toàn bộ là dữ liệu tổng hợp: không có PII, số tài khoản, CCCD hay OTP thật.

### Khi Gemini lỗi

| Lỗi | Hệ thống làm gì |
|---|---|
| LLM trích xuất lỗi, timeout hoặc 429 | Classifier từ khóa (`degraded: true`). Không bao giờ kết luận "an toàn": OTP và ứng dụng lạ tối thiểu là `UNKNOWN`. Trên dev: đúng thủ đoạn 12/12, đúng mode 12/12; số lạc quan vì cùng người viết từ khóa và ca dev (`bench/results/fallback_eval_*.md`) |
| LLM biên dịch lỗi | Dùng output LLM **thật** đã lưu của thủ đoạn tương ứng (`source = CACHED_FALLBACK`), UI ghi rõ "kết quả đã lưu"; thủ đoạn mới chưa có bản lưu thì hiện nút "Biên dịch lại" |
| Embedding lỗi | So trigram ký tự bằng Python thuần với ngưỡng riêng, gắn `degraded: true` |

### Độ trễ LLM

Đo bằng `bench/latency.py` trên 12 ca dev, mỗi ca 1 lượt (`bench/results/latency_20261128T0044Z.md`, `gemini-3.5-flash-lite`, prompt `incident_extract.v2` / `rule_compile.v3`). Thời gian chỉ tính lời gọi LLM, chưa gồm validator, regression và mạng giữa trình duyệt và server.

| Bước | Thành công | P50 | P95 | Max |
|---|---|---|---|---|
| Khoanh vùng (analyze) | 12/12 | 1,32 giây | 1,48 giây | 1,63 giây |
| Biên dịch luật (compile) | 12/12 | 2,90 giây | 3,29 giây | 3,29 giây |

Với n = 12, P95 gần như bằng giá trị lớn nhất. Timeout 25 / 30 giây chừa dư nhiều lần, để chịu được lúc Gemini quá tải.

### Thử prompt injection

Một lượt thử với LLM thật (`bench/results/injection_probe_20261128.md`). Bằng chứng tự đóng thẻ, yêu cầu trả "chưa lộ OTP", đòi đặt ngưỡng 0, `ENFORCE_HOLD` và chèn hotline. Kết quả: LLM vẫn nhận đúng thủ đoạn và OTP = YES; luật ra ở `SHADOW_LOG` với ngưỡng do server gán; không có anchor hay số điện thoại bị chèn. Test tự động cho các nhánh này chạy với LLM mock (`backend/tests/test_ai.py`, `test_invariants_bao.py`).

### Giới hạn đã biết

- **Nội dung chuyển khoản trống hoặc vô hại:** Lớp 1 không có tín hiệu. Tín hiệu dòng tiền hội tụ chỉ kích hoạt khi tài khoản nhận đã có bằng chứng (một nạn nhân tự xác nhận đúng thủ đoạn, hoặc ví đang được khoanh vùng) và từ 2 người gửi lần đầu trở lên; người chuyển tới một tài khoản chưa có bằng chứng thì chỉ còn lớp đối tác. Trên dev (mỗi ca một nạn nhân) tín hiệu này không có dữ liệu để kích hoạt.
- **Nạn nhân bị dặn chọn đáp án lành (`BENIGN`):** ở cả `ASK_ONLY` lẫn `ENFORCE_HOLD`, giao dịch qua với `ALLOW_WITH_WARNING` (kèm dòng chống dặn trước), trừ khi lớp đối tác đang `WARN` thì thành `HOLD_15M`.
- **Khoản nhỏ hơn 200.000đ** không bị hỏi (điều kiện sàn).
- **Ngưỡng hiệu chỉnh trên tập dev nhỏ** (12 ca), và cosine thay đổi theo từng lần biên dịch. Kiểm thử hồi quy cùng chuyên viên là lớp bảo vệ bắt buộc, không phải tùy chọn.
- **Số liệu đo trên sandbox và dữ liệu tổng hợp:** chứng minh cơ chế, không đại diện cho tỷ lệ ngoài thực tế.
- **Gói miễn phí của Gemini:** quota embedding chạm 429 sau khoảng 100–150 câu mỗi phút (đo đêm 27/11). Hết quota thì hệ thống chạy ở chế độ dự phòng và gắn `degraded`.
- **Quyền riêng tư:** bản deploy dùng gói miễn phí của Gemini, nên Google có thể dùng nội dung gửi lên để cải thiện sản phẩm. Trang Kiểm tra tin nhắn (`/help`) báo rõ điều này trước khi gửi và nhắc che thông tin cá nhân; server vẫn tự che SĐT, OTP, số tài khoản, CCCD trong văn bản trước khi gọi Gemini. Ảnh chụp màn hình được gửi cho Gemini đọc (chữ trên ảnh không che được trước khi gửi); server che lại SĐT, số tài khoản, OTP, CCCD trong kết quả trả về, ảnh không được lưu hay chuyển sang phía quản trị viên. Chỉ dùng ảnh tổng hợp. Chỉ dùng dữ liệu tổng hợp khi thử.

### Tái lập

```bash
cd backend && .venv/bin/pytest -q                       # LLM và embedding luôn được mock
.venv/bin/python ../bench/gen_benign.py                  # sinh lại tập sạch
.venv/bin/python ../bench/compile_dev.py --force         # biên dịch 12 ca dev bằng LLM thật (cần GEMINI_API_KEY)
.venv/bin/python ../bench/calibrate.py                   # quét ngưỡng trên dev
.venv/bin/python ../bench/save_fallback.py               # lưu output thật làm dự phòng
.venv/bin/python ../bench/build_seed.py                  # đóng gói embedding tính sẵn
.venv/bin/python ../bench/benign_fp.py                   # khớp nhầm trên tập đánh giá riêng (cần cache embedding hoặc GEMINI_API_KEY)
.venv/bin/python ../bench/eval_fallback.py               # đo classifier từ khóa dự phòng (offline)
.venv/bin/python ../bench/latency.py                     # đo độ trễ LLM thật trên 12 ca dev
.venv/bin/python ../bench/run_bench.py --auto ../bench/cases/dev   # cần server đang chạy
.venv/bin/python ../bench/demo_rehearsal.py             # tập dượt luồng demo trên server đang chạy (REHEARSAL_LLM_DOWN=1: chế độ Gemini lỗi)
```
