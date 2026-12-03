async page => {
  // Chụp luồng thật ở local cho trang /demo/kich-ban. Chỉ chạy trên 127.0.0.1.
  page.setDefaultTimeout(20000);
  const base = new URL(page.url()).origin;
  if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('Local QA only');
  const out = 'frontend/public/demo-steps/';
  const notes = [];
  const shot = async (name, full = false) => { await page.waitForTimeout(500); await page.screenshot({ path: out + name + '.jpg', type: 'jpeg', quality: 78, fullPage: full, animations: 'disabled' }); notes.push(name); };
  const tryStep = async (label, fn) => { try { await fn(); } catch (e) { notes.push('FAIL ' + label + ': ' + String(e).slice(0, 160)); } };
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.goto(base);
  await page.evaluate(async () => {
    const session = await (await fetch('/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: '123456' }) })).json();
    sessionStorage.setItem('scamrelay-demo-session', JSON.stringify(session));
    await fetch('/v1/demo/reset', { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token } });
  });
  await page.goto(base + '/judge');
  await page.locator('.artifact-card').first().waitFor();
  await shot('01-thu-vien');
  await tryStep('lan-transfer', async () => {
    await page.locator('.artifact-card[data-group=MISSED]').getByRole('button', { name: 'Chèn vào ví', exact: true }).click();
    await page.getByRole('button', { name: 'Kiểm tra và chuyển', exact: true }).click();
    await page.locator('.outcome').waitFor();
    await page.locator('.outcome').scrollIntoViewIfNeeded();
    await shot('02-lan-chuyen-tien');
  });
  let dialog = page.getByRole('dialog');
  await tryStep('report', async () => {
    await page.getByRole('link', { name: 'Báo cáo giao dịch này', exact: true }).click();
    dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Mô tả sự việc', exact: true }).fill('Một người tự xưng cán bộ phường gọi, nói hồ sơ của tôi sắp bị hủy, yêu cầu chuyển phí đăng ký giấy hẹn gấp trong 30 phút. Chuyển xong thì họ chặn liên lạc.');
    await shot('03-lan-bao-cao');
    await dialog.getByRole('button', { name: 'Gửi báo cáo', exact: true }).click();
    await dialog.getByRole('link', { name: 'Theo dõi hồ sơ', exact: true }).waitFor({ timeout: 60000 });
    await shot('04-ho-so-da-tao');
    await dialog.getByRole('link', { name: 'Theo dõi hồ sơ', exact: true }).click();
  });
  await tryStep('agents', async () => {
    await page.locator('.agent-timeline').waitFor();
    await page.waitForTimeout(1500);
    await shot('05-tac-tu-dang-chay');
    await page.waitForFunction(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.trim() === 'Duyệt'); return b && !b.disabled; }, {}, { timeout: 120000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('06-tac-tu-xong', true);
  });
  await tryStep('approve', async () => {
    await page.getByRole('button', { name: 'Duyệt', exact: true }).scrollIntoViewIfNeeded();
    await shot('07-quan-tri-vien-duyet');
    await page.getByRole('button', { name: 'Duyệt', exact: true }).click();
    await page.waitForTimeout(4000);
    await shot('08-da-duyet', true);
  });
  await tryStep('hung', async () => {
    await page.goto(base + '/judge');
    await page.locator('.artifact-card[data-group=MISSED]').getByRole('button', { name: 'Chèn vào ví', exact: true }).click();
    await page.getByLabel('Ví gửi').selectOption('W-HUNG');
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Kiểm tra và chuyển', exact: true }).click();
    await page.waitForTimeout(3500);
    const outcome = page.locator('.outcome, [role=dialog]').first();
    if (await outcome.count()) await outcome.scrollIntoViewIfNeeded();
    await shot('09-hung-duoc-hoi');
  });
  return { result: 'DONE', notes };
}
