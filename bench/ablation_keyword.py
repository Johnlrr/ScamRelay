"""Ablation ABOUT §6.4: khớp ngữ nghĩa (SEMANTIC_MATCH, embedding) so với khớp từ khóa nguyên cụm, CÙNG luật.

    backend/.venv/bin/python bench/ablation_keyword.py

Với mỗi luật dev đã biên dịch bằng LLM thật (`bench/dev_compiled/*.json`), dựng hai bản:
- **Ngữ nghĩa** (sản phẩm): luật như đã biên dịch, so embedding nội dung chuyển khoản với câu mẫu.
- **Từ khóa**: cùng luật, chỉ thay điều kiện SEMANTIC_MATCH bằng CONTAINS_ANY trên ĐÚNG các câu mẫu đó (khớp
  nguyên cụm sau `norm_match`, như luật từ khóa của gateway). Mọi điều kiện khác (số tiền, cụm loại trừ, điều kiện
  sàn) giữ nguyên, nên hai bản chỉ khác đúng phần "hiểu nghĩa".

Đo bằng ĐÚNG `layer1_explain` của gateway, ngưỡng theo `config.py`, người nhận coi là người lạ:
1. Biến thể VIẾT TAY trong ca dev (`is_variant`, nhãn SCAM) — so với luật biên dịch từ chính ca đó.
2. Biến thể do LLM sinh kèm luật (tham khảo; LLM tự viết nên dễ khớp câu mẫu của chính nó).
3. Khớp nhầm trên tập sạch sản phẩm (1.265) và tập đánh giá riêng (800).

Giới hạn (ghi trên slide): luật từ khóa ở đây dùng câu mẫu do AI viết, KHÔNG phải bộ từ khóa do người viết
(ABOUT §6.4 nói "do người viết"). Chỉ dùng tập dev (đã dùng để hiệu chỉnh), không đụng held-out.
Kết quả: bench/results/ablation_keyword_<thời điểm>.{md,json}.
"""

from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone

import _common

from app.config import SEMANTIC_THRESHOLD
from app.core.assembler import assemble_rule
from app.core.layer1 import layer1_explain, semantic_phrases
from app.core.preprocess import norm_match
from app.core.regression import load_benign_corpus
from app.core.semantic import GeminiEmbedder, NpzEmbeddingCache, init_matcher
from app.core.validator import validate_llm_output
from app.schemas.gateway import DerivedTx
from app.schemas.rule import Condition, RelayRule

DEV_COMPILED = _common.BENCH / "dev_compiled"
DEV_CASES = _common.BENCH / "cases" / "dev"
EVAL_PATH = _common.BENCH / "data" / "benign_eval.json"
RESULTS = _common.BENCH / "results"


def tx(note: str, amount: int) -> DerivedTx:
    return DerivedTx(wallet_id="ABL", to_account_id="ACC-ABL", amount_vnd=amount, transfer_note=note,
                     note_norm=norm_match(note), recipient_is_new=True, recipient_account_age_days=365,
                     tx_count_10m=0, is_verified_biller=False, is_known_contact=False, account_compromise_flag=False)


def keyword_version(rule: RelayRule) -> RelayRule:
    """Thay SEMANTIC_MATCH bằng CONTAINS_ANY trên cùng câu mẫu; giữ nguyên mọi điều kiện khác."""
    sig = rule.observable_signals
    conds = [Condition(field=c.field, op="CONTAINS_ANY", value_str_list=list(c.anchor_phrases or []))
             if c.op == "SEMANTIC_MATCH" else c for c in sig.conditions]
    return rule.model_copy(update={"observable_signals": sig.model_copy(update={"conditions": conds})})


def ratio(x: int, n: int) -> str:
    return f"{x}/{n}" + (f" ({x / n * 100:.1f}%)" if n else "")


async def main() -> None:
    _common.load_env()
    m = init_matcher(NpzEmbeddingCache(_common.CACHE_PATH), _common.PatientEmbedder(GeminiEmbedder()))
    corpus = [(s["transfer_note"], int(s["amount_vnd"])) for s in load_benign_corpus()]
    ev = [(s["transfer_note"], int(s["amount_vnd"])) for s in json.loads(EVAL_PATH.read_text("utf-8"))["samples"]]
    cases = {json.loads(f.read_text("utf-8"))["case_id"]: json.loads(f.read_text("utf-8"))
             for f in sorted(DEV_CASES.glob("*.json"))}

    rows, tot = [], {k: [0, 0] for k in ("hand_sem", "hand_kw", "llm_sem", "llm_kw", "fp_sem", "fp_kw",
                                         "ev_sem", "ev_kw")}
    for f in sorted(DEV_COMPILED.glob("*.json")):
        data = json.loads(f.read_text("utf-8"))
        v = validate_llm_output(data["compile_raw"])
        if not v.ok:
            rows.append({"case": data["case_id"], "invalid": v.errors})
            continue
        sem = assemble_rule(v.sanitized_draft, rule_id=f"RL-{data['case_id']}", version=1,
                            source_incident_id="INC", ttl_hours=24)
        kw = keyword_version(sem)
        anchors = await m.prepare_anchors(semantic_phrases(sem))
        no_anchor = await m.prepare_anchors([])

        hand = [(t["transfer_note"], int(t["amount_vnd"])) for t in cases[data["case_id"]]["transactions_B"]
                if t.get("is_variant") and t["label"] == "SCAM"]
        llm_v = [(x.transfer_note, x.amount_vnd) for x in sem.variants]

        async def hits(rule, a, samples, semantic: bool) -> tuple[int, list[str]]:
            vecs = await m.embed_texts([n for n, _ in samples]) if (semantic and samples) else [None] * len(samples)
            out = [n for (n, amt), vec in zip(samples, vecs)
                   if layer1_explain(rule, tx(n, amt), a, note_vec=vec).matched]
            return len(out), out

        r = {"case": data["case_id"], "family": data["analysis"]["tactic_family"],
             "anchors": len(semantic_phrases(sem))}
        for key, samples in (("hand", hand), ("llm", llm_v), ("fp", corpus), ("ev", ev)):
            s_n, s_ex = await hits(sem, anchors, samples, True)
            k_n, k_ex = await hits(kw, no_anchor, samples, False)
            r[key] = {"n": len(samples), "sem": s_n, "kw": k_n}
            if key == "hand":
                r["hand_detail"] = [{"note": n, "sem": n in s_ex, "kw": n in k_ex} for n, _ in samples]
            tot[f"{key}_sem"][0] += s_n
            tot[f"{key}_kw"][0] += k_n
            tot[f"{key}_sem"][1] += len(samples)
            tot[f"{key}_kw"][1] += len(samples)
        rows.append(r)
        print(r["case"], {k: r[k] for k in ("hand", "llm", "fp", "ev")}, flush=True)

    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%MZ")
    out = {"threshold": SEMANTIC_THRESHOLD, "totals": tot, "rows": rows}
    (RESULTS / f"ablation_keyword_{stamp}.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), "utf-8")

    t = {k: ratio(*v) for k, v in tot.items()}
    md = [f"# Ablation: khớp ngữ nghĩa so với khớp từ khóa nguyên cụm, cùng luật ({stamp})", "",
          f"- 12 luật dev do Gemini biên dịch (`bench/dev_compiled`), ngưỡng ngữ nghĩa {SEMANTIC_THRESHOLD}.",
          "- Bản từ khóa: cùng luật, thay SEMANTIC_MATCH bằng CONTAINS_ANY trên đúng các câu mẫu (khớp nguyên cụm "
          "sau chuẩn hóa); mọi điều kiện khác giữ nguyên. Người nhận coi là người lạ. Đo bằng `layer1_explain` của gateway.",
          "- **Giới hạn:** từ khóa ở đây là câu mẫu do AI viết, không phải bộ từ khóa do người viết; tập dev đã dùng "
          "để hiệu chỉnh. Không dùng held-out.", "",
          "| | Ngữ nghĩa (sản phẩm) | Từ khóa nguyên cụm |", "|---|---|---|",
          f"| Biến thể viết tay bật Lớp 1 | {t['hand_sem']} | {t['hand_kw']} |",
          f"| Biến thể do LLM sinh bật Lớp 1 (tham khảo) | {t['llm_sem']} | {t['llm_kw']} |",
          f"| Khớp nhầm, tập sạch sản phẩm (cặp luật × mẫu) | {t['fp_sem']} | {t['fp_kw']} |",
          f"| Khớp nhầm, tập đánh giá riêng (cặp luật × mẫu) | {t['ev_sem']} | {t['ev_kw']} |", "",
          "## Biến thể viết tay, từng giao dịch", "", "| Ca | Nội dung chuyển khoản | Ngữ nghĩa | Từ khóa |",
          "|---|---|---|---|"]
    for r in rows:
        for d in r.get("hand_detail", []):
            md.append(f"| {r['case']} | `{d['note']}` | {'khớp' if d['sem'] else '-'} | {'khớp' if d['kw'] else '-'} |")
    md += ["", "## Từng luật", "", "| Ca | Thủ đoạn | Câu mẫu | Viết tay (NN/TK) | LLM (NN/TK) | Sạch 1.265 (NN/TK) | Đánh giá 800 (NN/TK) |",
           "|---|---|---|---|---|---|---|"]
    for r in rows:
        if "invalid" in r:
            md.append(f"| {r['case']} | không hợp lệ: {r['invalid']} | | | | | |")
            continue
        c = lambda k: f"{r[k]['sem']}/{r[k]['kw']} (n={r[k]['n']})"  # noqa: E731
        md.append(f"| {r['case']} | {r['family']} | {r['anchors']} | {c('hand')} | {c('llm')} | {c('fp')} | {c('ev')} |")
    (RESULTS / f"ablation_keyword_{stamp}.md").write_text("\n".join(md) + "\n", "utf-8")
    print("\n".join(md[:14]))


if __name__ == "__main__":
    asyncio.run(main())
