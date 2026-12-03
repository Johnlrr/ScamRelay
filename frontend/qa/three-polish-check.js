async page=>{
  const base='http://127.0.0.1:8011';
  const check=(ok,message)=>{if(!ok)throw new Error(message);};
  await page.route('**/*',route=>route.continue());
  await page.setViewportSize({width:1440,height:900});
  await page.goto(base+'/?polish='+Date.now());
  await page.evaluate(async()=>{
    const login=await fetch('/v1/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'judge_01',password:'local-demo-only'})});
    if(!login.ok)throw new Error('Local fixture login failed');
    const session=await login.json();sessionStorage.setItem('scamrelay-demo-session',JSON.stringify(session));
    const headers={'Content-Type':'application/json',Authorization:'Bearer '+session.access_token};
    const post=async(path,body={})=>{const response=await fetch(path,{method:'POST',headers,body:JSON.stringify(body)});if(!response.ok)throw new Error('Local fixture request failed');return response.json();};
    await post('/v1/demo/reset');
    const incident=await post('/v1/incidents/analyze',{text:'Có người tự xưng cán bộ thuế yêu cầu phí xác minh hộ kinh doanh.',consent_handoff:true});
    const rule=await post('/v1/fraudops/rules/compile',{incident_id:incident.incident_id});
    await post(`/v1/fraudops/rules/${rule.rule_id}/regression-test`);
  });
  await page.goto(base+'/ops');await page.locator('.ops-sidebar .list-item').first().click();
  await page.getByRole('button',{name:'Sửa bản nháp',exact:true}).click();
  const dialog=page.getByRole('dialog');const primary=dialog.locator('.surface-footer .button.primary');
  for(const [width,height] of [[1440,900],[390,844],[320,640]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(300);
    const before=await primary.boundingBox();
    check(before && before.y>=0 && before.y+before.height<=height,'Editor action visible at '+width);
    await dialog.locator('.surface-body').evaluate(node=>{node.scrollTop=node.scrollHeight;});
    const after=await primary.boundingBox();
    check(Math.abs(after.y-before.y)<2,'Footer stays fixed while body scrolls');
    await dialog.locator('.surface-body').evaluate(node=>{node.scrollTop=0;});
    if(width===1440 || width===390)await dialog.screenshot({path:`frontend/qa/artifacts/depth/editor-footer-${width===1440?'desktop':'mobile'}.png`});
  }
  const remove=dialog.locator('.exclusion-editor .phrase-remove');const count=await remove.count();
  check(count>0 && (await remove.first().innerText()).trim()==='','Delete uses only an icon');
  check(await remove.first().evaluate(node=>node.getBoundingClientRect().width>=44 && node.getBoundingClientRect().height>=44),'Delete touch target');
  await remove.first().focus();await page.keyboard.press('Enter');
  check(await remove.count()===count-1,'Keyboard delete removes exactly one phrase');
  await dialog.getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
  await dialog.getByRole('button',{name:'Đóng',exact:true}).click();
  await page.setViewportSize({width:390,height:844});await page.goto(base+'/demo');
  await page.getByRole('button',{name:'Bắt đầu demo',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Xác nhận đặt lại',exact:true}).click();
  await page.locator('.demo-guide').waitFor();
  const guide=await page.locator('.demo-guide').boundingBox();const toolbar=await page.locator('.demo-toolbar').boundingBox();
  check(guide.height+toolbar.height<180,'Mobile demo header is compact');
  check(await page.locator('.conversation>.page-intro').evaluate(node=>getComputedStyle(node,'::before').display==='none'),'Duplicate mobile breadcrumb removed');
  await page.screenshot({path:'frontend/qa/artifacts/depth/demo-compact-mobile.png'});
  await page.getByRole('button',{name:'Xem 5 bước và hướng dẫn',exact:true}).click();
  check(await page.getByRole('dialog').locator('.demo-mobile-brief').isVisible(),'Brief remains available in guide');
  await page.keyboard.press('Escape');
  return {result:'PASS',checks:['fixed editor footer at desktop and two mobile sizes','44px icon delete and keyboard behavior','compact demo header','breadcrumb removed on mobile','full guide remains available'],mobileHeaderHeight:guide.height+toolbar.height};
}
