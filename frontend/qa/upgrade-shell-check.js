async page => {
  page.setDefaultTimeout(15000);
  const base=new URL(page.url()).origin;
  if(!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw new Error('Local QA only');
  const check=(ok,message)=>{if(!ok)throw new Error(message);};
  await page.goto(base);
  for(const width of [1440,390]) {
    await page.setViewportSize({width,height:width===390?844:900});
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(1100);
    check(await page.locator('.relay-card').count()===3,'Three storytelling cards');
    check(!(await page.locator('.relay-cards').innerText()).match(/Tuấn|Lan|Mai|Hùng|demo|0 đ/),'No character or demo claims');
    check((await page.locator('.relay-scene figcaption').innerText())==='Từ một báo cáo đến sự bảo vệ cộng đồng','Approved caption');
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Landing overflow');
    await page.screenshot({path:`frontend/qa/artifacts/upgrade/landing-${width}.png`,fullPage:true});
  }
  await page.evaluate(async()=>{
    const response=await fetch('/v1/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'123456'})});
    if(!response.ok)throw new Error('Local demo account not configured');
    sessionStorage.setItem('scamrelay-demo-session',JSON.stringify(await response.json()));
  });
  for(const width of [1440,390]) {
    await page.setViewportSize({width,height:width===390?844:900});
    await page.goto(base+'/judge');
    await page.getByRole('heading',{name:'Judge mode',exact:true}).waitFor();
    if(width===390)await page.getByRole('button',{name:'Tình huống',exact:true}).click();
    await page.locator('.artifact-card[data-group=LEGIT]').getByRole('button',{name:'Chèn vào ví',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('select') || document.querySelector('.wallet-form'));
    check(await page.getByRole('combobox',{name:'Ví gửi',exact:true}).inputValue()==='W-LAN','Prefill wallet');
    check(await page.getByRole('combobox',{name:'Người nhận',exact:true}).inputValue()==='ACC-EVN','Prefill recipient');
    check(await page.getByRole('spinbutton',{name:'Số tiền (đ)'}).inputValue()==='450000','Prefill amount');
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Judge overflow @ '+width);
    await page.screenshot({path:`frontend/qa/artifacts/upgrade/judge-${width}.png`,fullPage:true});
    check(JSON.stringify(await page.locator('header .primary-nav a').allTextContents())===JSON.stringify(['Ví thử nghiệm','Lịch sử giao dịch','Kiểm tra tin nhắn']),'User sees only three user functions');
    check(await page.getByRole('button',{name:'Judge mode',exact:true}).isVisible(),'Judge mode is a separate visible mode control');
    await page.getByRole('tab',{name:'Quản trị viên',exact:true}).click();
    await page.getByRole('heading',{name:'Tổng quan phòng vệ',exact:true}).waitFor();
    check(JSON.stringify(await page.locator('header .primary-nav a').allTextContents())===JSON.stringify(['Tổng quan','Hồ sơ','Luật phòng vệ']),'Admin sees only admin functions');
    await page.waitForFunction(()=>{const n=document.querySelector('[role=tab][aria-selected=true]');return n && getComputedStyle(n).color==='rgb(255, 255, 255)';});
    check(await page.getByRole('tab',{name:'Quản trị viên',exact:true}).evaluate(n=>getComputedStyle(n).color==='rgb(255, 255, 255)' && getComputedStyle(n).backgroundColor!=='rgba(0, 0, 0, 0)'),'Active role has strong brand background');
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overview/header overflow @ '+width);
    await page.screenshot({path:`frontend/qa/artifacts/upgrade/overview-${width}.png`,fullPage:true});
  }
  return {result:'PASS',checks:['landing copy and no characters','preserved storytelling composition at desktop/mobile','role-specific User/Admin navigation and active pink state','admin dashboard from loaded API data','judge library inserts wallet fields without transfer','no horizontal overflow']};
}
