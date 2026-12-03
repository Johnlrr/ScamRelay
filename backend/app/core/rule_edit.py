"""Hỗ trợ chuyên viên sửa luật (SPEC §7.2d): cụm loại trừ theo người nhận và đề xuất cách sửa đã kiểm thử sẵn.

- `scope_exclusions`: cụm loại trừ mới do chuyên viên thêm được đánh dấu `known_recipient_only` (server tự tính,
  so với phiên bản trước); cụm có từ bản LLM giữ nguyên nghĩa cũ (áp cho mọi giao dịch).
- `suggest_fixes`: khi kiểm thử hồi quy còn khớp nhầm, sinh tối đa 3 phương án (thêm cụm loại trừ, bỏ câu mẫu
  gây nhầm), dựng và kiểm thử từng phương án trên BẢN SAO (không ghi DB). Tất định, không gọi LLM.
  Chuyên viên vẫn là người chọn (PUT draft) và người duyệt; mọi phương án đi qua validator như bản sửa tay.
"""

from __future__ import annotations

import time
from dataclasses import dataclass

from app.core.preprocess import norm_match
from app.schemas.rule import FixSuggestion, RegressionResult, RelayRuleDraft

MAX_EXCLUSIONS = 10                     # V3b: NOT_CONTAINS_ANY tối đa 10 cụm
# từ chung: cụm loại trừ không nên bắt đầu/kết thúc bằng các từ này (dễ loại nhầm cả thủ đoạn)
GENERIC = {"tien", "phi", "chuyen", "nop", "dong", "thanh", "cho", "cua", "va", "thang", "nam", "le", "ho", "so",
           "khoan", "ck", "thue", "kinh", "doanh", "tai", "lai", "cap", "nhat", "xac", "minh", "thuc"}
# từ ghép hai âm tiết hay gặp trong nội dung chuyển khoản: cụm loại trừ không được cắt ngang (tránh "toan don trung"
# từ "thanh toan don trung", "hoc phi lop ke" từ "hoc phi lop ke toan")
COMPOUNDS = {("thanh", "toan"), ("ke", "toan"), ("hoc", "phi"), ("dich", "vu"), ("kinh", "doanh"), ("ho", "so"),
             ("ma", "so"), ("xac", "minh"), ("xac", "thuc"), ("cap", "nhat"), ("tai", "khoan"), ("chuyen", "khoan"),
             ("hoa", "don"), ("don", "hang"), ("tien", "hang"), ("hop", "dong"), ("bao", "hiem"), ("sua", "chua"),
             ("dien", "tu"), ("gia", "han"), ("dang", "ky"), ("le", "phi"), ("cong", "ty"), ("van", "chuyen")}


# ---------------------------------------------------------------- cụm loại trừ


def exclusion_for(flagged_note: str, anchors: list[str], variant_notes: list[str]) -> str | None:
    """Chọn một cụm 2–5 từ của mẫu sạch bị khớp để loại trừ.

    Ưu tiên cụm có nhiều từ KHÔNG thuộc câu mẫu nhất, không cắt ngang từ ghép, không bắt đầu/kết thúc bằng từ
    chung, dài hơn khi hòa
    (giữ trọn thuật ngữ, vd. "phí dịch vụ kế toán hộ kinh doanh" → "dich vu ke toan"). Bỏ cụm nằm trong câu mẫu
    hay biến thể (loại trừ nó làm luật bỏ sót chính thủ đoạn). Không có cụm phù hợp thì None.
    """
    words = norm_match(flagged_note).split()
    anchor_norms = [f" {norm_match(a)} " for a in anchors]
    anchor_words = {w for a in anchor_norms for w in a.split()}
    variants = [f" {norm_match(v)} " for v in variant_notes]
    best, best_key = None, None
    for n in (2, 3, 4, 5):
        for i in range(len(words) - n + 1):
            gram = words[i:i + n]
            phrase = " ".join(gram)
            novel = sum(w not in anchor_words for w in gram)
            if novel == 0 or not 3 <= len(phrase) <= 40:
                continue
            if any(f" {phrase} " in s for s in anchor_norms + variants):
                continue
            splits = (i > 0 and (words[i - 1], gram[0]) in COMPOUNDS) + \
                (i + n < len(words) and (gram[-1], words[i + n]) in COMPOUNDS)
            edges = (gram[0] in GENERIC) + (gram[-1] in GENERIC)
            key = (-splits, novel, -edges, n)
            if best_key is None or key > best_key:
                best, best_key = phrase, key
    return best


def _anchors(draft: RelayRuleDraft) -> list[str]:
    return [a for c in draft.conditions if c.op == "SEMANTIC_MATCH" for a in c.anchor_phrases or []]


def _unscoped(draft: RelayRuleDraft | None) -> set[str]:
    out: set[str] = set()
    for c in draft.conditions if draft else []:
        if c.op == "NOT_CONTAINS_ANY":
            scoped = {norm_match(x) for x in c.known_recipient_only or []}
            out |= {norm_match(x) for x in c.value_str_list or []} - scoped
    return out


def scope_exclusions(draft: RelayRuleDraft, previous: RelayRuleDraft | None) -> RelayRuleDraft:
    """Đánh dấu lại `known_recipient_only`: cụm loại trừ không có (ở dạng áp chung) trong phiên bản trước là do
    chuyên viên thêm. Client gửi giá trị gì cho trường này cũng bị bỏ qua."""
    keep = _unscoped(previous)
    conditions = []
    for c in draft.conditions:
        if c.op == "NOT_CONTAINS_ANY":
            scoped = [x for x in c.value_str_list or [] if norm_match(x) not in keep]
            c = c.model_copy(update={"known_recipient_only": scoped or None})
        elif c.known_recipient_only is not None:
            c = c.model_copy(update={"known_recipient_only": None})
        conditions.append(c)
    return draft.model_copy(update={"conditions": conditions}, deep=True)


def clear_scopes(draft: RelayRuleDraft) -> RelayRuleDraft:
    """Bản do LLM biên dịch: mọi cụm loại trừ áp chung (LLM không được tự đánh dấu)."""
    return draft.model_copy(update={"conditions": [c.model_copy(update={"known_recipient_only": None})
                                                   for c in draft.conditions]}, deep=True)


def add_exclusions(draft: RelayRuleDraft, flagged_notes: list[str]) -> tuple[RelayRuleDraft, list[str]]:
    """Bản sao của `draft` có thêm một cụm loại trừ cho từng mẫu sạch bị khớp (tối đa 10 cụm)."""
    d = draft.model_copy(deep=True)
    anchors = _anchors(d)
    variants = [v.transfer_note for v in d.variants]
    excl = next((c for c in d.conditions if c.op == "NOT_CONTAINS_ANY"), None)
    have = {norm_match(x) for x in (excl.value_str_list if excl else None) or []}
    added: list[str] = []
    for note in flagged_notes:
        phrase = exclusion_for(note, anchors, variants)
        if phrase and phrase not in have and len(have) < MAX_EXCLUSIONS:
            have.add(phrase)
            added.append(phrase)
    if not added:
        return d, []
    if excl is None:
        from app.schemas.rule import Condition

        d.conditions.append(Condition(field="transfer_note", op="NOT_CONTAINS_ANY", value_str_list=added))
    else:
        excl.value_str_list = [*(excl.value_str_list or []), *added]
    return d, added


def remove_anchors(draft: RelayRuleDraft, bad: set[str]) -> tuple[RelayRuleDraft, list[str]]:
    d = draft.model_copy(deep=True)
    removed: list[str] = []
    for c in d.conditions:
        if c.op == "SEMANTIC_MATCH":
            removed += [a for a in c.anchor_phrases or [] if norm_match(a) in bad]
            c.anchor_phrases = [a for a in c.anchor_phrases or [] if norm_match(a) not in bad]
    return d, removed


# ---------------------------------------------------------------- đề xuất cách sửa


@dataclass
class _Candidate:
    kind: str
    title_vi: str
    detail_vi: str
    draft: RelayRuleDraft
    added: list[str]
    removed: list[str]
    order: int


def _candidates(draft: RelayRuleDraft, reg: RegressionResult) -> list[_Candidate]:
    out: list[_Candidate] = []
    d, added = add_exclusions(draft, [f.transfer_note for f in reg.flagged_examples])
    if added:
        out.append(_Candidate(
            "ADD_EXCLUSIONS", "Thêm cụm loại trừ",
            "Thêm " + ", ".join(f"“{a}”" for a in added) + ". Cụm này chỉ được bỏ qua khi người nhận là người quen "
            "hoặc đã từng nhận tiền từ ví, nên kẻ gian dặn chèn cụm này vào nội dung vẫn bị hỏi.",
            d, added, [], 0))
    culprits = list(reg.flags_by_anchor)
    if culprits:
        d, removed = remove_anchors(draft, {culprits[0]})
        if removed:
            out.append(_Candidate(
                "REMOVE_ANCHORS", "Bỏ câu mẫu gây nhầm nhiều nhất",
                "Bỏ " + ", ".join(f"“{a}”" for a in removed) + ". Luật hẹp lại, có thể bỏ sót biến thể của thủ đoạn.",
                d, [], removed, 1))
    if len(culprits) > 1:
        d, removed = remove_anchors(draft, set(culprits))
        if removed:
            out.append(_Candidate(
                "REMOVE_ANCHORS", "Bỏ mọi câu mẫu gây nhầm",
                "Bỏ " + ", ".join(f"“{a}”" for a in removed) + ". Hết khớp nhầm nhanh nhất nhưng luật hẹp nhất.",
                d, [], removed, 2))
    return out


async def suggest_fixes(draft: RelayRuleDraft, reg: RegressionResult, *, rule_id: str, version: int,
                        source_incident_id: str, ttl_hours: int) -> tuple[list[FixSuggestion], float]:
    """Dựng + kiểm thử từng phương án trên bản sao, trả tối đa 3 phương án tốt nhất (ít khớp nhầm, giữ nhiều biến
    thể) kèm số giây máy đã dùng. Phương án không qua validator thì bỏ."""
    from app.ai.interfaces import assemble_rule, run_regression
    from app.core.assembler import AssembleError
    from app.core.layer1 import semantic_phrases
    from app.core.semantic import get_matcher

    t0 = time.perf_counter()

    async def test(i: int, c: _Candidate) -> tuple[_Candidate, RegressionResult] | None:
        scoped = scope_exclusions(c.draft, draft)
        try:
            rule = assemble_rule(scoped, rule_id=f"{rule_id}-FIX{i}", version=version + 1,
                                 source_incident_id=source_incident_id, ttl_hours=ttl_hours, edited_by_human=True)
        except AssembleError:
            return None
        anchors = await get_matcher().prepare_anchors(semantic_phrases(rule))
        c.draft = scoped
        return c, await run_regression(rule, anchors)

    # Thử lần lượt, không gather: 3 lượt hồi quy song song tranh nhau CPU (GIL) trên Render 0,1 CPU và làm
    # server lỡ health check (502, 03/12). Thứ tự kết quả giữ nguyên nhờ sort theo `order` bên dưới.
    tested = [x for i, c in enumerate(_candidates(draft, reg)) if (x := await test(i, c))]
    tested.sort(key=lambda x: (x[1].benign_flagged, -x[1].variants_triggered, x[0].order))
    out = [FixSuggestion(id=f"F{i + 1}", kind=c.kind, title_vi=c.title_vi, detail_vi=c.detail_vi,
                         added_exclusions=c.added, removed_anchors=c.removed, draft=c.draft,
                         regression=r.model_copy(update={"rule_version": version + 1}), recommended=i == 0)
           for i, (c, r) in enumerate(tested[:3])]
    return out, time.perf_counter() - t0
