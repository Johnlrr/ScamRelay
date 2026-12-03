async (page) => {
  page.setDefaultTimeout(12000);
  const base = new URL(page.url()).origin;
  if (!['127.0.0.1','localhost'].includes(new URL(base).hostname)) throw new Error('Local QA only');
  const check = (ok, label) => { if (!ok) throw new Error(label); };
  const capture = async name => {
    for(const [size,width,height] of [['desktop',1440,1000],['mobile',390,844]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(350);
      await page.screenshot({path:`frontend/qa/artifacts/depth/${name}-${size}.png`,fullPage:!(await page.locator('[role=dialog]').count()),animations:'disabled'});
    }
    await page.setViewportSize({width:1440,height:1000});
  };
  await page.goto(base);
  const seed = await page.evaluate(async () => {
    const session = await (await fetch('/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'judge_01', password: 'local-demo-only' }) })).json();
    sessionStorage.setItem('scamrelay-demo-session', JSON.stringify(session));
    const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token };
    const post = async (path, body = {}) => (await fetch(path, { method: 'POST', headers, body: JSON.stringify(body) })).json();
    await post('/v1/demo/reset');
    const incident = await post('/v1/incidents/analyze', { text: 'Có người tự xưng cán bộ thuế yêu cầu phí xác minh hộ kinh doanh.', consent_handoff: true });
    const row = await post('/v1/fraudops/rules/compile', { incident_id: incident.incident_id });
    const regression = await post(`/v1/fraudops/rules/${row.rule_id}/regression-test`);
    return { ruleId: row.rule_id, before: regression.benign_flagged };
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base + '/ops');
  await page.locator('.ops-sidebar .list-item').first().click();
  await page.waitForFunction(()=>document.activeElement?.matches('.case-masthead h1'));
  const approve = page.getByRole('button', { name: 'Duyệt luật', exact: true });
  check(await approve.isDisabled(), 'Approval must remain locked before refinement');
  await page.screenshot({ path: 'frontend/qa/artifacts/depth/case-review-flagged-desktop.png', fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Đề xuất cách sửa', exact: true }).click();
  await page.getByRole('button', { name: 'Xem bản sửa', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  check(await dialog.getByRole('textbox', { name: 'Cụm loại trừ', exact: true }).isVisible(), 'Manual alternatives remain inspectable');
  await capture('rule-editor');
  await dialog.getByRole('button',{name:'Đóng',exact:true}).click();
  await page.locator('[role=dialog]').waitFor({state:'detached'});
  check(await page.evaluate(()=>document.activeElement!==document.body && document.activeElement.checkVisibility()),'Removed suggestion must restore focus to a visible target');
  await page.getByRole('button',{name:'Sửa bản nháp',exact:true}).click();
  await dialog.getByRole('button', { name: 'Lưu và kiểm thử lại', exact: true }).click();
  await page.locator('[role=dialog]').waitFor({state:'detached'});
  await page.locator('.comparison-values').waitFor();
  check((await page.locator('.before-value strong').innerText()) === String(seed.before), 'Before metric must come from measured prior version');
  check((await page.locator('.after-value strong').innerText()) === '0', 'After metric must come from measured saved version');
  // Contract fixtures exercise presentation guards only; restore the real result before captures.
  await page.getByRole('button',{name:'Sửa bản nháp',exact:true}).click();
  const regressionPath=`**/v1/fraudops/rules/${seed.ruleId}/regression-test`;
  await page.route(regressionPath,async route=>{
    const response=await route.fetch(), value=await response.json();
    await route.fulfill({response,json:{...value,benign_checked:value.benign_checked+1}});
  });
  await dialog.getByRole('button',{name:'Chạy kiểm thử',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('.comparison-values'));
  await page.unroute(regressionPath);
  await page.route(regressionPath,async route=>{
    const response=await route.fetch(), value=await response.json();
    await route.fulfill({response,json:{...value,benign_flagged:2}});
  });
  await dialog.getByRole('button',{name:'Chạy kiểm thử',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.after-value strong')?.textContent==='2');
  check(await page.locator('.after-value strong').evaluate(node=>getComputedStyle(node).color)==='rgb(245, 216, 164)','Nonzero after-value must use the warning state');
  await page.unroute(regressionPath);
  await dialog.getByRole('button',{name:'Chạy kiểm thử',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.after-value strong')?.textContent==='0');
  await dialog.getByRole('button',{name:'Đóng',exact:true}).click();
  await page.locator('[role=dialog]').waitFor({state:'detached'});
  await capture('case-review-refined');
  await page.getByRole('radio', { name: 'Hỏi mục đích', exact: true }).check();
  await approve.click();
  await page.locator('.activation-card').waitFor();
  await capture('active-rule');
  await page.goto(base+'/wallet');
  await page.getByRole('combobox',{name:'Người nhận',exact:true}).selectOption('ACC-OLD-7731');
  await page.getByRole('spinbutton',{name:'Số tiền (đ)'}).fill('1200000');
  await page.getByRole('textbox',{name:'Nội dung chuyển khoản',exact:false}).fill('xac thuc ho so cap nhat thue HKD');
  await page.getByRole('button',{name:'Kiểm tra và chuyển',exact:true}).click();
  await dialog.waitFor();
  await capture('wallet-challenge');
  await dialog.getByRole('radio').nth(2).check();
  await dialog.getByRole('button',{name:'Xác nhận mục đích',exact:true}).click();
  await page.locator('.outcome').waitFor();
  await page.locator('[role=dialog]').waitFor({state:'detached'});
  await capture('wallet-intervention');
  const second = await page.evaluate(async()=>{
    const session=JSON.parse(sessionStorage.getItem('scamrelay-demo-session'));
    const headers={'Content-Type':'application/json',Authorization:'Bearer '+session.access_token};
    const post=async(path,body={})=>(await fetch(path,{method:'POST',headers,body:JSON.stringify(body)})).json();
    const incident=await post('/v1/incidents/analyze',{text:'Có người tự xưng cán bộ thuế yêu cầu phí xác minh hộ kinh doanh.',consent_handoff:true});
    const rule=await post('/v1/fraudops/rules/compile',{incident_id:incident.incident_id});
    await post(`/v1/fraudops/rules/${rule.rule_id}/regression-test`);
    return rule.rule_id;
  });
  await page.goto(base+'/ops');
  await page.locator('.ops-sidebar button').filter({hasText:second}).click();
  await page.locator('.regression-results').waitFor();
  check(await page.locator('.comparison-values').count()===0,'An unrelated rule must not inherit the prior comparison');
  return { result: 'PASS', checks: ['approve locked before edit', 'real fix alternatives', 'edit/retest', 'measured before/after', 'conditional activation','case selection and removed-trigger focus','wallet challenge and intervention','comparison isolated between rules','denominator mismatch hides comparison (contract fixture)','nonzero result uses warning (contract fixture)'], before: seed.before };
}
