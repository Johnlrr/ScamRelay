async page => {
  const base = new URL(page.url()).origin;
  if (!['127.0.0.1','localhost'].includes(new URL(base).hostname)) throw new Error('Local QA only');
  page.setDefaultTimeout(12000);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(base);
  await page.evaluate(async()=>{
    const response=await fetch('/v1/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'judge_01',password:'local-demo-only'})});
    if(!response.ok)throw new Error('Local login failed');
    sessionStorage.setItem('scamrelay-demo-session',JSON.stringify(await response.json()));
  });
  const layouts=[];
  for(const width of [1440,390]) {
    await page.setViewportSize({width,height:width===390 ? 844 : 1000});
    let release;
    const ready = new Promise(resolve=>{release=resolve;});
    let requested=false;
    const delay = async route=>{requested=true;await ready;await route.continue();};
    await page.route('**/v1/wallets',delay);
    try {
      await page.goto(base+'/wallet');
      await page.waitForFunction(()=>document.querySelector('.wallet-device'));
      await page.evaluate(()=>document.fonts.ready);
      if(!requested)await page.waitForRequest('**/v1/wallets');
      const loading=await page.locator('.wallet-device').boundingBox();
      const formLoading=await page.locator('.wallet-form').boundingBox();
      if(await page.getByRole('button',{name:'Kiểm tra và chuyển',exact:true}).isEnabled())throw new Error('Cannot transfer before wallet loads');
      await page.screenshot({path:`frontend/qa/artifacts/r4/wallet-loading-${width}.png`,fullPage:true,animations:'disabled'});
      release();
      await page.waitForFunction(()=>document.querySelector('.wallet-account select:not(:disabled)') && document.querySelector('.balance-card strong')?.textContent !== '—');
      const loaded=await page.locator('.wallet-device').boundingBox();
      const formLoaded=await page.locator('.wallet-form').boundingBox();
      layouts.push({width,loadingHeight:loading.height,loadedHeight:loaded.height,formShift:(formLoaded.y-loaded.y)-(formLoading.y-loading.y)});
      await page.screenshot({path:`frontend/qa/artifacts/r4/wallet-loaded-${width}.png`,fullPage:true,animations:'disabled'});
      if(Math.abs(loaded.height-loading.height)>1 || Math.abs(layouts.at(-1).formShift)>1)throw new Error('Wallet changes size after fetch: '+JSON.stringify(layouts.at(-1)));
      if(width===390)await page.getByRole('button',{name:'Xem so sánh',exact:true}).click();
      const toggle=page.getByRole('checkbox',{name:'Hiện so sánh hai lớp bảo vệ',exact:true});
      if(!await toggle.isVisible() || !await toggle.isChecked() || await toggle.locator('xpath=ancestor::details').count())throw new Error('Important comparison is hidden or off');
      const info=page.getByRole('button',{name:'Giải thích so sánh hai lớp bảo vệ',exact:true});
      if(width===1440) {
        await info.hover();
        await page.getByRole('tooltip').waitFor();
        await page.mouse.move(0,0);
        await page.getByRole('tooltip').waitFor({state:'detached'});
      }
      await info.click();
      const explanation=page.getByRole('tooltip');
      await explanation.waitFor();
      if(!(await explanation.innerText()).includes('không phải hai lần chuyển tiền'))throw new Error('Comparison explanation missing');
      const bounds=await explanation.boundingBox();
      if(bounds.x<0 || bounds.y<0 || bounds.x+bounds.width>width)throw new Error('Information popup leaves viewport');
      if(!await explanation.evaluate(node=>{
        const r=node.getBoundingClientRect();
        return [r.top+8,r.bottom-8].every(y=>node.contains(document.elementFromPoint(r.left+r.width/2,y)));
      }))throw new Error('Information text is clipped behind the parent dialog');
      await page.screenshot({path:`frontend/qa/artifacts/r4/comparison-info-${width}.png`,fullPage:true,animations:'disabled'});
      await page.keyboard.press('Escape');
      await explanation.waitFor({state:'detached'});
      if(width===390) {
        if(!await page.getByRole('dialog',{name:'Cùng một giao dịch',exact:true}).isVisible())throw new Error('Escape closed parent dialog before tooltip');
        await page.keyboard.press('Escape');
      }
    } finally { release();await page.unroute('**/v1/wallets',delay); }
  }
  return {result:'PASS',checks:['wallet and form reserve loaded geometry before fetch','comparison visible and on by default','information hover, tap, Escape, viewport bounds','mobile Escape preserves parent dialog'],layouts};
}
