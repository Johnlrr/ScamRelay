"""Tín hiệu dòng tiền hội tụ phía người nhận (SPEC §7.3b). Tất định, không gọi AI, không bao giờ tự chặn.

Nội dung chuyển khoản do kẻ gian kiểm soát (dặn để trống, ghi "tien hang"); tài khoản nhận thì không: mỗi đợt lừa
phải dồn tiền của nhiều nạn nhân về một số ít tài khoản. Với tài khoản nhận `R`, trong cửa sổ `INFLOW_WINDOW_HOURS`:

- **Bằng chứng**: (E1) một giao dịch tới `R` mà người gửi đã tự chọn phương án khớp thủ đoạn của một luật; hoặc
  (E2) một giao dịch tới `R` từ ví đang được khoanh vùng vì bị thao túng (nạn nhân đã báo cáo).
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
from app.models import Challenge, RelayRuleRow, Transaction, Wallet, utcnow


@dataclass
class InflowSignal:
    evidence_tx_ids: list[str]
    first_time_senders: int
    linked_rule_id: str | None            # luật đang hiệu lực của bằng chứng E1 gần nhất (nếu có)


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
    evidence: list[tuple[Transaction, str | None]] = []
    for ch in challenges:
        if ch.answered_outcome == "TACTIC_MATCH":                                   # E1
            evidence.append((by_tx[ch.tx_id], ch.rule_id))
    e1_ids = {t.id for t, _ in evidence}
    evidence += [(t, None) for t in txs                                             # E2
                 if t.id not in e1_ids and "CONTAINMENT_MANIPULATION" in (t.reason_codes or [])]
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
    self_admitted = any(t.wallet_id == sender_wallet_id and rid for t, rid in evidence)
    if len(senders) < config.INFLOW_MIN_FIRST_TIME_SENDERS and not self_admitted:
        return None

    evidence.sort(key=lambda x: x[0].created_at, reverse=True)
    linked = None
    for _, rid in evidence:
        row = s.get(RelayRuleRow, rid) if rid else None
        if row is not None and row.stage in LIVE_STAGES and row.rule_json and row.workspace_id == workspace_id:
            linked = row.id
            break
    return InflowSignal([t.id for t, _ in evidence], len(senders), linked)
