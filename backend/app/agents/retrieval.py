"""Truy xuất vụ và luật liên quan (docs/upgrade/01 §4): embedding có cache, lỗi thì trigram. Không gọi LLM."""

from __future__ import annotations

import numpy as np
from sqlmodel import Session, select

from app.core.semantic import get_matcher, trigram_cosine, trigrams
from app.models import Incident, RelayRuleRow
from app.schemas.case import RelatedItem

LIVE_STAGES = ("ASK_ONLY", "ENFORCE_HOLD")
MIN_SCORE = 0.30                    # dưới mức này chỉ giữ khi cùng họ thủ đoạn


def rule_anchors(row: RelayRuleRow) -> list[str]:
    d = row.draft_json or {}
    return [a for c in d.get("conditions", []) for a in (c.get("anchor_phrases") or [])]


def _short(text: str, n: int = 90) -> str:
    text = " ".join(text.split())
    return text if len(text) <= n else text[: n - 1].rstrip() + "…"


async def similarities(query: str, texts: list[str]) -> tuple[list[float], str]:
    if not texts:
        return [], "EMBEDDING"
    m = await get_matcher().embed_texts([query, *texts])
    if m is not None and len(m) == len(texts) + 1 and float(np.linalg.norm(m[0])) > 0:
        q = m[0] / np.linalg.norm(m[0])
        out = []
        for v in m[1:]:
            n = float(np.linalg.norm(v))
            out.append(float(np.clip(v @ q / n, 0.0, 1.0)) if n > 0 else 0.0)
        return out, "EMBEDDING"
    tq = trigrams(query)
    return [trigram_cosine(tq, trigrams(t)) for t in texts], "TRIGRAM"


async def retrieve_related(s: Session, workspace_id: str, query: str, family: str | None, *,
                           exclude_incident_id: str | None = None, k: int = 3) -> list[RelatedItem]:
    """Top k vụ + top k luật, kèm điểm. Chính sự cố hiện tại không nằm trong kho."""
    incs = [i for i in s.exec(select(Incident).where(Incident.workspace_id == workspace_id)).all()
            if i.id != exclude_incident_id and (i.analysis_json or {}).get("tactic_summary_vi")]
    rules = [r for r in s.exec(select(RelayRuleRow).where(RelayRuleRow.workspace_id == workspace_id)).all()
             if rule_anchors(r)]
    texts = [i.analysis_json["tactic_summary_vi"] for i in incs]
    spans: list[tuple[int, int]] = []
    for r in rules:
        a = rule_anchors(r)
        spans.append((len(texts), len(texts) + len(a)))
        texts.extend(a)
    sims, method = await similarities(query, texts)

    def keep(score: float, fam: str) -> bool:
        return score >= MIN_SCORE or (family is not None and fam == family)

    inc_items = [RelatedItem(kind="INCIDENT", id=i.id, title_vi=_short(i.analysis_json["tactic_summary_vi"]),
                             score=round(sims[n], 3),
                             method=method if sims[n] >= MIN_SCORE else "FAMILY")
                 for n, i in enumerate(incs) if keep(sims[n], i.tactic_family)]
    rule_items = []
    for r, (a, b) in zip(rules, spans):
        best = max(sims[a:b]) if b > a else 0.0
        if keep(best, r.tactic_family):
            rule_items.append(RelatedItem(kind="RULE", id=r.id, title_vi=f"Luật {r.id} · {r.tactic_family}",
                                          score=round(best, 3), method=method if best >= MIN_SCORE else "FAMILY",
                                          rule_stage=r.stage))
    inc_items.sort(key=lambda x: -x.score)
    rule_items.sort(key=lambda x: (-(x.rule_stage in LIVE_STAGES), -x.score))
    return inc_items[:k] + rule_items[:k]


def family_of(s: Session, item: RelatedItem) -> str | None:
    if item.kind == "INCIDENT":
        inc = s.get(Incident, item.id)
        return inc.tactic_family if inc else None
    row = s.get(RelayRuleRow, item.id)
    return row.tactic_family if row else None
