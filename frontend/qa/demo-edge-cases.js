async (page) => {
  await page.setViewportSize({ width: 1365, height: 900 });
  const openTools = async () => {
    const tools = page.locator('.demo-tools');
    await tools.waitFor();
    if (!await tools.evaluate((node) => node.open)) await tools.locator('summary').click();
  };
  const check = (value, message) => { if (!value) throw new Error(message); };
  const api = (path, body) => page.evaluate(async ({ path, body }) => {
    const session = JSON.parse(sessionStorage.getItem('scamrelay-demo-session'));
    const response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error('Local fixture API: ' + response.status);
    return response.json();
  }, { path, body });
  const rulesBefore = await api('/v1/fraudops/rules');
  await page.reload();
  await page.getByRole('heading', { name: 'FraudOps', exact: true }).waitFor();
  await openTools();
  check(await page.getByRole('region', { name: 'Demo có hướng dẫn' }).count() === 0, 'Reload retained guide');
  check((await api('/v1/fraudops/rules')).length === rulesBefore.length, 'Reload reset workspace');
  const firstRule = rulesBefore[0].rule_id;
  await page.locator('.ops-sidebar button').filter({ hasText: firstRule }).click();
  const stats = page.getByRole('region', { name: 'Sau khi bật', exact: true });
  await stats.locator('dd').first().waitFor();
  const expected = await api('/v1/fraudops/rules/' + firstRule + '/stats');
  const expectedValues = [expected.asked, expected.answered.TACTIC_MATCH, expected.answered.BENIGN, expected.answered.UNCLEAR, expected.fp_reports];
  for (let index = 0; index < expectedValues.length; index++) {
    check(await stats.locator('dd').nth(index).innerText() === String(expectedValues[index]), 'Stats mismatch at ' + index);
  }
  // Luật thứ hai dùng cùng tình huống công khai; toàn bộ xử lý đi qua backend local dự phòng.
  const incident = await api('/v1/incidents/analyze', { text: 'Có người tự xưng cán bộ thuế yêu cầu đóng 1,8 triệu phí xác minh hộ kinh doanh.', is_proxy: false, consent_handoff: true });
  let secondRule = await api('/v1/fraudops/rules/compile', { incident_id: incident.incident_id });
  secondRule.draft.conditions.push({ field: 'transfer_note', op: 'NOT_CONTAINS_ANY', value_str_list: ['dịch vụ kế toán'] });
  secondRule = await page.evaluate(async (rule) => {
    const session = JSON.parse(sessionStorage.getItem('scamrelay-demo-session'));
    const response = await fetch('/v1/fraudops/rules/' + rule.rule_id + '/draft', {
      method: 'PUT', headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(rule.draft),
    });
    if (!response.ok) throw new Error('Fixture save failed');
    return response.json();
  }, secondRule);
  await api('/v1/fraudops/rules/' + secondRule.rule_id + '/regression-test', {});
  await api('/v1/fraudops/rules/' + secondRule.rule_id + '/approve', { stage: 'ASK_ONLY', ttl_hours: 24 });
  await page.locator('.ops-sidebar').getByRole('button', { name: 'Làm mới', exact: true }).click();
  await page.locator('.ops-sidebar button').filter({ hasText: secondRule.rule_id }).waitFor();

  let releaseOld;
  let oldStarted;
  const oldGate = new Promise((resolve) => { releaseOld = resolve; });
  const oldRequest = new Promise((resolve) => { oldStarted = resolve; });
  const oldPattern = '**/rules/' + firstRule + '/stats';
  await page.route(oldPattern, async (route) => {
    oldStarted(); await oldGate;
    await route.fulfill({ json: { ...expected, asked: 999 } });
  });
  await stats.getByRole('button', { name: 'Làm mới', exact: true }).click();
  await oldRequest;
  check(await stats.getByText('Đang tải thống kê…', { exact: true }).isVisible(), 'Missing loading state');
  await page.locator('.ops-sidebar button').filter({ hasText: secondRule.rule_id }).click();
  await stats.getByText('Chưa có sự kiện cho luật này.', { exact: false }).waitFor();
  releaseOld();
  await page.waitForResponse((response) => response.url().endsWith('/' + firstRule + '/stats'));
  check(await stats.locator('dd').first().innerText() === '0', 'Late old stats leaked into new rule');
  await page.unroute(oldPattern);

  const secondPattern = '**/rules/' + secondRule.rule_id + '/stats';
  await page.route(secondPattern, (route) => route.fulfill({ status: 503, json: { error: { code: 'LOCAL_TEST', message_vi: 'Không tải được thống kê. Hãy thử lại.' } } }));
  await stats.getByRole('button', { name: 'Làm mới', exact: true }).click();
  await stats.getByRole('button', { name: 'Thử lại thống kê', exact: true }).waitFor();
  check(await stats.locator('dd').count() === 0, 'Error retained misleading old counts');
  await page.unroute(secondPattern);
  await stats.getByRole('button', { name: 'Thử lại thống kê', exact: true }).click();
  await stats.getByText('Chưa có sự kiện cho luật này.', { exact: false }).waitFor();
  const secondStats = await api('/v1/fraudops/rules/' + secondRule.rule_id + '/stats');
  let statsRequests = 0;
  let approvals = 0;
  page.on('request', (request) => { if (request.url().endsWith('/approve')) approvals++; });
  await page.route(secondPattern, (route) => {
    statsRequests++;
    return route.fulfill({ json: { ...secondStats, asked: 2, answered: { TACTIC_MATCH: 2, BENIGN: 0, UNCLEAR: 0 }, suggest_upgrade: true, suggest_upgrade_reason_vi: 'Có hai tín hiệu để chuyên viên cân nhắc.' } });
  });
  await stats.getByRole('button', { name: 'Làm mới', exact: true }).click();
  await stats.getByText(/Có hai tín hiệu/).waitFor();
  check(approvals === 0, 'Suggestion auto-approved rule');
  let focusResponse = page.waitForResponse((response) => response.url().endsWith('/' + secondRule.rule_id + '/stats'));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await focusResponse;
  let visibleResponse = page.waitForResponse((response) => response.url().endsWith('/' + secondRule.rule_id + '/stats'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await visibleResponse;
  check(statsRequests >= 3, 'Returning to tab did not refresh');
  const reopenResponse = page.waitForResponse((response) => response.url().endsWith('/' + secondRule.rule_id + '/stats'));
  await page.locator('.ops-sidebar button').filter({ hasText: secondRule.rule_id }).click();
  await reopenResponse;
  check(statsRequests >= 4, 'Reopening the same rule did not refresh');
  await page.unroute(secondPattern);

  // Kích thước, focus bàn phím và thanh bước không che thao tác.
  const viewports = [];
  for (const width of [320, 390, 768, 1365]) {
    await page.setViewportSize({ width, height: 900 });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal overflow at ' + width);
    await stats.getByRole('button', { name: 'Làm mới', exact: true }).focus();
    await page.keyboard.press('Tab');
    check(await page.evaluate(() => document.activeElement !== document.body), 'Keyboard focus lost at ' + width);
    await page.screenshot({ path: 'output/playwright/stats-' + width + '.png', fullPage: true });
    viewports.push(width);
  }
  await page.setViewportSize({ width: 1365, height: 900 });

  const resetPattern = '**/v1/demo/reset';
  await page.route(resetPattern, (route) => route.fulfill({ status: 503, json: { error: { code: 'LOCAL_TEST', message_vi: 'Chưa đặt lại được. Hãy thử lại.' } } }));
  await page.getByRole('button', { name: 'Bắt đầu demo có hướng dẫn', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận đặt lại', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'Chưa đặt lại được' }).waitFor();
  check(await page.getByRole('region', { name: 'Demo có hướng dẫn' }).count() === 0, 'Guide started after reset failure');
  await page.unroute(resetPattern);
  const start = async () => {
    await openTools();
    await page.getByRole('button', { name: 'Bắt đầu demo có hướng dẫn', exact: true }).click();
    await page.getByRole('button', { name: 'Xác nhận đặt lại', exact: true }).click();
    await page.getByRole('textbox', { name: 'Đoạn chat hoặc mô tả' }).waitFor();
  };
  await start();
  const guide = page.getByRole('region', { name: 'Demo có hướng dẫn' });
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Gửi để kiểm tra', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'Không kết nối' }).waitFor();
  check(await guide.getByRole('button', { name: 'Trước khi có luật', exact: true }).isDisabled(), 'Network failure advanced step');
  check((await page.getByRole('textbox', { name: 'Đoạn chat hoặc mô tả' }).inputValue()).includes('1,8 triệu'), 'Network failure lost input');
  await page.context().setOffline(false);
  let sendCount = 0;
  let releaseSend;
  let sendStarted;
  const sendGate = new Promise((resolve) => { releaseSend = resolve; });
  const sendRequest = new Promise((resolve) => { sendStarted = resolve; });
  await page.route('**/v1/incidents/analyze', async (route) => { sendCount++; sendStarted(); await sendGate; await route.continue(); });
  await page.getByRole('button', { name: 'Gửi để kiểm tra', exact: true }).evaluate((button) => { button.click(); button.click(); });
  await sendRequest;
  check(await guide.getByRole('button', { name: 'Mở bước hiện tại', exact: true }).isDisabled(), 'Navigation enabled during submission');
  await page.getByRole('link', { name: 'Ví sandbox', exact: true }).click();
  check(new URL(page.url()).pathname === '/help', 'Pending request allowed navigation');
  releaseSend();
  await page.getByRole('heading', { name: 'Việc nên làm ngay' }).waitFor();
  check(sendCount === 1, 'Duplicate report submitted');
  check(await guide.getByRole('button', { name: 'Trước khi có luật', exact: true }).isDisabled(), 'Declining sharing advanced step');
  await page.unroute('**/v1/incidents/analyze');
  const share = page.locator('form').filter({ has: page.getByRole('button', { name: 'Gửi báo cáo vào workspace', exact: true }) });
  await share.getByRole('checkbox').check();
  await share.getByRole('button').click();
  await guide.getByRole('button', { name: 'Tiếp tục: Trước khi có luật', exact: true }).waitFor();

  for (const width of [320, 390, 768, 1365]) {
    await page.setViewportSize({ width, height: 900 });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Guide overflow at ' + width);
    const current = guide.locator('[aria-current="step"]');
    check(await current.isVisible(), 'Current step hidden at ' + width);
    await guide.getByRole('button', { name: 'Tiếp tục: Trước khi có luật', exact: true }).focus();
    check(await page.evaluate(() => document.activeElement?.matches('.demo-guide button')), 'Guide keyboard focus missing');
    await page.screenshot({ path: 'output/playwright/guide-' + width + '.png', fullPage: true });
  }
  await page.setViewportSize({ width: 1365, height: 900 });
  await page.getByRole('button', { name: 'Đặt lại demo', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận đặt lại', exact: true }).click();
  await page.getByRole('button', { name: 'Bắt đầu demo có hướng dẫn', exact: true }).waitFor();
  check(await guide.count() === 0, 'Reset retained progress');
  await start();
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  check(await guide.count() === 0, 'Logout retained progress');

  await page.getByRole('button', { name: 'Đăng nhập để chia sẻ báo cáo với FraudOps', exact: true }).click();
  await page.getByRole('textbox', { name: 'Tên đăng nhập' }).fill('judge_01');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('local-demo-only');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await start();
  await page.route('**/v1/wallets', (route) => route.fulfill({ status: 401, json: { error: { code: 'INVALID_TOKEN', message_vi: 'Phiên hết hạn.' } } }));
  await page.getByRole('link', { name: 'Ví sandbox', exact: true }).click();
  await page.getByText('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại vào workspace demo.', { exact: true }).waitFor();
  check(await guide.count() === 0, 'Expired session retained progress');
  await page.unroute('**/v1/wallets');
  return { result: 'PASS', checks: ['reload preserves workspace', 'stats match API', 'late response isolation', 'stats retry and empty state', 'focus and visibility refresh', 'upgrade is informational', 'reset failure', 'offline retry', 'duplicate submit', 'sharing refusal', 'pending navigation guard', 'reset clears progress', 'logout clears progress', 'expired session clears progress'], viewports };
}
