async page => {
  const base=new URL(page.url()).origin;
  if(!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw new Error('Local QA only');
  page.setDefaultTimeout(12000);
  const checks=[];
  const inspect=async(label,expected)=>{
    await page.getByRole('button',{name:label,exact:true}).click();
    const tip=page.getByRole('tooltip');
    await tip.waitFor();
    if(!(await tip.innerText()).includes(expected))throw new Error('Missing explanation: '+label);
    if(!await tip.evaluate(n=>{const r=n.getBoundingClientRect();return [r.top+8,r.bottom-8].every(y=>n.contains(document.elementFromPoint(r.left+r.width/2,y)));}))throw new Error('Clipped explanation: '+label);
    if(page.viewportSize().width===390)await page.screenshot({path:`frontend/qa/artifacts/r6/info-extra-${checks.length}.png`,animations:'disabled'});
    await page.keyboard.press('Escape');
    await tip.waitFor({state:'detached'});
    checks.push(label+' @ '+page.viewportSize().width);
  };
  await page.setViewportSize({width:1440,height:1000});
  await page.goto(base+'/ops');
  await page.locator('.ops-sidebar .list-item').first().click();
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:width===390?844:1000});
    await inspect('Giải thích kết quả kiểm thử luật','không phải đánh giá của mô hình');
    await inspect('Giải thích giai đoạn và thời hạn áp dụng','báo cáo độc lập');
  }
  await page.goto(base+'/app');
  await page.getByRole('textbox',{name:'Đoạn chat hoặc mô tả'}).fill('Có người tự xưng cán bộ thuế yêu cầu phí xác minh hộ kinh doanh.');
  await page.getByRole('combobox',{name:'Yêu cầu tạm giữ bảo vệ ví',exact:true}).selectOption('W-LAN');
  await page.getByRole('button',{name:'Kiểm tra nội dung',exact:true}).click();
  await page.getByRole('button',{name:'Giải thích biện pháp bảo vệ ví',exact:true}).waitFor();
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:width===390?844:1000});
    await inspect('Giải thích biện pháp bảo vệ ví','không khóa hay giữ tiền trong tài khoản ngân hàng thật');
  }
  return {result:'PASS',checks};
}
