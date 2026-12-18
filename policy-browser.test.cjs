const {withBrowser}=require('./browser-helper.cjs');
withBrowser(async(page,url,assert)=>{
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await page.route('**/api/config',r=>r.fulfill({json:{enabled:false}}));
 for(const width of [390,1280]){
  await page.setViewportSize({width,height:844});
  for(const source of ['index.html','customer.html']){
   await page.goto(url+source);
   await page.getByRole('link',{name:'Customer policies',exact:true}).click({timeout:5000});
   await page.waitForURL(url+'policies.html',{timeout:5000});
   const headings=await page.locator('h2').allTextContents();
   assert.equal(headings.length,9);
   for(const topic of ['Refund policy','Privacy policy','Data retention and deletion','Customer support and privacy enquiries']){
    assert.ok(headings.some(title=>title.endsWith(topic)),topic);
   }
   const contact=page.locator('a[href^="mailto:"]');
   assert.ok(await contact.isVisible());
   assert.equal(await contact.getAttribute('href'),'mailto:'+await contact.innerText());
   const back=page.getByRole('link',{name:source==='index.html'?'Home':'Account',exact:true}).last();
   await back.click({timeout:5000});
   await page.waitForURL(url+source,{timeout:5000});
   console.log(width,source,'policy round trip passed');
  }
 }
},{root:'dist'});
