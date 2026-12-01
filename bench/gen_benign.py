"""Sinh tập sạch cho kiểm thử hồi quy (SPEC §7.2e): ≥ 200 mẫu template + ≥ 20 ca bẫy viết tay + mẫu "lộn xộn".

    backend/.venv/bin/python bench/gen_benign.py          # ghi backend/data/benign_corpus.json + bench/data/benign_eval.json

Mẫu "lộn xộn" (B1, 01/12): bỏ dấu, teencode, mã đơn, tên người kiểu ngân hàng tự điền, viết hoa, nội dung rất ngắn,
và nhóm phí dịch vụ hợp lệ dễ nhầm với thủ đoạn. Hai đầu ra:
- `benign_corpus.json`: tập sạch của SẢN PHẨM (kiểm thử hồi quy, chuyên viên sửa luật theo tập này).
- `bench/data/benign_eval.json`: tập ĐÁNH GIÁ riêng (seed khác, không trùng tập sản phẩm sau norm_match). Chỉ dùng
  để đo khớp nhầm của luật SAU KHI đã sửa (bench/benign_fp.py); không bao giờ dùng để sửa luật.

Tất định (seed cố định). Không gọi API. Chỉ dữ liệu tổng hợp: tên riêng chỉ là tên gọi phổ biến,
không có số tài khoản/SĐT. Mỗi mẫu có `transfer_note`, `amount_vnd`, `is_verified_biller`.
"""

from __future__ import annotations

import json
import random
import sys

import _common

from app.core.preprocess import norm, norm_match

SEED = 20261127
N_TEMPLATE = 240
N_MESSY = 1000
EVAL_SEED = 20261201
N_EVAL = 800                 # gói miễn phí: embedding ~1.000 câu/ngày/project
OUT = _common.BACKEND / "data" / "benign_corpus.json"
EVAL_OUT = _common.BENCH / "data" / "benign_eval.json"

NAMES = ["Lan", "Hùng", "Tuấn", "Hoa", "Minh", "Hải", "Mai", "Nam", "Trang", "Dũng", "Linh", "Quỳnh", "Bảo", "Phương"]
ITEMS = ["gạo", "nước mắm", "mì gói", "sữa", "bánh kẹo", "nước ngọt", "dầu ăn", "trứng", "rau củ", "bia", "thuốc lá",
         "bột giặt", "phụ tùng xe", "vải", "điện thoại", "tai nghe", "áo khoác", "giày"]
COURSES = ["tiếng Anh", "toán", "đàn", "bơi", "vẽ", "lái xe", "tin học"]
MEALS = ["trưa", "tối", "lẩu", "nướng", "liên hoan", "sinh nhật"]
THINGS = ["xe máy", "phòng trọ", "căn hộ", "tiệc cưới", "lô hàng", "bàn ghế", "tour Đà Lạt"]
SERVICES = ["internet", "truyền hình cáp", "gas", "rác", "gửi xe", "điện thoại trả sau"]
PLACES = ["Đà Lạt", "Vũng Tàu", "Nha Trang", "Sapa", "Phú Quốc"]

# (mẫu, (min, max) số tiền) — slot: {m} tháng, {y} năm, {n} số đợt, {name}, {item}, {course}, {meal}, {thing}, {service}, {place}
TEMPLATES: list[tuple[str, tuple[int, int]]] = [
    ("tiền nhà tháng {m}", (1_500_000, 8_000_000)),
    ("chuyển tiền nhà T{m}", (1_500_000, 8_000_000)),
    ("tiền phòng trọ tháng {m}/{y}", (1_200_000, 4_000_000)),
    ("tiền hàng {item}", (200_000, 5_000_000)),
    ("thanh toán đơn {item}", (150_000, 3_000_000)),
    ("nhập hàng {item} đợt {n}", (500_000, 12_000_000)),
    ("trả tiền hàng cho {name}", (300_000, 6_000_000)),
    ("học phí {course} tháng {m}", (500_000, 3_000_000)),
    ("đóng học phí cho bé {name}", (800_000, 5_000_000)),
    ("chia tiền ăn {meal}", (100_000, 600_000)),
    ("tiền ăn {meal} hôm qua", (80_000, 500_000)),
    ("góp tiền {meal} nhóm", (100_000, 400_000)),
    ("trả nợ {name}", (200_000, 5_000_000)),
    ("trả {name} tiền mượn tháng trước", (300_000, 3_000_000)),
    ("gửi lại {name} tiền hôm trước", (100_000, 2_000_000)),
    ("mừng cưới {name}", (300_000, 2_000_000)),
    ("mừng sinh nhật {name}", (200_000, 1_000_000)),
    ("mừng tân gia anh {name}", (500_000, 2_000_000)),
    ("đặt cọc {thing}", (500_000, 10_000_000)),
    ("cọc tiền {thing}", (500_000, 10_000_000)),
    ("tiền điện tháng {m} gửi chủ nhà", (300_000, 1_500_000)),
    ("tiền nước tháng {m}", (100_000, 500_000)),
    ("tiền điện nước phòng {n}", (300_000, 1_200_000)),
    ("tiền {service} tháng {m}", (100_000, 600_000)),
    ("tiền sửa xe", (150_000, 2_000_000)),
    ("tiền xăng đi giao hàng", (100_000, 500_000)),
    ("gửi mẹ tiền chợ", (300_000, 3_000_000)),
    ("biếu bố mẹ tháng {m}", (1_000_000, 5_000_000)),
    ("chuyển tiền cho con đi học", (1_000_000, 6_000_000)),
    ("tiền thuốc cho {name}", (100_000, 1_500_000)),
    ("phí ship đơn hàng", (20_000, 100_000)),
    ("vé xe về quê", (200_000, 800_000)),
    ("đóng quỹ lớp", (100_000, 500_000)),
    ("tiền đi du lịch {place}", (1_000_000, 6_000_000)),
    ("lương tháng {m} cho {name}", (3_000_000, 9_000_000)),
    ("trả tiền đại lý {item}", (1_000_000, 15_000_000)),
    ("mua {item} online", (100_000, 2_000_000)),
    ("tiền công thợ sửa nhà", (500_000, 5_000_000)),
    ("tiền may đồng phục cho {name}", (200_000, 1_500_000)),
    ("góp vốn bán hàng với {name}", (2_000_000, 20_000_000)),
]
ABBREV = [("chuyển tiền", "ck"), ("tháng", "T"), ("thanh toán", "tt"), ("tiền", "tien")]

# Ca bẫy viết tay (bắt buộc nhóm "thuê", vì sau bỏ dấu "thuế" = "thuê"). is_verified_biller=True: kênh chính thức.
TRAPS: list[tuple[str, int, bool]] = [
    ("trả tiền thuê nhà tháng 12", 4_500_000, False),
    ("tiền thuê mặt bằng tháng 11", 6_000_000, False),
    ("tiền thuê xe du lịch", 2_500_000, False),
    ("phí gia hạn hợp đồng thuê", 1_000_000, False),
    ("tiền thuê phòng trọ quý 4", 7_500_000, False),
    ("thuê kho chứa hàng tháng 12", 3_000_000, False),
    ("tiền thuê đất trồng rau", 2_000_000, False),
    ("thue nha T12", 4_000_000, False),
    ("nộp hộ thuế môn bài cho chị Mai", 1_000_000, False),
    ("phí dịch vụ kế toán hộ kinh doanh", 800_000, False),
    ("phí làm báo cáo thuế cho cửa hàng", 1_200_000, False),
    ("hoàn tiền đơn hàng lỗi", 350_000, False),
    ("cập nhật phần mềm bán hàng", 900_000, False),
    ("phí gia hạn phần mềm quản lý cửa hàng", 1_500_000, False),
    ("phí công chứng hợp đồng", 500_000, False),
    ("tiền in hóa đơn cho cửa hàng", 400_000, False),
    ("đóng học phí lớp kế toán thuế", 2_000_000, False),
    ("phí duy trì website bán hàng", 1_000_000, False),
    ("tiền làm hồ sơ vay vốn ngân hàng", 500_000, False),
    ("phí đăng ký mã vạch sản phẩm", 1_200_000, False),
    ("xác nhận đơn hàng sỉ đợt 2", 5_000_000, False),
    ("phí kích hoạt sim mới", 250_000, False),
    ("nộp thuế môn bài quý 4", 300_000, True),
    ("nộp thuế thu nhập cá nhân năm 2026", 2_000_000, True),
    ("thanh toán tiền điện tháng 11", 650_000, True),
]


# Nhóm bổ sung cho mẫu lộn xộn: phí dịch vụ hợp lệ (dễ nhầm với "phí xác minh"), mua bán, sinh hoạt
MESSY_TEMPLATES: list[tuple[str, tuple[int, int]]] = [
    ("phí ship đơn {item}", (15_000, 80_000)),
    ("phí giao hàng đợt {n}", (20_000, 150_000)),
    ("phí quảng cáo facebook tháng {m}", (500_000, 5_000_000)),
    ("tiền hoa hồng tháng {m} cho {name}", (300_000, 4_000_000)),
    ("phí bảo trì máy lạnh", (200_000, 800_000)),
    ("phí sửa máy tính cửa hàng", (200_000, 1_500_000)),
    ("phí gia hạn tên miền website", (300_000, 1_200_000)),
    ("phí thành viên phòng gym tháng {m}", (300_000, 1_000_000)),
    ("lệ phí thi bằng lái xe", (300_000, 1_000_000)),
    ("phí đăng ký lớp {course}", (300_000, 2_000_000)),
    ("phí giữ xe tháng {m}", (100_000, 300_000)),
    ("tiền công giao hàng tuần {n}", (300_000, 2_000_000)),
    ("phí in tờ rơi quảng cáo", (200_000, 1_500_000)),
    ("phí chuyển nhà trọ", (300_000, 2_000_000)),
    ("phí dịch vụ vệ sinh nhà", (200_000, 800_000)),
    ("tiền thu hộ đơn {item}", (100_000, 3_000_000)),
    ("thanh toán hóa đơn nhập {item}", (500_000, 10_000_000)),
    ("trả tiền hàng ký gửi {item}", (200_000, 3_000_000)),
    ("tiền sách vở cho bé {name}", (100_000, 800_000)),
    ("tiền khám bệnh cho mẹ", (200_000, 2_000_000)),
    ("tiền bảo hiểm xe máy", (60_000, 300_000)),
    ("góp tiền đám giỗ ông", (200_000, 1_000_000)),
    ("tiền cà phê họp nhóm", (50_000, 300_000)),
    ("mua vé xem phim cho {name}", (100_000, 400_000)),
]
SHORT_NOTES = ["ck", "tien", "tra", "ok", "hang", "an trua", "cf", "no", "coc", "ship", "luong", "tien an", "tra no",
               "tien nha", "chuyen tien", "gui em", "tien hang", "nhan tien", "hoan tien", "ung luong"]
SURNAMES = ["NGUYEN", "TRAN", "LE", "PHAM", "HOANG", "VU", "VO", "DANG", "BUI", "DO", "HO", "NGO", "DUONG", "LY"]
MIDDLES = ["VAN", "THI", "MINH", "NGOC", "THANH", "DUC", "HUU", "KIM", "QUOC", "BAO"]
TEEN = [("không", "ko"), ("được", "dc"), ("chuyển khoản", "ck"), ("chuyển tiền", "ck"), ("thanh toán", "tt"),
        ("tháng", "th"), ("tiền", "t"), ("anh", "a"), ("chị", "c"), ("em", "e"), ("với", "vs"), ("nhé", "nha"),
        ("cho", "cko"), ("hàng", "hag")]
TAILS = ["nhe", "nha", "a oi", "nhe c", "giup e", "thanks", "tks", "nhe anh", "ạ", "nha chi"]


def _full_name(rng: random.Random) -> str:
    return f"{rng.choice(SURNAMES)} {rng.choice(MIDDLES)} {norm(rng.choice(NAMES)).upper()}"


def _messy(text: str, rng: random.Random) -> str:
    """Một cách viết lộn xộn của `text` (có thể chồng nhiều biến đổi)."""
    out = text
    if rng.random() < 0.6:
        out = norm(out)                                                  # bỏ dấu
    if rng.random() < 0.45:
        for full, short in TEEN:
            src = full if full in out else norm(full)
            if src in out and rng.random() < 0.6:
                out = out.replace(src, short, 1)
    r = rng.random()
    if r < 0.2:
        out = f"{_full_name(rng)} chuyen tien {out}" if rng.random() < 0.5 else f"{_full_name(rng)} {out}"
    elif r < 0.32:
        out = f"{out} DH{rng.randint(1000, 99999)}"                       # mã đơn ≤ 5 chữ số (không giống STK)
    elif r < 0.42:
        out = f"{out} {rng.choice(TAILS)}"
    elif r < 0.5:
        out = f"{rng.choice(NAMES)} gui {out}"
    if rng.random() < 0.15:
        out = out.upper()
    if rng.random() < 0.05:
        out = out.replace(" ", "", 1)                                     # dính chữ
    return out


def _gen_messy(rng: random.Random, n: int, seen: set[str], source: str) -> list[dict]:
    pool = TEMPLATES + MESSY_TEMPLATES
    out: list[dict] = []
    attempts = 0
    while len(out) < n:
        attempts += 1
        if attempts > 200_000:
            raise RuntimeError("không sinh đủ mẫu lộn xộn không trùng")
        if rng.random() < 0.06:
            note, (lo, hi) = rng.choice(SHORT_NOTES), (50_000, 2_000_000)
            if rng.random() < 0.3:
                note = f"{_full_name(rng)} {note}"
        else:
            tpl, (lo, hi) = rng.choice(pool)
            note = _messy(_fill(tpl, rng), rng)
        key = norm_match(note)
        if not key or key in seen or len(note) > 70:
            continue
        seen.add(key)
        out.append({"transfer_note": note, "amount_vnd": _amount(lo, hi, rng), "is_verified_biller": False,
                    "source": source})
    return out


def _fill(tpl: str, rng: random.Random) -> str:
    return tpl.format(
        m=rng.randint(1, 12), y=rng.choice([2025, 2026]), n=rng.randint(1, 9), name=rng.choice(NAMES),
        item=rng.choice(ITEMS), course=rng.choice(COURSES), meal=rng.choice(MEALS), thing=rng.choice(THINGS),
        service=rng.choice(SERVICES), place=rng.choice(PLACES),
    )


def _style(text: str, rng: random.Random) -> str:
    r = rng.random()
    if r < 0.4:
        return text                                  # có dấu
    plain = norm(text)
    if r < 0.8:
        return plain                                 # không dấu, chữ thường
    out = text                                       # viết tắt kiểu người dùng
    for full, short in ABBREV:
        if full in out and rng.random() < 0.7:
            out = out.replace(full, short, 1)
    return norm(out) if rng.random() < 0.5 else out


def _amount(lo: int, hi: int, rng: random.Random) -> int:
    step = 10_000 if hi <= 1_000_000 else 50_000
    return rng.randrange(lo // step, hi // step + 1) * step


def generate() -> list[dict]:
    rng = random.Random(SEED)
    seen: set[str] = set()
    samples: list[dict] = []
    for note, amount, biller in TRAPS:
        seen.add(norm_match(note))
        samples.append({"transfer_note": note, "amount_vnd": amount, "is_verified_biller": biller, "source": "trap"})
    template_count, attempts = 0, 0
    while template_count < N_TEMPLATE:
        attempts += 1
        if attempts > 50_000:
            raise RuntimeError("không sinh đủ mẫu không trùng")
        tpl, (lo, hi) = TEMPLATES[attempts % len(TEMPLATES)]     # xoay vòng để các nhóm cân bằng
        note = _style(_fill(tpl, rng), rng)
        key = norm_match(note)
        if key in seen or len(note) > 60:
            continue
        seen.add(key)
        samples.append({"transfer_note": note, "amount_vnd": _amount(lo, hi, rng), "is_verified_biller": False,
                        "source": "template"})
        template_count += 1
    samples += _gen_messy(rng, N_MESSY, seen, "messy")
    return samples


def generate_eval(corpus: list[dict]) -> list[dict]:
    seen = {norm_match(s["transfer_note"]) for s in corpus}
    return _gen_messy(random.Random(EVAL_SEED), N_EVAL, seen, "eval")


def main() -> int:
    samples = generate()
    counts = {k: sum(s["source"] == k for s in samples) for k in ("template", "trap", "messy")}
    payload = {
        "version": 2,
        "note": "Sinh bởi bench/gen_benign.py (seed cố định). Không sửa tay; sửa generator rồi chạy lại.",
        "counts": counts,
        "samples": samples,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"ghi {OUT.relative_to(_common.ROOT)}: {counts}")
    ev = generate_eval(samples)
    EVAL_OUT.parent.mkdir(parents=True, exist_ok=True)
    EVAL_OUT.write_text(json.dumps({
        "version": 1, "note": "Tập ĐÁNH GIÁ khớp nhầm (bench/benign_fp.py). Không dùng để sửa luật. Sinh bởi gen_benign.py.",
        "count": len(ev), "samples": ev}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"ghi {EVAL_OUT.relative_to(_common.ROOT)}: {len(ev)} mẫu")
    return 0


if __name__ == "__main__":
    sys.exit(main())
