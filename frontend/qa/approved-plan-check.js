async (page) => {
  page.setDefaultTimeout(15000);
  const base = new URL(page.url()).origin;
  if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('Local QA only');
  const check = (value, message) => { if (!value) throw new Error(message); };
  const checks = [], layouts = [];
  const api = (path, body, method) => page.evaluate(async ({ path, body, method }) => {
    const session = JSON.parse(sessionStorage.getItem('scamrelay-demo-session'));
    const response = await fetch(path, { method: method ?? (body === undefined ? 'GET' : 'POST'),
      headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (!response.ok) throw new Error('Local fixture request: ' + response.status);
    return response.json();
  }, { path, body, method });
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const capture = name => page.screenshot({ path: 'frontend/qa/artifacts/v2-' + name + '.png', animations: 'disabled' });
  const visibleInViewport = locator => locator.evaluate(node => { const r = node.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; });
  await page.goto(base + '/login?next=%2Fops');
  if (await page.getByRole('textbox', { name: 'Tên đăng nhập' }).isVisible()) {
    await page.getByRole('textbox', { name: 'Tên đăng nhập' }).fill('judge_01');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('local-demo-only');
    await click('Đăng nhập');
  }
  await page.waitForURL(base + '/ops');
  await api('/v1/demo/reset', {});
  await api('/v1/incidents/analyze', { text: 'Có người tự xưng cán bộ thuế yêu cầu đóng 1,8 triệu phí xác minh hộ kinh doanh.', is_proxy: false, consent_handoff: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/ops');
  await page.locator('.ops-sidebar .list-item').first().click();
  const compiled = page.waitForResponse(response => response.url().endsWith('/compile'));
  await click('Biên dịch luật');
  const rule = await (await compiled).json();
  await page.locator('.regression-results').waitFor();
  check(await page.getByRole('button', { name: 'Duyệt luật', exact: true }).isDisabled(), 'Flagged rule approval unlocked');
  await capture('ops-mobile-flagged');
  await page.setViewportSize({ width: 1440, height: 900 });
  await click('Sửa bản nháp');
  const editorBounds = await page.getByRole('textbox', { name: 'Cụm loại trừ', exact: true }).boundingBox();
  const exampleBounds = await page.locator('.example-list').boundingBox();
  check(editorBounds.y + editorBounds.height < 1000 && exampleBounds.y < 900, 'Editor and false positive too far below the first screen');
  const regressionData = (await api('/v1/fraudops/rules/' + rule.rule_id)).regression;
  check(await page.locator('.dot-grid > span').count() === regressionData.benign_checked, 'Matrix dot count is not the response count');
  check(await page.locator('.dot-grid > .is-flagged').count() === regressionData.benign_flagged, 'Matrix flagged count differs from response');
  layouts.push({ screen: 'editor', width: 1440, editorBottom: Math.round(editorBounds.y + editorBounds.height), exampleTop: Math.round(exampleBounds.y) });
  await capture('ops-desktop-flagged');
  await page.getByRole('dialog').getByRole('button', {name:'Đóng', exact:true}).click();
  await page.locator('[role=dialog]').waitFor({state:'detached'});
  await page.setViewportSize({ width: 390, height: 844 });
  await click('Sửa bản nháp');
  let dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Cụm loại trừ', exact: true }).fill('dịch vụ kế toán');
  await page.keyboard.press('Escape');
  await page.locator('[role=dialog]').waitFor({state:'detached'});
  await click('Sửa bản nháp');
  check(await dialog.getByRole('textbox', { name: 'Cụm loại trừ', exact: true }).inputValue() === 'dịch vụ kế toán', 'Closing editor lost draft');
  check(await dialog.locator('.example-list').isVisible(), 'False positive is not next to exclusion editor');
  await dialog.locator('.exclusion-editor').getByRole('button', { name: 'Thêm', exact: true }).click();
  let saves = 0;
  const countSave = request => { if (request.method() === 'PUT' && request.url().endsWith('/draft')) saves++; };
  page.on('request', countSave);
  const regressionPattern = '**/rules/' + rule.rule_id + '/regression-test';
  await page.route(regressionPattern, route => route.fulfill({ status: 503, json: { error: { code: 'LOCAL_TEST', message_vi: 'Kiểm thử chưa hoàn tất. Thử lại bản đã lưu.' } } }));
  await dialog.getByRole('button', { name: 'Lưu và kiểm thử lại', exact: true }).click();
  await dialog.getByRole('alert').waitFor();
  check(saves === 1, 'Combined action did not save exactly once');
  check((await api('/v1/fraudops/rules/' + rule.rule_id)).version === rule.version + 1, 'Wrong saved version');
  await capture('editor-mobile-retry');
  await page.unroute(regressionPattern);
  await dialog.getByRole('button', { name: 'Kiểm thử lại bản đã lưu', exact: true }).click();
  await page.locator('[role=dialog]').waitFor({state:'detached'});
  await page.locator('.metric--success').waitFor();
  check(saves === 1, 'Retry created another draft version');
  page.off('request', countSave);
  checks.push('mobile save then test; retry without extra version', 'editor retains draft and adjacent false positive');
  await page.getByRole('radio', { name: 'Hỏi mục đích', exact: true }).check();
  const approvedResponse = page.waitForResponse(response => response.url().endsWith('/approve'));
  await click('Duyệt luật');
  const approved = await (await approvedResponse).json();
  await page.getByRole('heading', { name: 'Luật phòng vệ đã có hiệu lực', exact: true }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.ops-detail > [role=status]')?.textContent.startsWith('Đang'));
  await page.waitForFunction(() => scrollY === 0);
  check(await visibleInViewport(page.getByRole('link', { name: 'Thử lại giao dịch', exact: true })), 'Activation primary action below first screen');
  check((await page.locator('.activation-clock').innerText()).includes(approved.clock.ai_seconds.toLocaleString('vi-VN', { maximumFractionDigits: 1 })), 'Activation clock is not from response');
  await capture('activation-mobile');
  await page.setViewportSize({ width: 1440, height: 900 });
  await capture('activation-desktop');
  checks.push('activation action in first mobile viewport; response clock');

  await page.goto(base + '/wallet');
  await page.getByRole('combobox', { name: 'Người nhận', exact: true }).selectOption('ACC-OLD-7731');
  await page.getByRole('spinbutton', { name: 'Số tiền (đ)' }).fill('1200000');
  await page.getByRole('textbox', { name: 'Nội dung chuyển khoản', exact: false }).fill('xac thuc ho so cap nhat thue HKD');
  await capture('wallet-form-desktop');
  await click('Kiểm tra và chuyển');
  dialog = page.getByRole('dialog');
  await dialog.waitFor();
  check(await dialog.getByRole('radio').count() === 4 && await dialog.locator('input:checked').count() === 0, 'Challenge choices changed');
  const frameBounds = await page.locator('.wallet-device').boundingBox();
  const dialogBounds = await dialog.boundingBox();
  check(frameBounds.width > 560 && dialogBounds.width <= 560 && Math.abs(dialogBounds.x + dialogBounds.width/2 - 720) < 2, 'Desktop transaction and intervention must fit the financial workspace');
  await dialog.getByRole('radio').nth(2).check();
  await capture('wallet-question-desktop');
  for (const width of [959, 960, 320, 390, 1440]) {
    await page.setViewportSize({ width, height: width >= 960 ? 900 : 844 });
    check(await page.locator('.wallet-form').count() === 1 && await page.locator('.challenge-form').count() === 1, 'Resize duplicated form or challenge');
    check(await dialog.locator('input:checked').count() === 1, 'Resize lost selected purpose');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal overflow: ' + width);
    layouts.push({ screen: 'challenge', width });
    if (width === 390) {
      check(await visibleInViewport(dialog.getByRole('button', { name: 'Xác nhận mục đích', exact: true })), 'Challenge action below first screen');
      await capture('wallet-question-mobile');
    }
  }
  await page.keyboard.press('Escape');
  await page.locator('[role=dialog]').waitFor({state:'detached'});
  check(await page.getByRole('button', { name: 'Mở lại câu hỏi', exact: true }).isVisible(), 'Closing question discarded pending state');
  await click('Mở lại câu hỏi');
  check(await dialog.locator('input:checked').count() === 1, 'Reopening question lost choice');
  await page.route('**/v1/wallets', route => route.fulfill({ status: 503, json: { error: { code: 'LOCAL_TEST', message_vi: 'Không tải được số dư.' } } }));
  const stoppedResponse = page.waitForResponse(response => response.url().endsWith('/submit-challenge'));
  await dialog.getByRole('button', { name: 'Xác nhận mục đích', exact: true }).click();
  const stopped = await (await stoppedResponse).json();
  await page.getByRole('button', { name: 'Làm mới số dư', exact: true }).waitFor();
  check(stopped.decision === 'STOP_AND_EXPLAIN', 'Wrong stop decision');
  check(await page.locator('.balance-proof dd').last().innerText() === 'Chưa cập nhật', 'Balance refresh failure inferred a balance');
  check(await page.locator('.balance-card strong').innerText() === 'Chưa cập nhật', 'Stale current balance looked up to date');
  await page.unroute('**/v1/wallets');
  await click('Làm mới số dư');
  await page.waitForFunction(() => document.querySelector('.balance-proof > div:last-child dd')?.textContent.includes('8.000.000'));
  check((await page.locator('.balance-proof dd').allTextContents()).every(value => value.includes('8.000.000')), 'Stopped transfer changed balance');
  await page.evaluate(() => scrollTo(0, 0));
  check(await visibleInViewport(page.getByRole('button', { name: 'Xem lại giao dịch', exact: true })), 'Desktop result primary action below first screen');
  await page.locator('.wallet-test-tools > summary').click();
  await page.getByRole('checkbox', {name:'So sánh Bộ chấm hành vi và ScamRelay'}).check();
  check(await page.locator('.comparison strong').count() === 2, 'Desktop comparison decisions missing');
  await capture('wallet-result-desktop');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#outcome-title').focus();
  check(await page.evaluate(() => document.activeElement.id === 'outcome-title'), 'Outcome heading cannot receive focus');
  await page.evaluate(() => scrollTo(0, 0));
  check(await visibleInViewport(page.getByRole('button', { name: 'Xem lại giao dịch', exact: true })), 'Result primary action below first screen');
  await capture('wallet-result-mobile');
  await click('Chi tiết biên lai');
  check((await page.getByRole('dialog').innerText()).includes(stopped.receipt_id), 'Receipt not from response');
  await page.getByRole('dialog').getByRole('button', { name: 'Đóng', exact: true }).click();
  await click('Xem so sánh');
  check(await page.getByRole('dialog', { name: 'Cùng một giao dịch', exact: true }).isVisible(), 'Mobile comparison is not a sheet');
  await page.keyboard.press('Escape');
  checks.push('shared form and challenge across breakpoint; desktop frame alignment', 'no preselection; close and reopen preserves pending selection', 'failed balance refresh stays unknown; retry reads server balance', 'receipt and comparison in mobile sheets; result action in first viewport');

  await click('Xem lại giao dịch');
  await page.getByRole('combobox', { name: 'Ví gửi', exact: true }).selectOption('W-THU');
  await page.getByRole('textbox', { name: 'Nội dung chuyển khoản', exact: false }).fill('');
  const thuResponse = page.waitForResponse(response => response.url().endsWith('/evaluate-transfer'));
  await click('Kiểm tra và chuyển');
  const thu = await (await thuResponse).json();
  await dialog.waitFor();
  check(thu.reason_codes.includes('INFLOW_CONVERGENCE') && Boolean(thu.challenge.context_notice_vi), 'Missing actual Thu convergence context');
  check(await dialog.locator('.context-notice').innerText() === thu.challenge.context_notice_vi, 'Server context notice was lost');
  check(await dialog.getByRole('radio').count() === 4 && await dialog.locator('input:checked').count() === 0, 'Thu challenge preselected');
  await capture('wallet-thu-mobile');
  for (const code of ['CHALLENGE_USED', 'CHALLENGE_EXPIRED']) {
    await dialog.getByRole('radio').first().check();
    await page.route('**/v1/gateway/submit-challenge', route => route.fulfill({ status: 409, json: { error: { code, message_vi: 'Câu hỏi không còn hiệu lực. Kiểm tra lại giao dịch.' } } }));
    await dialog.getByRole('button', { name: 'Xác nhận mục đích', exact: true }).click();
    await page.locator('[role=dialog]').waitFor({state:'detached'});
    await page.getByRole('alert').waitFor();
    check(await page.locator('.outcome').count() === 0, 'Terminal challenge error displayed a final decision');
    await page.unroute('**/v1/gateway/submit-challenge');
    if (code === 'CHALLENGE_USED') { await click('Kiểm tra và chuyển'); await dialog.waitFor(); }
  }
  checks.push('Thu empty-note context from server', 'used and expired challenges stay uncommitted');

  // UI contract fixture: first regression already clean. No fake edit is needed.
  await page.goto(base + '/demo');
  await click('Bắt đầu demo'); await click('Xác nhận đặt lại');
  await page.waitForURL(base + '/demo/help');
  await page.getByRole('checkbox', { name: 'Tôi đồng ý chia sẻ', exact: false }).check();
  await click('Kiểm tra nội dung'); await click('Thử giao dịch chú Hùng');
  await click('Kiểm tra và chuyển'); await click('Mở bàn làm việc của Mai');
  await page.route('**/regression-test', async route => {
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({ response, json: { ...data, benign_flagged: 0, flagged_examples: [], flags_by_anchor: {} } });
  });
  let cleanSaves = 0;
  const countCleanSave = request => { if (request.method() === 'PUT' && request.url().endsWith('/draft')) cleanSaves++; };
  page.on('request', countCleanSave);
  await click('Biên dịch luật');
  await click('Xem lại và duyệt luật');
  check(await page.getByRole('button', { name: 'Duyệt luật', exact: true }).isEnabled(), 'First clean regression still requires fake edit');
  check(cleanSaves === 0, 'First clean flow performed an unnecessary edit');
  page.off('request', countCleanSave);
  await page.unroute('**/regression-test');
  checks.push('first clean regression reaches approval without fake edit (mock response)');
  return { result: 'PASS', checks, layouts, stoppedDecision: stopped.decision, balanceBefore: 8000000, balanceAfter: 8000000, cleanSaves };
}
