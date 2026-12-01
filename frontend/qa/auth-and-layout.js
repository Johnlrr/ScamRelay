async (page) => {
  await page.setViewportSize({ width: 1365, height: 900 });
  const openTools = async () => {
    const tools = page.locator('.demo-tools');
    await tools.waitFor();
    if (!await tools.evaluate((node) => node.open)) await tools.locator('summary').click();
  };
  const check = (value, message) => { if (!value) throw new Error(message); };
  await page.goto('http://127.0.0.1:8011/help');
  await page.locator('h1').waitFor();
  if (await page.locator('.demo-tools').count()) await openTools();
  const logout = page.getByRole('button', { name: 'Đăng xuất', exact: true });
  if (await logout.count()) await logout.first().click();
  const text = 'Có người tự xưng cán bộ thuế yêu cầu đóng 1,8 triệu phí xác minh hộ kinh doanh.';
  await page.getByRole('textbox', { name: 'Đoạn chat hoặc mô tả' }).fill(text);
  await page.getByRole('checkbox', { name: 'Tôi là người thân kích hoạt hộ' }).check();
  const login = async () => {
    await page.getByRole('button', { name: 'Đăng nhập để chia sẻ báo cáo với FraudOps', exact: true }).click();
    await page.getByRole('textbox', { name: 'Tên đăng nhập' }).fill('judge_01');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('local-demo-only');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await openTools();
    await page.getByRole('button', { name: 'Bắt đầu demo có hướng dẫn', exact: true }).waitFor();
  };
  let analyzes = 0;
  page.on('request', (request) => { if (request.url().endsWith('/v1/incidents/analyze')) analyzes++; });
  await login();
  check(await page.getByRole('textbox', { name: 'Đoạn chat hoặc mô tả' }).inputValue() === text, 'Successful login lost draft');
  check(await page.getByRole('checkbox', { name: 'Tôi là người thân kích hoạt hộ' }).isChecked(), 'Successful login lost proxy selection');
  check(!await page.getByRole('checkbox', { name: 'Tôi đồng ý chia sẻ' }).isChecked(), 'Successful login selected consent');
  check(analyzes === 0, 'Successful login sent report');
  await page.getByRole('link', { name: 'FraudOps', exact: true }).click();
  await page.getByRole('link', { name: 'Tin nhắn', exact: true }).click();
  await page.getByRole('link', { name: 'Trợ lí', exact: true }).click();
  await page.locator('.conversation-row').click();
  check(await page.getByRole('textbox', { name: 'Đoạn chat hoặc mô tả' }).inputValue() === text, 'Changing pages lost draft');
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();

  // Hết hạn lúc đang chờ phản hồi: dữ liệu cũ không được phục hồi vào phiên ẩn danh.
  await page.route('**/v1/auth/login', async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({ response, json: { ...data, expires_at: new Date(Date.now() + 2500).toISOString() } });
  });
  await login();
  await page.getByRole('button', { name: 'Bắt đầu demo có hướng dẫn', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận đặt lại', exact: true }).click();
  await page.getByRole('textbox', { name: 'Đoạn chat hoặc mô tả' }).waitFor();
  let release;
  let started;
  const gate = new Promise((resolve) => { release = resolve; });
  const ready = new Promise((resolve) => { started = resolve; });
  await page.route('**/v1/incidents/analyze', async (route) => {
    const response = await route.fetch();
    started(); await gate; await route.fulfill({ response });
  });
  await page.getByRole('checkbox', { name: 'Tôi đồng ý chia sẻ' }).check();
  await page.getByRole('button', { name: 'Gửi để kiểm tra', exact: true }).click();
  await ready;
  await page.getByText('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại vào workspace demo.', { exact: true }).waitFor();
  const lateResponse = page.waitForResponse((response) => response.url().endsWith('/v1/incidents/analyze'));
  release(); await lateResponse;
  check(await page.getByRole('region', { name: 'Demo có hướng dẫn' }).count() === 0, 'Timer expiry retained demo');
  check(await page.getByRole('textbox', { name: 'Đoạn chat hoặc mô tả' }).inputValue() === '', 'Late response revived expired report');
  check(await page.getByRole('heading', { name: 'Việc nên làm ngay' }).count() === 0, 'Late response revived result');
  await page.unroute('**/v1/incidents/analyze');
  await page.unroute('**/v1/auth/login');
  await login();

  const layouts = [];
  for (const width of [320, 390, 768, 1365]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/help', '/wallet', '/ops']) {
      await page.goto('http://127.0.0.1:8011' + path);
      await page.locator('h1').first().waitFor();
      if (path === '/wallet') await page.locator('.balance-card strong').waitFor();
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + path + ' / ' + width);
      await page.keyboard.press('Tab');
      check(await page.evaluate(() => document.activeElement !== document.body), 'Missing keyboard focus at ' + path);
      layouts.push({ path, width });
    }
  }
  return { result: 'PASS', checks: ['successful login preserves draft', 'navigation preserves draft', 'login never auto-shares', 'local expiry clears guide', 'late response cannot revive expired report'], layouts };
}
