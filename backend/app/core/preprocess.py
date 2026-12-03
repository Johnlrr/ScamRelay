"""Tiền xử lý tất định trước khi gửi LLM (SPEC §7.1) và chuẩn hóa cho SEMANTIC_MATCH (SPEC §8).

Thứ tự che PII cố định: tiền (giữ nguyên) → SĐT → CCCD → OTP → STK.
Mỗi bước chỉ chạy trên phần văn bản chưa bị bước trước gắn nhãn: phần đã xử lý được thay
bằng token không chứa chữ số nên các regex sau không thể khớp lại vào đó.
"""

from __future__ import annotations

import json
import re
import unicodedata
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

# ---------------------------------------------------------------- chuẩn hóa đầu vào

_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f​-‏ -‮⁠-⁯﻿]")


def clean_input(text: str) -> str:
    """Unicode NFC + bỏ ký tự điều khiển/vô hình (giữ \\n, \\t)."""
    return _CONTROL_CHARS.sub("", unicodedata.normalize("NFC", text))


def strip_diacritics(text: str) -> str:
    text = unicodedata.normalize("NFD", text)
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    return text.replace("đ", "d").replace("Đ", "D")


_NON_ALNUM = re.compile(r"[^0-9a-z\s]")
_SPACES = re.compile(r"\s+")


def norm(text: str) -> str:
    """Chế độ A: lowercase, bỏ dấu, đ→d, bỏ ký tự đặc biệt, gộp khoảng trắng."""
    text = strip_diacritics(clean_input(text).lower())
    text = _NON_ALNUM.sub(" ", text)
    return _SPACES.sub(" ", text).strip()


ABBREVIATIONS_PATH = Path(__file__).resolve().parents[2] / "data" / "abbreviations.json"


@lru_cache(maxsize=1)
def load_abbreviations() -> dict[str, str]:
    raw = json.loads(ABBREVIATIONS_PATH.read_text(encoding="utf-8"))["abbreviations"]
    # Khóa/giá trị luôn ở dạng norm() để so khớp theo token sau chuẩn hóa.
    return {norm(k): norm(v) for k, v in raw.items()}


@lru_cache(maxsize=65536)
def norm_match(text: str) -> str:
    """SPEC §8.1: norm() rồi mở rộng viết tắt theo TỪ NGUYÊN VẸN. Dùng cho mọi phía của so khớp.

    Hàm thuần (bảng viết tắt nạp một lần) nên nhớ kết quả: kiểm thử hồi quy gọi ~12.700 lần mỗi lượt trên cùng
    tập sạch, chiếm phần lớn CPU trên Render (hotfix 502, 03/12).
    """
    abbr = load_abbreviations()
    tokens = norm(text).split()
    return " ".join(abbr.get(tok, tok) for tok in tokens)


# ---------------------------------------------------------------- tách chữ dính trong anchor (SPEC §7.2 V4b)

# Âm tiết tiếng Việt không dấu: phụ âm đầu? + 1–3 nguyên âm + âm cuối?
_SYLLABLE = re.compile(r"^(?:ngh|ng|nh|ch|gh|gi|kh|ph|qu|th|tr|[bcdghklmnpqrstvx])?[aeiouy]{1,3}(?:ng|nh|ch|[cmnpt])?$")
_GLUED_MIN_LEN = 5
_DATA_DIR = ABBREVIATIONS_PATH.parent


@lru_cache(maxsize=1)
def _syllable_lexicon() -> frozenset[str]:
    """Âm tiết đã gặp trong tập sạch, từ khóa tĩnh và bảng viết tắt (đều do nhóm viết)."""
    words: set[str] = set()
    for s in json.loads((_DATA_DIR / "benign_corpus.json").read_text(encoding="utf-8"))["samples"]:
        words.update(norm(s["transfer_note"]).split())
    kw = json.loads((_DATA_DIR / "static_scam_keywords.json").read_text(encoding="utf-8"))["keywords"]
    for group in (kw.values() if isinstance(kw, dict) else [kw]):
        for phrase in (group if isinstance(group, list) else [group]):
            words.update(norm(str(phrase)).split())
    for v in load_abbreviations().values():
        words.update(v.split())
    return frozenset(w for w in words if _SYLLABLE.match(w))


def _segment(token: str, lexicon: frozenset[str]) -> list[str] | None:
    """Tách token thành ít mảnh nhất, mỗi mảnh là một âm tiết có trong lexicon; None nếu không tách được."""
    n = len(token)
    best: list[list[str] | None] = [None] * (n + 1)
    best[0] = []
    for i in range(n):
        if best[i] is None:
            continue
        for j in range(i + 1, min(n, i + 7) + 1):
            piece = token[i:j]
            if piece in lexicon and (best[j] is None or len(best[i]) + 1 < len(best[j])):
                best[j] = [*best[i], piece]
    out = best[n]
    return out if out is not None and len(out) >= 2 else None


def split_glued(text: str) -> str | None:
    """Anchor do LLM viết đôi khi dính chữ ("phi xac minh hokinhdoanh", "thanh toanphi"), làm cosine tụt dưới
    ngưỡng. Trả bản norm() đã tách mọi token KHÔNG phải âm tiết hợp lệ nhưng ghép được từ các âm tiết đã biết;
    None nếu không có gì để tách. Không đụng viết tắt (hkd, mst…), số, hay token không tách được."""
    abbr = load_abbreviations()
    lexicon = _syllable_lexicon()
    tokens = norm(text).split()
    out: list[str] = []
    changed = False
    for tok in tokens:
        if len(tok) < _GLUED_MIN_LEN or tok in abbr or _SYLLABLE.match(tok) or not tok.isalpha():
            out.append(tok)
            continue
        pieces = _segment(tok, lexicon)
        if pieces is None:
            out.append(tok)
        else:
            out.extend(pieces)
            changed = True
    return " ".join(out) if changed else None


# ---------------------------------------------------------------- che PII

_LETTER_AHEAD = r"(?![^\W\d_])"  # không bị theo sau bởi chữ cái (cho phép số: "1tr8")
_LETTER_BEHIND = r"(?<![^\W\d_])"

_NUM = r"(?:\d{1,3}(?:[.,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)"
_UNIT = r"(?:vnđ|vnd|đồng|dong|triệu|trieu|tr|đ|d|k)"
_MONEY_SUFFIX = re.compile(rf"(?<![\d.,]){_NUM}\s?{_UNIT}{_LETTER_AHEAD}", re.IGNORECASE)
_MONEY_PREFIX = re.compile(
    rf"{_LETTER_BEHIND}(?:chuyển|chuyen|nạp|nap|phí|phi)\s*[:\-]?\s*({_NUM})(?![\d.,]*\d)",
    re.IGNORECASE,
)
_PHONE = re.compile(r"(?<![\d+])(?:\+84[\s.]?|0)\d(?:[\s.]?\d){8}(?!\d)")
_CCCD = re.compile(r"(?<!\d)\d{12}(?!\d)")
_OTP_DIGITS = re.compile(r"(?<!\d)\d{4,8}(?!\d)")
_OTP_KEYWORD = re.compile(r"otp|mã|ma\s+xac\s+thuc", re.IGNORECASE)
_OTP_FLAG_KEYWORD = re.compile(r"otp|m[aã]\s+x[aá]c\s+th[uự]c", re.IGNORECASE)
_STK_LONG = re.compile(r"(?<!\d)\d{9,19}(?!\d)")
# STK gõ theo nhóm ("1903 5550 1234", "1903-5550-1234"): nhóm 2–6 số, cách nhau bởi 1 dấu cách hoặc gạch ngang,
# tổng 9–19 chữ số. Không nhận dấu chấm để khỏi nuốt số tiền kiểu "1.800.000.000".
_STK_GROUPED = re.compile(r"(?<![\d\-])\d{2,6}(?:[ \-]\d{2,6}){1,6}(?![\d])")
STK_DIGITS = (9, 19)
_STK_SHORT = re.compile(
    rf"(?:stk|số\s*tài\s*khoản|so\s*tai\s*khoan|{_LETTER_BEHIND}tk)\s*(?:là|la)?\s*[:.]?\s*(\d{{6,8}})(?!\d)",
    re.IGNORECASE,
)
OTP_WINDOW = 30

LABEL_PHONE = "[SĐT]"
LABEL_CCCD = "[CCCD]"
LABEL_OTP = "[OTP]"
LABEL_STK = "[STK]"


def _looks_like_money(num: str) -> bool:
    # Số tiền không bắt đầu bằng 0 (trừ "0" hoặc "0,5"): loại SĐT/CCCD đứng sau "chuyển".
    return not (len(num) > 1 and num[0] == "0" and num[1].isdigit())


@dataclass
class MaskResult:
    text: str
    otp_mentioned: bool
    counts: dict[str, int] = field(default_factory=dict)


class _Masker:
    """Giữ danh sách đoạn đã xử lý; thay bằng token chỉ gồm chữ để regex số không chạm lại."""

    def __init__(self, text: str):
        self.text = text
        self.slots: list[str] = []

    def _token(self, value: str) -> str:
        idx = len(self.slots)
        self.slots.append(value)
        letters = ""
        while True:
            letters = chr(ord("a") + idx % 26) + letters
            idx //= 26
            if idx == 0:
                break
        return f"\x00{letters}\x00"

    def sub(self, pattern: re.Pattern, replace, group: int = 0) -> int:
        count = 0

        def _repl(m: re.Match) -> str:
            nonlocal count
            out = replace(m, group)
            if out is None:
                return m.group(0)
            count += 1
            return out

        self.text = pattern.sub(_repl, self.text)
        return count

    def protect(self, m: re.Match, group: int) -> str | None:
        num = m.group(group) if group else re.match(_NUM, m.group(0)).group(0)
        if not _looks_like_money(num):
            return None
        if group:
            start, end = m.span(group)
            base = m.start(0)
            whole = m.group(0)
            return whole[: start - base] + self._token(num) + whole[end - base :]
        return self._token(m.group(0))

    def label(self, value: str):
        def _repl(m: re.Match, group: int) -> str:
            if group:
                start, end = m.span(group)
                base = m.start(0)
                whole = m.group(0)
                return whole[: start - base] + self._token(value) + whole[end - base :]
            return self._token(value)

        return _repl

    def restore(self) -> str:
        return re.sub(r"\x00([a-z]+)\x00", lambda m: self.slots[self._index(m.group(1))], self.text)

    @staticmethod
    def _index(letters: str) -> int:
        idx = 0
        for ch in letters:
            idx = idx * 26 + (ord(ch) - ord("a"))
        return idx


def _mask_otp(masker: _Masker) -> int:
    text = masker.text
    keywords = [m.span() for m in _OTP_KEYWORD.finditer(text)]
    if not keywords:
        return 0
    spans = []
    for m in _OTP_DIGITS.finditer(text):
        s, e = m.span()
        if any(ks - OTP_WINDOW <= e and s <= ke + OTP_WINDOW for ks, ke in keywords):
            spans.append((s, e))
    for s, e in reversed(spans):
        text = text[:s] + masker._token(LABEL_OTP) + text[e:]
    masker.text = text
    return len(spans)


def _label_grouped_stk(masker: _Masker):
    def _repl(m: re.Match, group: int) -> str | None:
        digits = sum(ch.isdigit() for ch in m.group(0))
        return masker._token(LABEL_STK) if STK_DIGITS[0] <= digits <= STK_DIGITS[1] else None

    return _repl


def mask_pii(text: str) -> MaskResult:
    """Che PII theo đúng thứ tự SPEC §7.1. Đầu vào nên đã qua `clean_input`."""
    masker = _Masker(clean_input(text))
    masker.sub(_MONEY_SUFFIX, masker.protect)
    masker.sub(_MONEY_PREFIX, masker.protect, group=1)
    counts = {
        "phone": masker.sub(_PHONE, masker.label(LABEL_PHONE)),
        "cccd": masker.sub(_CCCD, masker.label(LABEL_CCCD)),
        "otp": _mask_otp(masker),
    }
    counts["stk"] = masker.sub(_STK_LONG, masker.label(LABEL_STK))
    counts["stk"] += masker.sub(_STK_GROUPED, _label_grouped_stk(masker))
    counts["stk"] += masker.sub(_STK_SHORT, masker.label(LABEL_STK), group=1)
    result = masker.restore()
    otp_mentioned = counts["otp"] > 0 or bool(_OTP_FLAG_KEYWORD.search(result))
    return MaskResult(text=result, otp_mentioned=otp_mentioned, counts=counts)


def missing_vi_diacritics(text: str) -> bool:
    """Chữ hiển thị ≥ 3 từ mà không có một dấu tiếng Việt nào → coi là viết không dấu (V6c, analyze)."""
    if len(re.findall(r"[^\W\d_]+", text)) < 3:
        return False
    return not (any(unicodedata.combining(ch) for ch in unicodedata.normalize("NFD", text))
                or "đ" in text.lower())
