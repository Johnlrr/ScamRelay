async (page) => {
  const base = new URL(page.url()).origin;
  const check = (value, message) => { if (!value) throw new Error(message); };
  await page.setViewportSize({width:1365, height:900});
  await page.goto(base + '/');
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await page.getByRole('link', {name:'Kiểm tra ngay', exact:true}).click();
  await page.locator('.guest-nav').waitFor();
  check(JSON.stringify(await page.locator('header nav a').allTextContents()) === JSON.stringify(['Đăng nhập']), 'Guest sees full navigation');
  check(await page.locator('a[href="/docs"]').count() === 0, 'Guest sees API tools');
  const text = 'Có người tự xưng cán bộ thuế yêu cầu đóng 1,8 triệu phí xác minh hộ kinh doanh.';
  await page.getByRole('textbox', {name:'Đoạn chat hoặc mô tả'}).fill(text);
  await page.getByRole('checkbox', {name:'Tôi là người thân kích hoạt hộ'}).check();
  let analyzes = 0;
  page.on('request', request => { if (request.url().endsWith('/analyze')) analyzes++; });
  const login = async () => {
    await page.getByRole('textbox', {name:'Tên đăng nhập'}).fill('judge_01');
    await page.getByLabel('Mật khẩu', {exact:true}).fill('local-demo-only');
    await page.getByRole('button', {name:'Đăng nhập', exact:true}).click();
  };
  await page.getByRole('link', {name:'ScamRelay', exact:true}).click();
  await page.getByRole('textbox', {name:'Tên đăng nhập'}).fill('judge_01');
  await page.getByLabel('Mật khẩu', {exact:true}).fill('incorrect-local-password');
  await page.getByRole('button', {name:'Đăng nhập', exact:true}).click();
  await page.getByRole('alert').waitFor();
  check(new URL(page.url()).pathname === '/', 'Failed landing login navigated');
  check(await page.getByRole('textbox', {name:'Tên đăng nhập'}).inputValue() === 'judge_01', 'Failed login lost username');
  await login();
  await page.waitForURL(base + '/app');
  check(await page.getByRole('link', {name:'Ví thử nghiệm',exact:true}).isVisible(), 'Login did not unlock wallet navigation');
  check(await page.getByRole('link', {name:'FraudOps',exact:true}).isVisible(), 'Login did not unlock FraudOps navigation');
  check(await page.getByRole('link', {name:'Demo',exact:true}).isVisible(), 'Login did not unlock Demo navigation');
  check(await page.getByRole('textbox', {name:'Đoạn chat hoặc mô tả'}).inputValue() === text, 'Login lost draft');
  check(await page.getByRole('checkbox', {name:'Tôi là người thân kích hoạt hộ'}).isChecked(), 'Login lost proxy');
  check(analyzes === 0, 'Login submitted report');
  check(await page.getByRole('checkbox', {name:'Tôi đồng ý chia sẻ'}).count() === 0, 'Consent appears before result in normal mode');
  await page.getByRole('link', {name:'FraudOps', exact:true}).click();
  await page.getByRole('link', {name:'Kiểm tra tin nhắn', exact:true}).click();
  check(await page.getByRole('textbox', {name:'Đoạn chat hoặc mô tả'}).inputValue() === text, 'Navigation lost draft');
  await page.getByRole('button', {name:'Đăng xuất', exact:true}).click();
  await page.locator('.guest-nav').waitFor();
  check(JSON.stringify(await page.locator('header nav a').allTextContents()) === JSON.stringify(['Đăng nhập']), 'Logout retained full navigation');
  await page.goto(base + '/');
  await page.setViewportSize({width:390,height:844});
  check(!await page.locator('.landing-login').evaluate(node => node.open), 'Mobile login expanded by default');
  await page.getByRole('link', {name:'Đăng nhập',exact:true}).click();
  await page.getByRole('textbox', {name:'Tên đăng nhập'}).waitFor();
  check(await page.getByRole('textbox', {name:'Tên đăng nhập'}).evaluate(node => node === document.activeElement), 'Header login did not focus username');
  await page.getByRole('textbox', {name:'Tên đăng nhập'}).fill('judge_01');
  await page.getByLabel('Mật khẩu', {exact:true}).fill('local-demo-only');
  await page.setViewportSize({width:1365,height:900});
  await page.setViewportSize({width:390,height:844});
  check(await page.getByLabel('Mật khẩu', {exact:true}).inputValue() === 'local-demo-only', 'Resizing lost login inputs');
  check(await page.locator('.landing-login').evaluate(node => node.open), 'Resizing hid filled login form');
  await page.getByRole('button', {name:'Đăng nhập',exact:true}).click();
  await page.waitForURL(base + '/app');
  await page.setViewportSize({width:1365,height:900});
  await page.getByRole('link', {name:'ScamRelay',exact:true}).click();
  await page.getByRole('heading', {name:'Bạn đã đăng nhập',exact:true}).waitFor();
  check(new URL(page.url()).pathname === '/', 'Signed-in landing redirects automatically');
  await page.locator('.landing-account').getByRole('link', {name:'Vào ứng dụng',exact:true}).click();
  await page.getByRole('button', {name:'Đăng xuất',exact:true}).click();
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('link', {name:'ScamRelay',exact:true}).click();
  await page.waitForFunction(() => document.querySelector('.landing-login')?.open === false);
  await page.setViewportSize({width:1365,height:900});
  await page.goto(base + '/login?next=https%3A%2F%2Fexample.com');
  await login();
  await page.waitForURL(base + '/app');
  check(new URL(page.url()).origin === base, 'External login redirect');
  await page.getByRole('button', {name:'Đăng xuất', exact:true}).click();
  await page.route('**/v1/auth/login', async route => {
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({response, json:{...data, expires_at:new Date(Date.now()+5000).toISOString()}});
  });
  await page.goto(base + '/demo');
  await page.getByRole('textbox', {name:'Tên đăng nhập'}).waitFor();
  for (const width of [960,1024,1365]) {
    await page.setViewportSize({width,height:900});
    const story = await page.locator('.demo-narrative').boundingBox();
    const form = await page.locator('.demo-access .login-form').boundingBox();
    check(form.x >= story.x + story.width + 20, 'Demo login is not on the right / ' + width);
    check(form.y < story.y + story.height, 'Demo login is below the story / ' + width);
  }
  await page.locator('header').getByRole('link', {name:'Đăng nhập',exact:true}).click();
  await page.getByRole('textbox', {name:'Tên đăng nhập'}).waitFor();
  check(new URL(page.url()).pathname === '/demo', 'Demo login left the current page');
  check(await page.getByRole('textbox', {name:'Tên đăng nhập'}).evaluate(node => node === document.activeElement), 'Demo header did not focus the login form');
  await login();
  await page.getByRole('button', {name:'Bắt đầu demo', exact:true}).click();
  await page.getByRole('button', {name:'Xác nhận đặt lại', exact:true}).click();
  await page.waitForURL(base + '/demo/help');
  let release, started;
  const gate = new Promise(resolve => { release = resolve; });
  const ready = new Promise(resolve => { started = resolve; });
  await page.route('**/v1/incidents/analyze', async route => {
    const response = await route.fetch();
    started(); await gate; await route.fulfill({response});
  });
  await page.getByRole('button', {name:'Kiểm tra nội dung', exact:true}).click();
  await ready;
  await page.getByText('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', {exact:true}).waitFor();
  const late = page.waitForResponse(response => response.url().endsWith('/analyze'));
  release(); await late;
  await page.unroute('**/v1/incidents/analyze');
  await page.unroute('**/v1/auth/login');
  await page.goto(base + '/app');
  check(await page.locator('.demo-guide').count() === 0, 'Expiry retained guide');
  check(await page.getByRole('textbox', {name:'Đoạn chat hoặc mô tả'}).inputValue() === '', 'Late response revived report');
  await page.goto(base + '/login?next=%2Fwallet');
  await login();
  await page.waitForURL(base + '/wallet');
  const layouts = [];
  for (const width of [320,390,768,1365]) {
    await page.setViewportSize({width,height:900});
    for (const path of ['/','/app','/help?view=messages','/wallet','/ops','/demo','/login']) {
      await page.goto(base + path);
      await page.locator('h1').first().waitFor();
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow '+path+' / '+width);
      await page.keyboard.press('Tab');
      check(await page.evaluate(() => document.activeElement !== document.body), 'Keyboard focus missing');
      layouts.push({path,width});
    }
  }
  for (const path of ['/help','/help?view=assistant','/help?view=messages']) {
    await page.goto(base + path); await page.waitForURL(base + '/app');
  }
  await page.goto(base + '/?demo=start'); await page.waitForURL(base + '/demo');
  await page.goto(base + '/demo/wallet'); await page.waitForURL(base + '/demo');
  return {result:'PASS', checks:['landing login and error','mobile login focus and resize','signed-in landing','login preserves draft','no automatic sharing','safe return URL','late response after expiry','legacy links','guarded demo routes'],layouts};
}
