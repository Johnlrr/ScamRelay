async (page) => {
  page.setDefaultTimeout(15000);
  const base = new URL(page.url()).origin;
  if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('QA requires the isolated local server');
  const openDetail = async (label) => {
    const trigger = page.getByRole('button', { name: label, exact: true });
    if (await trigger.isVisible().catch(() => false)) await trigger.click();
  };
  const nav = async (name) => {
    const overlay = page.getByRole('dialog');
    if (await page.locator('[role=dialog][data-state=open]').count()) await overlay.getByRole('button', { name: 'Đóng', exact: true }).click();
    await page.locator('[role=dialog]').waitFor({state:'detached'});
    const direct = page.getByRole('link', { name, exact: true });
    if (await direct.isVisible().catch(() => false)) return direct.click();
    await page.getByRole('button', { name: 'Mở điều hướng', exact: true }).click();
    await page.getByRole('dialog').getByRole('link', { name, exact: true }).click();
  };
  const openQueue = async () => {
    if (!await page.locator('.ops-sidebar').isVisible()) await openDetail('Mở hàng đợi và luật');
  };

  await page.setViewportSize({ width: 1365, height: 900 });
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
  await page.goto(base + '/ops');
  await page.reload();
  await page.getByRole('heading', { name: 'FraudOps', exact: true }).waitFor();
  check(await page.locator('.demo-guide').count() === 0, 'Reload retained guide');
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
  await openQueue();
  await page.locator('.ops-sidebar').getByRole('button', { name: 'Làm mới', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', {name:'Đóng',exact:true}).click();
  await page.locator('[role=dialog]').waitFor({state:'detached'});
  check((await api('/v1/fraudops/rules')).some(row => row.rule_id === secondRule.rule_id), 'Refreshed queue missed new rule');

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
  await stats.getByText('Đang tải thống kê…', { exact: true }).waitFor({ state: 'visible' });
  await openQueue();
  await page.locator('.ops-sidebar button').filter({ hasText: secondRule.rule_id }).click();
  await page.locator('[role=dialog]').waitFor({state:'detached'});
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
  await openQueue();
  await page.locator('.ops-sidebar button').filter({ hasText: secondRule.rule_id }).click();
  await page.locator('[role=dialog]').waitFor({state:'detached'});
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
    await page.screenshot({ path: 'frontend/qa/artifacts/stats-' + width + '.png', fullPage: true });
    viewports.push(width);
  }
  await page.setViewportSize({ width: 1365, height: 900 });

  const resetPattern = '**/v1/demo/reset';
  await nav('Demo');
  await page.route(resetPattern, (route) => route.fulfill({ status: 503, json: { error: { code: 'LOCAL_TEST', message_vi: 'Chưa đặt lại được. Hãy thử lại.' } } }));
  await page.getByRole('button', { name: 'Bắt đầu demo', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận đặt lại', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'Chưa đặt lại được' }).waitFor();
  check(await page.locator('.demo-guide').count() === 0, 'Guide started after reset failure');
  check(await page.locator('.reset-panel').isVisible(), 'Reset error discarded confirmation');
  check((await api('/v1/fraudops/rules')).length === 2, 'Failed reset removed records');
  await page.unroute(resetPattern);
  let resetCalls = 0, releaseReset, resetStarted;
  const resetGate = new Promise(resolve => { releaseReset = resolve; });
  const resetReady = new Promise(resolve => { resetStarted = resolve; });
  await page.route(resetPattern, async route => { resetCalls++; resetStarted(); await resetGate; await route.continue(); });
  await page.getByRole('button', { name: 'Xác nhận đặt lại', exact: true }).evaluate(button => { button.click(); button.click(); });
  await resetReady;
  await page.locator('.primary-nav a[href="/wallet"]').evaluate(link => link.click());
  check(new URL(page.url()).pathname === '/demo', 'Reset allowed navigation');
  check(resetCalls === 1, 'Duplicate reset submitted');
  releaseReset();
  await page.waitForURL(base + '/demo/help');
  await page.unroute(resetPattern);
  const start = async () => {
    if (new URL(page.url()).pathname.startsWith('/demo/')) {
      await page.getByRole('button', { name: 'Bắt đầu lại demo', exact: true }).click();
    } else {
      await page.getByRole('button', { name: 'Bắt đầu demo', exact: true }).click();
    }
    await page.getByRole('button', { name: 'Xác nhận đặt lại', exact: true }).click();
    await page.waitForURL(base + '/demo/help');
    await page.getByRole('textbox', { name: 'Đoạn chat hoặc mô tả' }).waitFor();
  };
  await start();
  const guide = page.locator('.demo-guide');
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Kiểm tra nội dung', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'Không kết nối' }).waitFor();
  check(await guide.locator('.demo-steps button').nth(1).isDisabled(), 'Network failure advanced step');
  check((await page.getByRole('textbox', { name: 'Đoạn chat hoặc mô tả' }).inputValue()).includes('1,8 triệu'), 'Network failure lost input');
  await page.context().setOffline(false);
  let sendCount = 0;
  let releaseSend;
  let sendStarted;
  const sendGate = new Promise((resolve) => { releaseSend = resolve; });
  const sendRequest = new Promise((resolve) => { sendStarted = resolve; });
  await page.route('**/v1/incidents/analyze', async (route) => { sendCount++; sendStarted(); await sendGate; await route.continue(); });
  await page.getByRole('button', { name: 'Kiểm tra nội dung', exact: true }).evaluate((button) => { button.click(); button.click(); });
  await sendRequest;
  check(await guide.locator('.demo-steps button:not(:disabled)').count() === 0, 'Navigation enabled during submission');
  await nav('Ví thử nghiệm');
  check(new URL(page.url()).pathname === '/demo/help', 'Pending request allowed navigation');
  releaseSend();
  await page.getByRole('heading', { name: 'Việc nên làm ngay' }).waitFor();
  check(sendCount === 1, 'Duplicate report submitted');
  check(await guide.locator('.demo-steps button').nth(1).isDisabled(), 'Declining sharing advanced step');
  await page.unroute('**/v1/incidents/analyze');
  const share = page.locator('form').filter({ has: page.getByRole('button', { name: 'Gửi báo cáo vào workspace', exact: true }) });
  await share.getByRole('checkbox').check();
  await share.getByRole('button').click();
  await page.getByRole('button', { name: 'Thử giao dịch chú Hùng', exact: true }).waitFor();

  for (const width of [320, 390, 768, 1365]) {
    await page.setViewportSize({ width, height: 900 });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Guide overflow at ' + width);
    check(await guide.locator('#demo-guide-title').isVisible(), 'Current story context hidden at ' + width);
    if (width < 960) await openDetail('Xem 5 bước và hướng dẫn');
    else await page.locator('.demo-outline > summary').click();
    await page.locator('[aria-current="step"]').waitFor({state:'visible'});
    if (width < 960) { await page.getByRole('dialog').getByRole('button',{name:'Đóng',exact:true}).click(); await page.locator('[role=dialog]').waitFor({state:'detached'}); }
    else await page.locator('.demo-outline > summary').click();
    await page.getByRole('button', { name: 'Thử giao dịch chú Hùng', exact: true }).focus();
    check(await page.evaluate(() => document.activeElement?.matches('.demo-next button')), 'Story continuation keyboard focus missing');
    await page.screenshot({ path: 'frontend/qa/artifacts/guide-' + width + '.png', fullPage: true });
  }
  await page.setViewportSize({ width: 1365, height: 900 });
  await page.getByRole('button', { name: 'Bắt đầu lại demo', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận đặt lại', exact: true }).click();
  await page.getByRole('textbox', { name: 'Đoạn chat hoặc mô tả' }).waitFor();
  check(await page.getByRole('button', { name: 'Thử giao dịch chú Hùng', exact: true }).count() === 0, 'Reset retained completion');
  await start();
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  check(await guide.count() === 0, 'Logout retained progress');

  await page.waitForURL(base + '/demo');
  await page.getByRole('textbox', { name: 'Tên đăng nhập' }).fill('judge_01');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('local-demo-only');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await start();
  await page.route('**/v1/wallets', (route) => route.fulfill({ status: 401, json: { error: { code: 'INVALID_TOKEN', message_vi: 'Phiên hết hạn.' } } }));
  await nav('Ví thử nghiệm');
  await page.getByText('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', { exact: true }).waitFor();
  check(await guide.count() === 0, 'Expired session retained progress');
  await page.unroute('**/v1/wallets');
  return { result: 'PASS', checks: ['reload preserves workspace', 'stats match API', 'late response isolation', 'stats retry and empty state', 'focus and visibility refresh', 'upgrade is informational', 'reset failure', 'offline retry', 'duplicate submit', 'sharing refusal', 'pending navigation guard', 'reset clears progress', 'logout clears progress', 'expired session clears progress'], viewports };
}
