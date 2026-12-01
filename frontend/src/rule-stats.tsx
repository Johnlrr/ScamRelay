import { useEffect, useRef, useState } from 'react';
import { dateTime, messageOf, type Schema } from './api';
import { ErrorNotice, Notice, useWorkspace } from './workspace';

export function RuleStatsCard({ ruleId }: { ruleId: string }) {
  const { call } = useWorkspace();
  const callRef = useRef(call);
  callRef.current = call;
  const [data, setData] = useState<Schema<'RuleStats'> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    let sequence = 0;
    async function load() {
      const requestId = ++sequence;
      setLoading(true); setError(''); setData(null);
      try {
        const value = await callRef.current<Schema<'RuleStats'>>('/v1/fraudops/rules/' + encodeURIComponent(ruleId) + '/stats');
        if (active && requestId === sequence && value.rule_id === ruleId) setData(value);
      } catch (cause) {
        if (active && requestId === sequence) setError(messageOf(cause));
      } finally {
        if (active && requestId === sequence) setLoading(false);
      }
    }
    const resume = () => { if (document.visibilityState === 'visible') void load(); };
    void load();
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      active = false;
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [ruleId, refresh]);

  const empty = data && data.asked === 0 && data.shadow_hits === 0 && data.fp_reports === 0
    && Object.values(data.answered).every((value) => value === 0) && !data.last_hit_at;
  return <section className="panel stack rule-stats" aria-labelledby="rule-stats-title" aria-busy={loading}>
    <div className="section-title"><h2 id="rule-stats-title">Sau khi bật</h2>
      <button type="button" className="text-button" disabled={loading} onClick={() => setRefresh((value) => value + 1)}>Làm mới</button></div>
    {loading && <p role="status">Đang tải thống kê…</p>}
    <ErrorNotice error={error} />
    {error && <button type="button" className="button secondary self-start" onClick={() => setRefresh((value) => value + 1)}>Thử lại thống kê</button>}
    {empty && <Notice>Chưa có sự kiện cho luật này. Thử giao dịch trong Ví sandbox rồi làm mới.</Notice>}
    {data && <>
      <dl>
        <div><dt>Số lần hỏi</dt><dd>{data.asked}</dd></div>
        <div><dt>Chọn khớp thủ đoạn</dt><dd>{data.answered.TACTIC_MATCH}</dd></div>
        <div><dt>Chọn mục đích lành</dt><dd>{data.answered.BENIGN}</dd></div>
        <div><dt>Chọn khác</dt><dd>{data.answered.UNCLEAR}</dd></div>
        <div><dt>Báo nhầm</dt><dd>{data.fp_reports}</dd></div>
        <div><dt>Lần khớp gần nhất</dt><dd>{data.last_hit_at ? dateTime(data.last_hit_at) : 'Chưa có'}</dd></div>
      </dl>
      <p className="muted">Lựa chọn khớp thủ đoạn là tín hiệu từ người trả lời. API chưa cung cấp số giao dịch đã chặn.</p>
      {data.suggest_upgrade && <Notice>{data.suggest_upgrade_reason_vi ?? 'Có tín hiệu để chuyên viên cân nhắc nâng giai đoạn.'} Gợi ý này không tự thay đổi giai đoạn luật.</Notice>}
    </>}
  </section>;
}
