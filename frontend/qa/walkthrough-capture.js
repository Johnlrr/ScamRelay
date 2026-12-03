async page => {
  // Chụp luồng thật ở local cho trang /demo/kich-ban. Chỉ chạy trên 127.0.0.1.
  page.setDefaultTimeout(20000);
  const base = new URL(page.url()).origin;
  if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('Local QA only');
  page.on('dialog', dialog => dialog.accept().catch(() => {}));
  const out = 'frontend/public/demo-steps/';
  const notes = [];
  const shot = async (name, full = false) => { await page.waitForTimeout(600); await page.screenshot({ path: out + name + '.jpg', type: 'jpeg', quality: 78, fullPage: full, animations: 'disabled' }); notes.push(name); };
  const step = async (label, fn) => { try { await fn(); } catch (e) { notes.push('FAIL ' + label + ': ' + String(e).slice(0, 200)); } };
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.goto(base);
  await page.evaluate(async () => {
    sessionStorage.clear();
    const session = await (await fetch('/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: '123456' }) })).json();
    sessionStorage.setItem('scamrelay-demo-session', JSON.stringify(session));
    await fetch('/v1/demo/reset', { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token } });
  });
  await page.goto(base + '/judge');
  await page.locator('.artifact-card').first().waitFor();
  await shot('01-thu-vien');
  await step('lan-transfer', async () => {
    await page.locator('.artifact-card[data-group=MISSED]').getByRole('button', { name: 'Chèn vào ví', exact: true }).click();
    await page.locator('.wallet-chat-attach').scrollIntoViewIfNeeded();
    await shot('02-lan-dien-vi');
    await page.getByRole('button', { name: 'Kiểm tra và chuyển', exact: true }).click();
    await page.locator('.outcome').waitFor();
    await page.locator('.outcome').scrollIntoViewIfNeeded();
    await shot('03-lan-chuyen-tien');
  });
  await step('history', async () => {
    await page.goto(base + '/wallet/history?wallet=W-LAN');
    await page.getByRole('button', { name: 'Báo cáo bị lừa', exact: true }).first().waitFor();
    await shot('04-lich-su');
  });
  await step('report', async () => {
    await page.locator('.history-row', { hasText: 'phi dang ky giay hen' }).first().getByRole('button', { name: 'Báo cáo bị lừa', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Mô tả sự việc', exact: true }).fill('Tôi đặt lịch khám qua một trang trực tuyến, bị đòi phí đăng ký giấy hẹn 900.000đ. Chuyển xong họ báo hệ thống lỗi và đòi chuyển thêm lần nữa.');
    await dialog.locator('.sample-chat', { hasText: 'Đã chuyển rồi mới phát hiện' }).click();
    await dialog.locator('.sample-chat-picker').scrollIntoViewIfNeeded();
    await shot('05-bao-cao-anh-chat');
    await dialog.getByRole('button', { name: 'Gửi báo cáo', exact: true }).click();
    await dialog.getByRole('link', { name: 'Theo dõi hồ sơ', exact: true }).waitFor({ timeout: 90000 });
    await shot('06-ho-so-da-tao');
    await dialog.getByRole('link', { name: 'Theo dõi hồ sơ', exact: true }).click();
  });
  let caseUrl = '';
  await step('agents', async () => {
    await page.locator('.agent-timeline').waitFor();
    caseUrl = page.url();
    await page.waitForTimeout(1200);
    await shot('07-tac-tu-dang-chay');
    await page.waitForFunction(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.trim() === 'Duyệt'); return b && !b.disabled; }, {}, { timeout: 150000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('08-tac-tu-xong', true);
  });
  await step('review-tab', async () => {
    await page.goto(base + '/ops/review');
    await page.locator('.case-table-row').first().waitFor();
    await shot('09-cho-duyet');
  });
  await step('approve', async () => {
    if (caseUrl) await page.goto(caseUrl);
    await page.getByRole('button', { name: 'Duyệt', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Duyệt', exact: true }).scrollIntoViewIfNeeded();
    await shot('10-quan-tri-vien-duyet');
    await page.getByRole('button', { name: 'Duyệt', exact: true }).click();
    await page.waitForTimeout(4500);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('11-da-duyet');
  });
  await step('hung', async () => {
    await page.goto(base + '/judge');
    await page.locator('.artifact-card[data-group=MISSED]').getByRole('button', { name: 'Chèn vào ví', exact: true }).click();
    await page.getByLabel('Ví gửi').selectOption('W-HUNG');
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Kiểm tra và chuyển', exact: true }).click();
    await page.waitForTimeout(3500);
    const outcome = page.locator('.outcome, [role=dialog]').first();
    if (await outcome.count()) await outcome.scrollIntoViewIfNeeded();
    await shot('12-hung-duoc-hoi');
  });
  return { result: 'DONE', notes };
}
