"""B1: khớp nhầm của luật SAU KHI chuyên viên sửa, đo trên tập đánh giá riêng (cận trên Wilson 95%).

    backend/.venv/bin/python bench/benign_fp.py              # đầy đủ (cần embedding tập đánh giá: ~800 request)
    backend/.venv/bin/python bench/benign_fp.py --no-eval    # chỉ giai đoạn tập sản phẩm (không tốn request mới)

Với mỗi luật dev đã biên dịch bằng LLM thật (`bench/dev_compiled/*.json`):
1. Kiểm thử hồi quy trên tập sạch của SẢN PHẨM (`backend/data/benign_corpus.json`).
2. Chuyên viên mô phỏng: còn khớp nhầm thì chọn phương án "Đề xuất" của `suggest_fixes` (đúng hàm của API
   `POST …/fix-suggestions`), tối đa 3 vòng. Không nhìn tập đánh giá.
3. Đo luật cuối trên tập ĐÁNH GIÁ riêng (`bench/data/benign_eval.json`, seed khác, không trùng tập sản phẩm), bằng
   ĐÚNG `layer1_explain` của gateway. Số chính lấy trường hợp xấu nhất: mọi người nhận đều là người lạ
   (`recipient_is_new = true`, cụm loại trừ "chỉ áp với người quen" KHÔNG được áp). Kèm số khi người nhận quen.

Embedding thật (cache file bench/.cache + seed), chỉ tốn request cho câu chưa có. Ngưỡng theo `config.py`.
Kết quả: bench/results/benign_fp_<thời điểm>.{md,json}.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import math
from datetime import datetime, timezone

import _common

from app.config import SEMANTIC_THRESHOLD
from app.core.assembler import assemble_rule
from app.core.layer1 import layer1_explain, semantic_phrases
from app.core.preprocess import norm_match
from app.core.regression import load_benign_corpus, run_regression
from app.core.rule_edit import suggest_fixes
from app.core.semantic import EmbeddingError, GeminiEmbedder, NpzEmbeddingCache, init_matcher
from app.core.validator import validate_llm_output
from app.schemas.gateway import DerivedTx
from app.schemas.rule import RelayRuleDraft

DEV_COMPILED = _common.BENCH / "dev_compiled"
EVAL_PATH = _common.BENCH / "data" / "benign_eval.json"
RESULTS = _common.BENCH / "results"
HUNG_NOTE = "xac thuc ho so cap nhat thue HKD"
MAX_ROUNDS = 3
Z = 1.96


class CacheOnly:
    """--no-eval: chỉ dùng embedding đã có, không gọi API (thiếu thì luật đó được ghi là bỏ qua)."""

    async def embed_batch(self, texts: list[str]):
        raise EmbeddingError("chỉ dùng cache")


def wilson_upper(x: int, n: int, z: float = Z) -> float:
    if n == 0:
        return 1.0
    p = x / n
    centre = p + z * z / (2 * n)
    margin = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return min(1.0, (centre + margin) / (1 + z * z / n))


def pct(v: float) -> str:
    return f"{v * 100:.2f}%"


def tx(note: str, amount: int, *, new: bool) -> DerivedTx:
    return DerivedTx(wallet_id="EVAL", to_account_id="ACC-EVAL", amount_vnd=amount, transfer_note=note,
                     note_norm=norm_match(note), recipient_is_new=new, recipient_account_age_days=365, tx_count_10m=0,
                     is_verified_biller=False, is_known_contact=False, account_compromise_flag=False)


async def count_flags(m, rule, samples, vecs) -> tuple[int, int, list[str]]:
    anchors = await m.prepare_anchors(semantic_phrases(rule))
    new_hits, known_hits, examples = 0, 0, []
    for s, v in zip(samples, vecs):
        if layer1_explain(rule, tx(s["transfer_note"], s["amount_vnd"], new=True), anchors, note_vec=v).matched:
            new_hits += 1
            examples.append(s["transfer_note"])
        if layer1_explain(rule, tx(s["transfer_note"], s["amount_vnd"], new=False), anchors, note_vec=v).matched:
            known_hits += 1
    return new_hits, known_hits, examples


async def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-eval", action="store_true", help="bỏ tập đánh giá (khi hết quota embedding)")
    use_eval = not ap.parse_args().no_eval
    _common.load_env()
    embedder = _common.PatientEmbedder(GeminiEmbedder()) if use_eval else CacheOnly()
    m = init_matcher(NpzEmbeddingCache(_common.CACHE_PATH), embedder)
    corpus = load_benign_corpus()
    ev = json.loads(EVAL_PATH.read_text(encoding="utf-8"))["samples"]
    print(f"tập sản phẩm {len(corpus)}, tập đánh giá {len(ev)}: embed (cache)…")
    await m.embed_texts([s["transfer_note"] for s in corpus])
    vecs = await m.embed_texts([s["transfer_note"] for s in ev]) if use_eval else None
    assert vecs is not None or not use_eval, "embedding tập đánh giá lỗi (hết quota? chạy --no-eval)"
    n = len(ev)
    none3 = (None, None, [])

    rows = []
    for f in sorted(DEV_COMPILED.glob("*.json")):
        data = json.loads(f.read_text(encoding="utf-8"))
        v = validate_llm_output(data["compile_raw"])
        if not v.ok:
            rows.append({"case": data["case_id"], "family": data["analysis"]["tactic_family"], "invalid": v.errors})
            continue
        draft: RelayRuleDraft = v.sanitized_draft
        rule = assemble_rule(draft, rule_id=f"RL-{data['case_id']}", version=1, source_incident_id="INC", ttl_hours=24)
        anchors = await m.prepare_anchors(semantic_phrases(rule))
        reg = await run_regression(rule, anchors)
        if reg.degraded:
            rows.append({"case": data["case_id"], "family": data["analysis"]["tactic_family"],
                         "invalid": ["thiếu embedding câu mẫu (chưa đo)"]})
            print(data["case_id"], "bỏ qua: thiếu embedding")
            continue
        before = await count_flags(m, rule, ev, vecs) if use_eval else none3
        first_flagged, rounds, changes, version = reg.benign_flagged, 0, [], 1
        while reg.benign_flagged and rounds < MAX_ROUNDS:
            sug, _ = await suggest_fixes(draft, reg, rule_id=rule.rule_id, version=version,
                                         source_incident_id="INC", ttl_hours=24)
            if not sug:
                break
            rounds += 1
            best = sug[0]
            changes += [f"+{x}" for x in best.added_exclusions] + [f"-{x}" for x in best.removed_anchors]
            draft, reg, version = best.draft, best.regression, version + 1
        final = assemble_rule(draft, rule_id=f"RL-{data['case_id']}-F", version=version, source_incident_id="INC",
                              ttl_hours=24, edited_by_human=rounds > 0)
        after = await count_flags(m, final, ev, vecs) if use_eval else none3
        fa = await m.prepare_anchors(semantic_phrases(final))
        hung = layer1_explain(final, tx(HUNG_NOTE, 1_200_000, new=True), fa,
                              note_vec=await m.note_vector(norm_match(HUNG_NOTE))).matched
        row = {"case": data["case_id"], "family": data["analysis"]["tactic_family"],
               "product_first": first_flagged, "product_after": reg.benign_flagged, "product_n": reg.benign_checked,
               "rounds": rounds, "changes": changes, "variants": f"{reg.variants_triggered}/{reg.variants_checked}",
               "eval_before_new": before[0], "eval_after_new": after[0], "eval_after_known": after[1],
               "eval_after_examples": after[2][:5], "hung": hung, "degraded": reg.degraded}
        rows.append(row)
        print(row["case"], row["family"][:14], f"sp {first_flagged}→{reg.benign_flagged}/{reg.benign_checked}", rounds,
              f"đánh giá {before[0]}→{after[0]}/{n} (quen {after[1]})", row["variants"], "Hùng", hung, changes)

    ok = [r for r in rows if "invalid" not in r]
    ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%MZ")
    if not use_eval:
        write_product_only(rows, ok, len(corpus), ts)
        return
    total_new = sum(r["eval_after_new"] for r in ok)
    total_known = sum(r["eval_after_known"] for r in ok)
    total_before = sum(r["eval_before_new"] for r in ok)
    pairs = len(ok) * n
    worst = max(ok, key=lambda r: r["eval_after_new"])
    lines = [
        f"# Khớp nhầm sau khi sửa luật, trên tập đánh giá riêng ({ts})", "",
        f"- Luật: {len(ok)} luật dev do Gemini biên dịch (`bench/dev_compiled`), ngưỡng ngữ nghĩa {SEMANTIC_THRESHOLD}.",
        f"- Sửa luật: chuyên viên mô phỏng chọn phương án \"Đề xuất\" của `suggest_fixes` (tối đa {MAX_ROUNDS} vòng) "
        f"theo tập sạch của sản phẩm ({len(corpus)} mẫu). Không nhìn tập đánh giá.",
        f"- Tập đánh giá: {n} nội dung chuyển khoản lành tổng hợp, seed khác, không trùng tập sản phẩm "
        "(bỏ dấu, teencode, mã đơn, tên người kiểu ngân hàng tự điền, nội dung rất ngắn, phí dịch vụ hợp lệ).",
        "- Số chính: trường hợp xấu nhất, mọi người nhận là người lạ (cụm loại trừ \"chỉ áp với người quen\" không áp).",
        "- Cận trên: khoảng Wilson 95%. Các cặp (luật, mẫu) không độc lập hoàn toàn vì dùng chung tập mẫu; "
        "số theo từng luật là số nên trích.", "",
        "| | Khớp nhầm | Tỉ lệ | Cận trên 95% |", "|---|---|---|---|",
        f"| Trước khi sửa, gộp {len(ok)} luật | {total_before}/{pairs} | {pct(total_before / pairs)} | "
        f"{pct(wilson_upper(total_before, pairs))} |",
        f"| **Sau khi sửa, gộp {len(ok)} luật (người nhận lạ)** | **{total_new}/{pairs}** | {pct(total_new / pairs)} | "
        f"**{pct(wilson_upper(total_new, pairs))}** |",
        f"| Sau khi sửa, gộp (người nhận quen) | {total_known}/{pairs} | {pct(total_known / pairs)} | "
        f"{pct(wilson_upper(total_known, pairs))} |",
        f"| Luật tệ nhất sau khi sửa ({worst['case']}) | {worst['eval_after_new']}/{n} | "
        f"{pct(worst['eval_after_new'] / n)} | {pct(wilson_upper(worst['eval_after_new'], n))} |", "",
        "| Ca | Thủ đoạn | Tập sản phẩm: lần đầu → sau sửa | Vòng | Thay đổi | Biến thể | Câu demo chú Hùng | "
        "Đánh giá: trước → sau (lạ) / quen | Ví dụ còn nhầm |",
        "|---|---|---|---|---|---|---|---|---|"]
    for r in rows:
        if "invalid" in r:
            lines.append(f"| {r['case']} | {r['family']} | bản nháp không hợp lệ | | | | | | |")
            continue
        lines.append(
            f"| {r['case']} | {r['family']} | {r['product_first']} → {r['product_after']}/{r['product_n']} | "
            f"{r['rounds']} | {', '.join(r['changes']) or '-'} | {r['variants']} | "
            f"{'khớp' if r['hung'] else 'không'} | {r['eval_before_new']} → {r['eval_after_new']}/{n} / "
            f"{r['eval_after_known']} | {'; '.join(r['eval_after_examples']) or '-'} |")
    lines += ["", "Câu demo chú Hùng chỉ có ý nghĩa với luật HKD.",
              f"Tập đánh giá: `bench/data/benign_eval.json` (sinh bởi `bench/gen_benign.py`)."]
    out = RESULTS / f"benign_fp_{ts}.md"
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    (RESULTS / f"benign_fp_{ts}.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1) + "\n",
                                                  encoding="utf-8")
    print("→", out)


def write_product_only(rows: list[dict], ok: list[dict], n_corpus: int, ts: str) -> None:
    first = sum(r["product_first"] for r in ok)
    after = sum(r["product_after"] for r in ok)
    pairs = len(ok) * n_corpus
    hkd = [r for r in ok if r["family"] == "FAKE_HKD_TAX_VERIFICATION"]
    lines = [
        f"# Sửa luật bằng \"Đề xuất cách sửa\" trên tập sạch của sản phẩm ({ts})", "",
        "Chỉ giai đoạn tập sạch của SẢN PHẨM (`--no-eval`): chưa đo trên tập đánh giá riêng (hết quota embedding).",
        "Số \"sau sửa\" ở đây là số trên chính tập dùng để sửa, nên **không** dùng làm tỉ lệ khớp nhầm cho slide.", "",
        f"- {len(ok)} luật dev do Gemini biên dịch, tập sạch {n_corpus} mẫu (gồm 1.000 mẫu lộn xộn).",
        f"- Cặp (luật, mẫu) khớp nhầm lần đầu: {first}/{pairs}; sau khi chọn phương án \"Đề xuất\": {after}/{pairs}.",
        f"- Luật hết khớp nhầm: {sum(r['product_after'] == 0 for r in ok)}/{len(ok)}; "
        f"số vòng: {', '.join(str(r['rounds']) for r in ok)}.",
        f"- Câu demo chú Hùng còn khớp sau khi sửa (luật HKD): {sum(r['hung'] for r in hkd)}/{len(hkd)}.", "",
        "| Ca | Thủ đoạn | Lần đầu → sau sửa | Vòng | Thay đổi | Biến thể | Câu demo chú Hùng |", "|---|---|---|---|---|---|---|"]
    for r in rows:
        if "invalid" in r:
            lines.append(f"| {r['case']} | {r['family']} | bỏ qua: {'; '.join(r['invalid'])[:80]} | | | | |")
            continue
        lines.append(f"| {r['case']} | {r['family']} | {r['product_first']} → {r['product_after']}/{r['product_n']} | "
                     f"{r['rounds']} | {', '.join(r['changes']) or '-'} | {r['variants']} | "
                     f"{'khớp' if r['hung'] else 'không'} |")
    out = RESULTS / f"fix_product_{ts}.md"
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    (RESULTS / f"fix_product_{ts}.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1) + "\n",
                                                   encoding="utf-8")
    print("→", out)


if __name__ == "__main__":
    asyncio.run(main())
