"""Tín hiệu dòng tiền hội tụ phía người nhận (SPEC §7.3b). Tất định, không gọi AI, không bao giờ tự chặn.

Nội dung chuyển khoản do kẻ gian kiểm soát (dặn để trống, ghi "tien hang"); tài khoản nhận thì không: mỗi đợt lừa
phải dồn tiền của nhiều nạn nhân về một số ít tài khoản. Với tài khoản nhận `R`, trong cửa sổ `INFLOW_WINDOW_HOURS`:

- **Bằng chứng**: (E1) một giao dịch tới `R` mà người gửi đã tự chọn phương án khớp thủ đoạn của một luật; hoặc
  (E2) một giao dịch tới `R` từ ví đang được khoanh vùng vì bị thao túng (nạn nhân đã báo cáo).
  Khi INFLOW_RECIPIENT_EVIDENCE bật, thêm (E3) câu hỏi phát vì nội dung khớp luật, bất kể câu trả lời, và
  (E4) giao dịch trước khi chủ ví được khoanh vùng do báo cáo bị thao túng. Câu hỏi hội tụ không tự tạo E3.
- **Người gửi lần đầu**: các ví đã chuyển tới `R` trong cửa sổ mà trước đó chưa từng chuyển tới `R` và `R` không
  nằm trong danh bạ của ví (tính cả người đang gửi).

Kích hoạt khi người đang gửi là người gửi lần đầu, có bằng chứng, và có ≥ `INFLOW_MIN_FIRST_TIME_SENDERS` người gửi
lần đầu (một ví không tự kích hoạt cho người khác được). Ngoại lệ: chính người gửi đã tự chọn phương án khớp thủ
đoạn với `R` (E1 của chính mình) thì gửi lại tới `R` vẫn bị hỏi.

Hệ quả (trong `gateway.evaluate`): có luật liên kết đang hiệu lực thì phát câu hỏi của luật đó (lý do
`INFLOW_CONVERGENCE`, câu trả lời đi qua StagePolicy như thường); không có thì chỉ nâng sàn lên `HOLD_15M`.
Người nhận quen, biller đã xác minh không bao giờ bị ảnh hưởng (gateway chỉ gọi khi `recipient_is_new`).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta

from sqlmodel import Session, select

from app import config
from app.core.stage_policy import LIVE_STAGES
from app.models import Challenge, ContainmentPolicy, Incident, RelayRuleRow, RuleEvent, Transaction, Wallet, utcnow


@dataclass
class InflowSignal:
    evidence_tx_ids: list[str]
    first_time_senders: int
    linked_rule_id: str | None            # luật đang hiệu lực gắn với bằng chứng; E4 nối qua báo cáo nguồn


def _late_report_evidence(s: Session, workspace_id: str, txs: list[Transaction]) -> list[tuple[Transaction, str | None]]:
    """Gắn lệnh chuyển trước đó với lần kích hoạt khoanh vùng do báo cáo, trong cùng workspace."""
    wallet_ids = {tx.wallet_id for tx in txs}
    policies = s.exec(select(ContainmentPolicy).where(
        ContainmentPolicy.workspace_id == workspace_id, ContainmentPolicy.wallet_id.in_(wallet_ids),
        ContainmentPolicy.mode == "MANIPULATION", ContainmentPolicy.active == True)).all()  # noqa: E712
    if not policies:
        return []
    incident_ids = {policy.incident_id for policy in policies}
    reports = {report.id: report for report in s.exec(select(Incident).where(
        Incident.workspace_id == workspace_id, Incident.id.in_(incident_ids))).all()}
    rules = s.exec(select(RelayRuleRow).where(
        RelayRuleRow.workspace_id == workspace_id, RelayRuleRow.source_incident_id.in_(incident_ids),
        RelayRuleRow.stage.in_(LIVE_STAGES)).order_by(RelayRuleRow.activated_at.desc(), RelayRuleRow.created_at.desc())).all()
    now = utcnow()
    linked: dict[str, str] = {}
    for row in rules:
        if row.rule_json and (row.expires_at is None or row.expires_at > now):
            linked.setdefault(row.source_incident_id, row.id)
    evidence = []
    for tx in txs:
        for policy in policies:
            report = reports.get(policy.incident_id)
            if (policy.wallet_id == tx.wallet_id and policy.created_at >= tx.created_at
                    and report is not None and report.protected_wallet_id == tx.wallet_id):
                evidence.append((tx, linked.get(report.id)))
    return evidence


def inflow_signal(s: Session, workspace_id: str, to_account_id: str, sender_wallet_id: str) -> InflowSignal | None:
    """Gọi khi người gửi hiện tại là người gửi lần đầu tới `to_account_id`. None nếu không đủ điều kiện."""
    if not config.INFLOW_SIGNAL:
        return None
    since = utcnow() - timedelta(hours=config.INFLOW_WINDOW_HOURS)
    txs = s.exec(select(Transaction).where(
        Transaction.workspace_id == workspace_id, Transaction.to_account_id == to_account_id,
        Transaction.created_at >= since)).all()
    if not txs:
        return None

    by_tx = {t.id: t for t in txs}
    challenges = s.exec(select(Challenge).where(Challenge.workspace_id == workspace_id,
                                                Challenge.tx_id.in_(list(by_tx)))).all()
    matched_questions = {ch.id for ch in challenges if "RULE_MATCH" in (by_tx[ch.tx_id].reason_codes or [])}
    if config.INFLOW_RECIPIENT_EVIDENCE:
        # Trước nâng cấp, submit làm mất reason phát câu hỏi. Chỉ khôi phục từ audit cùng tx/challenge/luật.
        legacy = {ch.id: ch for ch in challenges if ch.answered_outcome != "TACTIC_MATCH"
                  and not any(reason in ("RULE_MATCH", "INFLOW_CONVERGENCE")
                              for reason in (by_tx[ch.tx_id].reason_codes or []))}
        if legacy:
            events = s.exec(select(RuleEvent).where(
                RuleEvent.workspace_id == workspace_id, RuleEvent.event == "CHALLENGE_ISSUED",
                RuleEvent.rule_id.in_({ch.rule_id for ch in legacy.values()}), RuleEvent.created_at >= since)).all()
            for event in events:
                payload = event.payload or {}
                ch = legacy.get(payload.get("challenge_id"))
                if (ch is not None and event.rule_id == ch.rule_id and payload.get("tx_id") == ch.tx_id
                        and payload.get("via") == "RULE_MATCH"):
                    matched_questions.add(ch.id)
    evidence: list[tuple[Transaction, str | None]] = []
    for ch in challenges:
        if ch.answered_outcome == "TACTIC_MATCH":                                   # E1
            evidence.append((by_tx[ch.tx_id], ch.rule_id))
        elif config.INFLOW_RECIPIENT_EVIDENCE and ch.id in matched_questions:
            evidence.append((by_tx[ch.tx_id], ch.rule_id))                           # E3: không phụ thuộc câu trả lời
    e1_ids = {t.id for t, _ in evidence}
    evidence += [(t, None) for t in txs                                             # E2
                 if t.id not in e1_ids and "CONTAINMENT_MANIPULATION" in (t.reason_codes or [])]
    if config.INFLOW_RECIPIENT_EVIDENCE:
        evidence += _late_report_evidence(s, workspace_id, txs)                     # E4: báo cáo sau lệnh chuyển
    if not evidence:
        return None

    senders = {sender_wallet_id}
    for wid in {t.wallet_id for t in txs} - {sender_wallet_id}:
        wallet = s.get(Wallet, (workspace_id, wid))
        if wallet is None or to_account_id in (wallet.known_contacts or []):
            continue
        earlier = s.exec(select(Transaction.id).where(
            Transaction.workspace_id == workspace_id, Transaction.wallet_id == wid,
            Transaction.to_account_id == to_account_id, Transaction.created_at < since)).first()
        if earlier is None:
            senders.add(wid)
    self_admitted = any(ch.answered_outcome == "TACTIC_MATCH" and by_tx[ch.tx_id].wallet_id == sender_wallet_id
                        for ch in challenges)
    if len(senders) < config.INFLOW_MIN_FIRST_TIME_SENDERS and not self_admitted:
        return None

    evidence.sort(key=lambda x: x[0].created_at, reverse=True)
    linked = None
    for _, rid in evidence:
        row = s.get(RelayRuleRow, rid) if rid else None
        if (row is not None and row.stage in LIVE_STAGES and row.rule_json and row.workspace_id == workspace_id
                and (row.expires_at is None or row.expires_at > utcnow())):
            linked = row.id
            break
    return InflowSignal(list(dict.fromkeys(t.id for t, _ in evidence)), len(senders), linked)
