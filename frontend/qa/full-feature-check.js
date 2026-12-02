async (page) => {
  page.setDefaultTimeout(15000);
  const base = new URL(page.url()).origin;
  if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('QA requires the isolated local server');
  const openDetail = async (label) => {
    const trigger = page.getByRole('button', { name: label, exact: true });
    if (await trigger.isVisible().catch(() => false)) await trigger.click();
  };
  const nav = async (name) => {
    const direct = page.getByRole('link', { name, exact: true });
    if (await direct.isVisible().catch(() => false)) return direct.click();
    await page.getByRole('button', { name: 'Mở điều hướng', exact: true }).click();
    await page.getByRole('dialog').getByRole('link', { name, exact: true }).click();
  };
  const openQueue = async () => {
    if (!await page.locator('.ops-sidebar').isVisible()) await openDetail('Mở hàng đợi và luật');
  };

  const checks = [];
  const decisions = [];
  const check = (value, message) => { if (!value) throw new Error(message); };
  const api = (path, body) => page.evaluate(async ({path,body}) => {
    const session = JSON.parse(sessionStorage.getItem('scamrelay-demo-session'));
    const response = await fetch(path, {method:body === undefined ? 'GET':'POST',
      headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
      ...(body === undefined ? {} : {body:JSON.stringify(body)})});
    if (!response.ok) throw new Error('Fixture API '+response.status+' '+path);
    return response.json();
  }, {path,body});
  const requestResult = async (suffix, action) => {
    const response = page.waitForResponse(value => value.url().endsWith(suffix) && value.request().method() === 'POST');
    await action();
    const result = await response;
    const data = await result.json();
    check(result.ok(), suffix+' returned '+result.status()+': '+JSON.stringify(data));
    return data;
  };
  const balance = async walletId => (await api('/v1/wallets')).wallets.find(wallet => wallet.id === walletId).balance_vnd;
  await page.setViewportSize({width:1365,height:900});
  await page.goto(base+'/');
  await page.evaluate(() => sessionStorage.clear());
  await page.goto(base+'/login?next=%2Fops');
  await page.getByRole('textbox',{name:'Tên đăng nhập'}).fill('judge_01');
  await page.getByLabel('Mật khẩu',{exact:true}).fill('local-demo-only');
  await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  await page.waitForURL(base+'/ops');
  await api('/v1/demo/reset',{});
  await page.goto(base+'/wallet');
  await page.getByRole('combobox',{name:'Người nhận',exact:true}).selectOption('ACC-OLD-7731');
  await page.getByRole('textbox',{name:'Nội dung chuyển khoản',exact:false}).fill('tiền hàng');
  let evaluations = 0;
  const countEvaluation = request => {if (request.url().endsWith('/evaluate-transfer')) evaluations++;};
  page.on('request',countEvaluation);
  for (const amount of ['0','50000001']) {
    await page.getByRole('spinbutton',{name:'Số tiền (đ)'}).fill(amount);
    await page.getByRole('button',{name:'Kiểm tra và chuyển',exact:true}).click();
    check(evaluations === 0,'Invalid amount reached gateway: '+amount);
  }
  const untouchedBalance = await balance('W-HUNG');
  await page.getByRole('spinbutton',{name:'Số tiền (đ)'}).fill('9000000');
  const insufficientResponse = page.waitForResponse(response => response.url().endsWith('/evaluate-transfer'));
  await page.getByRole('button',{name:'Kiểm tra và chuyển',exact:true}).click();
  const insufficient = await insufficientResponse;
  check(insufficient.status() === 409 && (await insufficient.json()).error.code === 'INSUFFICIENT_FUNDS','Insufficient funds not rejected');
  await page.getByRole('alert').filter({hasText:'Số dư không đủ'}).waitFor();
  await page.getByRole('button',{name:'Kiểm tra và chuyển',exact:true}).waitFor();
  check(await balance('W-HUNG') === untouchedBalance,'Insufficient transfer changed balance');
  check(await page.locator('.outcome').count() === 0,'Failed transfer displayed success');
  page.off('request',countEvaluation);
  checks.push('amount limits and insufficient funds');
  const text = 'Có người tự xưng cán bộ thuế yêu cầu đóng 1,8 triệu phí xác minh hộ kinh doanh.';
  await api('/v1/incidents/analyze',{text,is_proxy:false,consent_handoff:true});
  await page.goto(base+'/ops');
  await page.locator('.ops-sidebar .list-item').first().click();
  const rule = await requestResult('/compile',() => page.getByRole('button',{name:'Biên dịch luật',exact:true}).click());
  await page.getByText('Chỉnh câu mẫu', {exact:true}).click();
  const anchors = page.locator('.phrase-list').filter({has:page.getByRole('heading',{name:'Câu mẫu nhận diện',exact:true})});
  const count = await anchors.getByRole('button',{name:/^Xóa /}).count();
  check(count > 0,'Compiled anchors missing');
  await anchors.getByRole('button',{name:/^Xóa /}).first().click();
  check(await anchors.getByRole('button',{name:/^Xóa /}).count() === count-1,'Deleting anchor failed');
  await page.getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
  check(await anchors.getByRole('button',{name:/^Xóa /}).count() === count,'Discard did not restore anchor');
  await page.getByRole('textbox',{name:'Câu mẫu nhận diện',exact:true}).fill('phí xác minh hồ sơ');
  await anchors.getByRole('button',{name:'Thêm',exact:true}).click();
  check(await anchors.getByRole('button',{name:/^Xóa /}).count() === count+1,'Adding anchor failed');
  await page.getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
  checks.push('add/delete anchors and discard');
  await page.getByRole('textbox',{name:'Cụm loại trừ',exact:true}).fill('dịch vụ kế toán');
  await page.locator('.exclusion-editor').getByRole('button',{name:'Thêm',exact:true}).click();
  await page.getByRole('button',{name:'Lưu bản nháp',exact:true}).click();
  await page.getByText(/Đã lưu phiên bản/).waitFor();
  await page.getByRole('button',{name:'Chạy kiểm thử',exact:true}).click();
  await page.locator('.metric--success').waitFor();
  check(await page.getByRole('radio',{name:'Giữ khi khớp thủ đoạn',exact:true}).isDisabled(),'Enforcement unlocked with one report');
  await page.getByRole('radio',{name:'Hỏi mục đích',exact:true}).check();
  await page.getByRole('spinbutton',{name:'Thời hạn hiệu lực (giờ)'}).fill('0');
  let approvals = 0;
  page.on('request',request => {if (request.url().endsWith('/approve')) approvals++;});
  await page.getByRole('button',{name:'Duyệt luật',exact:true}).click();
  check(approvals === 0,'Invalid TTL submitted');
  await page.getByRole('spinbutton',{name:'Thời hạn hiệu lực (giờ)'}).fill('24');
  await requestResult('/approve',() => page.getByRole('button',{name:'Duyệt luật',exact:true}).click());
  await page.getByRole('heading',{name:'Sau khi bật',exact:true}).waitFor();
  checks.push('TTL validation and one-report enforcement gate');

  const transfer = async (walletId,note='xac thuc ho so cap nhat thue HKD') => {
    await page.goto(base+'/wallet');
    await page.getByRole('combobox',{name:'Ví gửi',exact:true}).selectOption(walletId);
    await page.getByRole('combobox',{name:'Người nhận',exact:true}).selectOption('ACC-OLD-7731');
    await page.getByRole('spinbutton',{name:'Số tiền (đ)'}).fill('1200000');
    await page.getByRole('textbox',{name:'Nội dung chuyển khoản',exact:false}).fill(note);
    return requestResult('/evaluate-transfer',() => page.getByRole('button',{name:'Kiểm tra và chuyển',exact:true}).click());
  };
  const answer = async index => {
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    await dialog.getByRole('radio').nth(index).check();
    const result = await requestResult('/submit-challenge',() => dialog.getByRole('button',{name:'Xác nhận mục đích',exact:true}).click());
    await page.waitForFunction(() => !document.querySelector('button.button.primary:disabled'));
    decisions.push(result.decision);
    return result;
  };
  const initialBalance = await balance('W-HUNG');
  const initialTransfer = await transfer('W-HUNG');
  check(initialTransfer.status === 'CHALLENGE_JIT','Rule did not ask purpose');
  check((await answer(0)).decision === 'ALLOW_WITH_WARNING','Benign answer did not allow with warning');
  check(await balance('W-HUNG') === initialBalance-1200000,'Allowed transfer debit incorrect');
  await page.locator('.wallet-test-tools > summary').click();
  await page.getByRole('checkbox',{name:'So sánh Bộ chấm hành vi và ScamRelay'}).check();
  check(await page.locator('.comparison strong').count() === 2,'Decision comparison missing');
  const feedback = await requestResult('/feedback',() => page.getByRole('button',{name:'Báo nhầm',exact:true}).click());
  await page.getByText(feedback.message_vi,{exact:true}).waitFor();
  checks.push('benign purpose, debit, comparison and false-positive feedback');
  const replay = await requestResult('/evaluate-transfer',() => page.getByRole('button',{name:'Chạy lại giao dịch vừa rồi',exact:true}).click());
  check(replay.status === 'CHALLENGE_JIT','Replay did not evaluate current policy');
  check((await answer(0)).decision === 'ALLOW_WITH_WARNING','Replay answer failed');
  check(await balance('W-HUNG') === initialBalance-2400000,'Replay debit incorrect');
  checks.push('replay transfer');
  const heldBalance = await balance('W-THU');
  await transfer('W-THU');
  check((await answer(3)).decision === 'HOLD_15M','Other purpose did not hold 15 minutes');
  check(await balance('W-THU') === heldBalance,'Held transfer debited wallet');
  checks.push('unclear purpose and hold without debit');

  await api('/v1/incidents/analyze',{text,is_proxy:true,protect_wallet_id:'W-LAN',consent_handoff:true});
  await page.goto(base+'/ops');
  await page.locator('.ops-sidebar button').filter({hasText:rule.rule_id}).click();
  const enforce = page.getByRole('radio',{name:'Giữ khi khớp thủ đoạn',exact:true});
  check(await enforce.isEnabled(),'Independent report did not unlock enforcement');
  await enforce.check();
  const upgraded = await requestResult('/approve',() => page.getByRole('button',{name:'Duyệt luật',exact:true}).click());
  check(upgraded.rule.stage === 'ENFORCE_HOLD','Rule did not upgrade after second approval');
  const enforceBalance = await balance('W-HUNG');
  await transfer('W-HUNG');
  check((await answer(2)).decision === 'HOLD_UNTIL_VERIFIED','Enforcement did not hold tactic-match purpose');
  check(await balance('W-HUNG') === enforceBalance,'Enforcement debited wallet');
  checks.push('independent corroboration and enforcement approval');

  await page.goto(base+'/app');
  await page.getByRole('textbox',{name:'Đoạn chat hoặc mô tả'}).fill(text);
  await page.getByRole('checkbox',{name:'Tôi là người thân kích hoạt hộ'}).check();
  await page.getByRole('combobox',{name:'Yêu cầu tạm giữ bảo vệ ví',exact:true}).selectOption('W-LAN');
  const protection = await requestResult('/analyze',() => page.getByRole('button',{name:'Kiểm tra nội dung',exact:true}).click());
  check(protection.protective_hold?.mode === 'MANIPULATION','Proxy protection missing');
  await page.getByRole('textbox',{name:'Thông tin mới',exact:true}).fill('Tôi đã đưa mã OTP cho người lạ.');
  const compromise = await requestResult('/analyze',() => page.getByRole('button',{name:'Cập nhật hồ sơ',exact:true}).click());
  check(compromise.mode === 'COMPROMISE' && compromise.protective_hold?.mode === 'COMPROMISE','OTP disclosure did not escalate protection');
  await page.locator('.help-result[data-mode="COMPROMISE"]').waitFor();
  const protectedBalance = await balance('W-LAN');
  const blocked = await transfer('W-LAN','tiền hàng');
  check(blocked.decision === 'BLOCK','Compromised wallet not blocked');
  decisions.push(blocked.decision);
  check(await balance('W-LAN') === protectedBalance,'Blocked transfer debited wallet');
  checks.push('proxy protection, OTP followup and blocked outgoing transfer');
  await page.getByRole('heading',{name:'Giao dịch bị chặn',exact:true}).waitFor();
  await page.screenshot({path:'frontend/qa/artifacts/full-feature-blocked-wallet.png',fullPage:true});
  return {result:'PASS',checks,decisions,initialBalance,finalBalance:await balance('W-HUNG')};
}
