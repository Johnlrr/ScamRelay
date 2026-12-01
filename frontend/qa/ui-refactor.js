async (page) => {
  // Chỉ chạy trên backend local với tài khoản tổng hợp; script đặt lại workspace.
  const check = (value, message) => { if (!value) throw new Error(message); };
  const base = 'http://127.0.0.1:8011';
  const widths = [320, 360, 390, 430, 1024, 1280, 1440];
  const layouts = [];
  const contrasts = [];
  const failures = [];
  const targets = [];
  const screenshot = async (name) => {
    await page.evaluate(() => { if (document.activeElement?.matches('.skip-link')) document.activeElement.blur(); });
    await page.screenshot({ path: 'output/playwright/priority-' + name + '.png', fullPage: true, animations: 'disabled' });
  };
  const inViewport = (locator) => locator.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    if (rect.top < 0 || rect.left < 0 || rect.bottom > innerHeight || rect.right > innerWidth) return false;
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      if (['auto', 'scroll', 'hidden'].includes(getComputedStyle(parent).overflowY)) {
        const bounds = parent.getBoundingClientRect();
        if (rect.top < bounds.top || rect.bottom > bounds.bottom) return false;
      }
    }
    return true;
  });
  const api = (path, body, method) => page.evaluate(async ({ path, body, method }) => {
    const session = JSON.parse(sessionStorage.getItem('scamrelay-demo-session'));
    const response = await fetch(path, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error('Local API: ' + response.status + ' / ' + path);
    return response.json();
  }, { path, body, method });
  const overflow = async (name, width) => {
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ': page overflow / ' + width);
    check(await page.locator('main').evaluate((node) => node.scrollWidth <= node.clientWidth + 1), name + ': main overflow / ' + width);
    layouts.push({ name, width });
  };
  const targetSizes = async (state) => {
    const measured = await page.evaluate(() => [...document.querySelectorAll('button, .button, .check, .app-back, .wordmark, .inbox-tabs a, .wallet-tabs a, .flow-link, .support-link, .section-nav a, .contact-list a, .site-footer a, summary, .message-entry, input:not([type="checkbox"], [type="radio"]), textarea, select')]
      .filter((node) => node.checkVisibility())
      .map((node) => { const rect = node.getBoundingClientRect(); return { tag: node.tagName, text: (node.textContent || node.getAttribute('aria-label') || '').trim().slice(0, 45), width: rect.width, height: rect.height }; }));
    const tooSmall = measured.filter((item) => item.width < 43.9 || item.height < 43.9);
    check(tooSmall.length === 0, 'Small targets / ' + state + ': ' + JSON.stringify(tooSmall));
    targets.push({ state, count: measured.length });
  };
  const contrast = async (state) => {
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {}))));
    const data = await page.evaluate(() => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const rgba = (color) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].map((v, i) => i === 3 ? v / 255 : v); };
      const composite = (fg, bg) => fg.slice(0, 3).map((v, i) => v * fg[3] + bg[i] * (1 - fg[3]));
      const luminance = (rgb) => rgb.map((v) => { const s = v / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
      const ratio = (a, b) => { const l = [luminance(a), luminance(b)].sort((a, b) => b - a); return (l[0] + .05) / (l[1] + .05); };
      const background = (element) => {
        const ancestors = []; for (let node = element; node; node = node.parentElement) ancestors.unshift(node);
        return ancestors.reduce((bg, node) => composite(rgba(getComputedStyle(node).backgroundColor), bg), [255, 255, 255]);
      };
      const results = [];
      for (const node of document.querySelectorAll('body *')) {
        if (!(node instanceof HTMLElement) || !node.checkVisibility() || node.closest('[inert], [aria-hidden="true"]') || node.matches(':disabled') || node.closest('label:has(input:disabled)')) continue;
        if ([...node.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim())) {
          const style = getComputedStyle(node);
          const bg = background(node);
          const value = ratio(composite(rgba(style.color), bg), bg);
          results.push({ kind: 'text', text: node.textContent.trim().slice(0, 70), ratio: Number(value.toFixed(2)), pass: value >= 4.5 });
        }
      }
      for (const node of document.querySelectorAll('input:not([type="checkbox"], [type="radio"]), textarea, select, .option:has(input:not(:disabled))')) {
        if (!node.checkVisibility() || node.disabled) continue;
        const style = getComputedStyle(node);
        const value = ratio(rgba(style.borderTopColor).slice(0, 3), background(node));
        results.push({ kind: 'control', text: 'control border: ' + node.tagName, ratio: Number(value.toFixed(2)), pass: value >= 3 });
      }
      const active = document.activeElement;
      if (active instanceof HTMLElement && getComputedStyle(active).outlineStyle !== 'none') {
        const value = ratio(rgba(getComputedStyle(active).outlineColor).slice(0, 3), background(active.parentElement));
        results.push({ kind: 'control', text: 'focus outline', ratio: Number(value.toFixed(2)), pass: value >= 3 });
      }
      return results;
    });
    contrasts.push({ state, count: data.length, minText: Math.min(...data.filter((item) => item.kind === 'text').map((item) => item.ratio)), minControl: data.some((item) => item.kind === 'control') ? Math.min(...data.filter((item) => item.kind === 'control').map((item) => item.ratio)) : null });
    failures.push(...data.filter((item) => !item.pass).map((item) => ({ state, ...item })));
  };

  await page.goto(base + '/wallet');
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await page.getByRole('textbox', { name: 'Tên đăng nhập' }).fill('judge_01');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('local-demo-only');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.locator('.balance-card strong').waitFor();
  await api('/v1/demo/reset', {});

  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ['/', '/help?view=messages', '/help', '/wallet', '/ops']) {
      await page.goto(base + path);
      await page.locator('h1').waitFor();
      if (path === '/wallet') await page.locator('.balance-card strong').waitFor();
      await overflow(path, width);
      if (path === '/') check(await page.locator('.home-demo').evaluate((node) => node.open) === (width >= 1024), 'Wrong default demo visibility');
      if (width === 390) {
        await page.keyboard.press('Tab');
        await contrast(path);
        await targetSizes(path);
        if (path === '/') await screenshot('landing-mobile');
        if (path === '/help?view=messages') await screenshot('messages-mobile');
      }
      if (width === 1280 && path === '/') {
        await page.setViewportSize({ width: 1365, height: 936 });
        await page.goto(base + '/');
        await screenshot('landing-desktop');
        await page.setViewportSize({ width, height: 844 });
      }
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/help');
  await page.getByRole('textbox', { name: 'Đoạn chat hoặc mô tả' }).fill('Có người tự xưng cán bộ thuế yêu cầu đóng 1,8 triệu phí xác minh hộ kinh doanh.');
  await page.getByRole('checkbox', { name: 'Tôi là người thân kích hoạt hộ' }).check();
  await page.getByRole('combobox', { name: 'Yêu cầu tạm giữ bảo vệ ví', exact: true }).selectOption('W-LAN');
  await page.getByRole('checkbox', { name: 'Tôi đồng ý chia sẻ' }).check();
  const analysisResponse = page.waitForResponse((response) => response.url().endsWith('/v1/incidents/analyze'));
  await page.getByRole('button', { name: 'Gửi để kiểm tra', exact: true }).click();
  const analysis = await (await analysisResponse).json();
  await page.getByRole('heading', { name: 'Việc nên làm ngay' }).waitFor();
  check(await page.locator('.applied-measure').count() === 1, 'Missing confirmed measure');
  await page.locator('main').evaluate((node) => node.scrollTo(0, 0));
  check(await inViewport(page.locator('.action-list li strong').first()), 'First recommended action is below the initial viewport');
  check(await page.locator('.action-list').evaluate((node) => Boolean(node.compareDocumentPosition(document.querySelector('.applied-measure')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'Applied measure appears before recommended actions');
  check(!await page.locator('.submitted-evidence').evaluate((node) => node.open), 'Original message crowds the result by default');
  await screenshot('help-mobile');
  await contrast('help-result');
  await page.getByRole('link', { name: 'Tin nhắn', exact: true }).click();
  check(await page.locator('.conversation-row strong').innerText() === analysis.analysis.tactic_summary_vi, 'A useful fallback summary was lost');
  await page.locator('.conversation-row').click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải bản tóm tắt', exact: true }).click();
  check((await download).suggestedFilename().endsWith('.md'), 'Export format changed');
  await page.getByRole('textbox', { name: 'Thông tin mới', exact: true }).fill('Tôi chưa chuyển khoản.');
  await page.getByRole('button', { name: 'Cập nhật hồ sơ', exact: true }).click();
  await page.getByRole('textbox', { name: 'Thông tin mới', exact: true }).waitFor();
  await page.waitForFunction(() => document.querySelector('textarea[name="followup"]').value === '');
  await page.setViewportSize({ width: 390, height: 420 });
  await page.getByRole('textbox', { name: 'Thông tin mới', exact: true }).focus();
  await page.getByRole('button', { name: 'Cập nhật hồ sơ', exact: true }).scrollIntoViewIfNeeded();
  check(await inViewport(page.getByRole('button', { name: 'Cập nhật hồ sơ', exact: true })), 'Composer not reachable at reduced height');
  await screenshot('help-short-viewport');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('link', { name: 'Tin nhắn', exact: true }).click();
  await page.locator('.conversation-row').waitFor();
  check(await page.locator('.conversation-row').count() === 1, 'Current conversation missing');
  await screenshot('messages-with-report');
  await page.locator('.conversation-row').click();
  await page.getByRole('button', { name: 'Tải bản tóm tắt', exact: true }).waitFor();
  check(await page.getByRole('button', { name: 'Tải bản tóm tắt', exact: true }).count() === 1, 'Conversation lost');

  await page.setViewportSize({ width: 1365, height: 936 });
  await page.goto(base + '/ops');
  await page.locator('.ops-sidebar .list-item').first().click();
  await page.getByRole('button', { name: 'Biên dịch luật', exact: true }).click();
  await page.locator('.regression-results').waitFor();
  await screenshot('ops-desktop');
  await contrast('ops-flagged');
  await targetSizes('ops-flagged');
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    await overflow('ops-populated', width);
    const columns = await page.locator('.ops-layout').evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length);
    check(columns === (width >= 1024 ? 2 : 1), 'Wrong ops breakpoint at ' + width);
    await page.locator('.section-nav a[href="#rule-test"]').click();
    const navBounds = await page.locator('.section-nav').boundingBox();
    const testBounds = await page.locator('#rule-test').boundingBox();
    check(navBounds.y >= -1 && testBounds.y >= navBounds.y + navBounds.height - 1, 'Sticky navigation hides the test section / ' + width);
  }
  const approve = page.getByRole('button', { name: 'Duyệt luật', exact: true });
  await page.getByRole('radio', { name: 'Hỏi mục đích', exact: true }).check();
  check(await approve.isDisabled(), 'Flagged rule approved without override');
  await page.getByRole('textbox', { name: 'Lý do ghi đè nếu vẫn muốn duyệt' }).fill('Ngắn');
  check(await approve.isDisabled(), 'Short override accepted');
  await page.getByRole('textbox', { name: 'Lý do ghi đè nếu vẫn muốn duyệt' }).fill('Kiểm tra giao diện bằng dữ liệu tổng hợp.');
  check(await approve.isEnabled(), 'Valid override no longer permitted');
  await page.getByRole('textbox', { name: 'Cụm loại trừ', exact: true }).fill('dịch vụ kế toán');
  await page.locator('.section-nav a[href="#rule-approve"]').click();
  check(await page.getByRole('textbox', { name: 'Cụm loại trừ', exact: true }).inputValue() === 'dịch vụ kế toán', 'Section navigation discarded a pending phrase');
  check(await approve.isDisabled(), 'Section navigation changed approval gating');
  await page.locator('.section-nav a[href="#rule-draft"]').click();
  await page.locator('.exclusion-editor').getByRole('button', { name: 'Thêm', exact: true }).click();
  check(await approve.isDisabled(), 'Dirty draft allowed approval');
  await page.getByRole('button', { name: 'Lưu bản nháp', exact: true }).click();
  await page.getByText(/Đã lưu phiên bản/).waitFor();
  check(await approve.isDisabled(), 'Stale regression allowed approval');
  await page.getByRole('button', { name: 'Chạy kiểm thử', exact: true }).click();
  await page.locator('.metric--success').waitFor();
  await page.getByRole('radio', { name: 'Hỏi mục đích', exact: true }).check();
  await approve.click();
  await page.getByRole('heading', { name: 'Sau khi bật', exact: true }).waitFor();

  await page.goto(base + '/wallet');
  await page.locator('.balance-card strong').waitFor();
  await page.getByRole('combobox', { name: 'Người nhận', exact: true }).selectOption('ACC-OLD-7731');
  await page.getByRole('spinbutton', { name: 'Số tiền (đ)' }).fill('1200000');
  await page.getByRole('textbox', { name: 'Nội dung chuyển khoản', exact: false }).fill('xac thuc ho so cap nhat thue HKD');
  let submits = 0;
  const countSubmit = (request) => { if (request.url().endsWith('/submit-challenge')) submits++; };
  page.on('request', countSubmit);
  await page.getByRole('button', { name: 'Kiểm tra và chuyển', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  check(await page.locator('#root').getAttribute('aria-hidden') === 'true', 'Background remains exposed while modal is open');
  const confirm = dialog.getByRole('button', { name: 'Xác nhận mục đích', exact: true });
  check(await dialog.locator('input:checked').count() === 0, 'New challenge selected an answer');
  check(await confirm.isDisabled(), 'Challenge confirm enabled without selection');
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    await overflow('wallet-challenge', width);
    await dialog.getByRole('radio').last().scrollIntoViewIfNeeded();
    check(await inViewport(dialog.getByRole('radio').last()), 'Last option unreachable / ' + width);
    check(await inViewport(confirm), 'Sheet footer hidden / ' + width);
  }
  for (let index = 0; index < 20; index++) {
    await page.keyboard.press('Tab');
    check(await dialog.evaluate((node) => node.contains(document.activeElement)), 'Focus escaped modal');
  }
  await page.keyboard.press('Shift+Tab');
  check(await dialog.evaluate((node) => node.contains(document.activeElement)), 'Reverse focus escaped modal');
  await page.setViewportSize({ width: 390, height: 844 });
  await dialog.getByRole('radio').first().check();
  await screenshot('wallet-mobile');
  await contrast('wallet-selected');
  await targetSizes('wallet-selected');
  await page.setViewportSize({ width: 320, height: 844 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await overflow('large-text-wallet-challenge', 320);
  await dialog.getByRole('radio').last().scrollIntoViewIfNeeded();
  check(await inViewport(dialog.getByRole('radio').last()), 'Last option unreachable with 200% text');
  await confirm.scrollIntoViewIfNeeded();
  check(await inViewport(confirm), 'Confirmation unreachable with 200% text');
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await page.setViewportSize({ width: 390, height: 420 });
  await dialog.getByRole('radio').last().scrollIntoViewIfNeeded();
  check(await inViewport(dialog.getByRole('radio').last()), 'Last option unreachable at reduced height');
  await confirm.scrollIntoViewIfNeeded();
  check(await inViewport(confirm), 'Confirmation unreachable at reduced height');
  await screenshot('wallet-short-viewport');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Mở lại câu hỏi', exact: true }).waitFor();
  check(submits === 0, 'Escape submitted transfer');
  check(await page.evaluate(() => document.activeElement?.textContent.includes('Mở lại câu hỏi')), 'Focus not restored after Escape');
  await page.getByRole('button', { name: 'Mở lại câu hỏi', exact: true }).click();
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  check(submits === 0, 'Close submitted transfer');
  await page.getByRole('button', { name: 'Mở lại câu hỏi', exact: true }).click();
  await page.locator('.dialog-overlay').click({ position: { x: 2, y: 2 } });
  await page.getByRole('button', { name: 'Mở lại câu hỏi', exact: true }).waitFor();
  check(submits === 0, 'Backdrop submitted transfer');
  await page.getByRole('button', { name: 'Mở lại câu hỏi', exact: true }).click();
  await page.route('**/v1/gateway/submit-challenge', (route) => route.fulfill({ status: 503, json: { error: { code: 'LOCAL_TEST', message_vi: 'Chưa xác nhận được. Hãy thử lại.' } } }));
  await confirm.click();
  await dialog.getByRole('alert').waitFor();
  check(await dialog.isVisible(), 'Failed request hid challenge');
  await contrast('wallet-error');
  await page.unroute('**/v1/gateway/submit-challenge');
  await page.evaluate(() => {
    const originalNow = Date.now;
    const future = originalNow() + 6 * 60 * 1000;
    window.restoreReviewClock = () => { Date.now = originalNow; };
    Date.now = () => future;
  });
  try {
    await page.waitForFunction(() => document.querySelector('.challenge-footer button').disabled);
    check(await dialog.getByRole('radio').first().isDisabled(), 'Expired challenge allows a choice');
  } finally {
    await page.evaluate(() => { window.restoreReviewClock(); delete window.restoreReviewClock; });
  }
  await page.keyboard.press('Escape');
  await page.goBack();
  check(submits === 1, 'Back submitted another transfer');
  page.off('request', countSubmit);

  await page.goto(base + '/ops');
  await page.locator('.ops-sidebar .list-item').last().click();
  await page.getByRole('button', { name: 'Thu hồi luật', exact: true }).click();
  await page.getByRole('button', { name: 'Hủy', exact: true }).click();
  check(await page.getByRole('button', { name: 'Thu hồi luật', exact: true }).isVisible(), 'Cancel rollback changed rule');
  await page.getByRole('button', { name: 'Thu hồi luật', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận thu hồi', exact: true }).click();
  await page.getByText('Đã thu hồi luật.', { exact: true }).waitFor();

  await page.goto(base + '/help');
  await page.getByRole('textbox', { name: 'Đoạn chat hoặc mô tả' }).fill('Tôi chưa rõ.');
  await page.getByRole('button', { name: 'Gửi để kiểm tra', exact: true }).click();
  await page.locator('.help-result[data-mode="UNCLEAR"]').waitFor();
  check(await page.locator('.applied-measure').count() === 0, 'Advice without protection claimed an applied measure');
  await contrast('help-unclear-without-protection');
  await page.getByRole('link', { name: 'Tin nhắn', exact: true }).click();
  check(await page.locator('.conversation-row strong').innerText() === 'Báo cáo chưa phân loại', 'System fallback message is used as the conversation title');
  check(await page.locator('.conversation-row small').innerText() === 'Phân tích dùng chế độ dự phòng', 'Analysis quality metadata is missing');
  await page.locator('.conversation-row').click();
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await overflow('large-text-help-result', 390);
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });

  for (const path of ['/', '/help?view=messages', '/help', '/wallet', '/ops']) {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto(base + path);
    if (path === '/ops') await page.locator('.ops-sidebar .list-item').last().click();
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await overflow('large-text-' + path, 320);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  check(await page.locator('a').first().evaluate((node) => getComputedStyle(node).transitionDuration === '0s'), 'Reduced motion ignored');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  check(failures.length === 0, 'Contrast failures: ' + JSON.stringify(failures));
  return { result: 'PASS', layouts, contrasts, targets, contrastFailures: failures, checks: ['demo separation', 'empty and current conversation', 'export and followup', 'short viewport composer', 'approval override and stale regression', 'challenge no preselection', 'scroll and focus trap', 'Escape/close/backdrop/Back do not submit', 'challenge request error', 'rollback confirmation', '200% root text', '44px independent targets', 'reduced motion'], incidentCreated: Boolean(analysis.incident_id) };
}
