import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';
import {chromium} from 'playwright';
const root=process.cwd(),checks=[],runtimeErrors=[],out=process.env.PORTAL_REPORT_DIR||path.join(root,'test-results');fs.mkdirSync(out,{recursive:true});
const watchdog=setTimeout(()=>{console.error('Browser check exceeded 180 seconds');process.exit(1)},180000);
const browser=await chromium.launch({headless:true,...(process.env.PORTAL_CHROME_PATH?{executablePath:process.env.PORTAL_CHROME_PATH}:fs.existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{})});
const apps=[{rowIdx:1,name:'Koo Mean Blog',url:'https://blog.koomean.com/',icon:'fab fa-github',description:'แบ่งปันเรื่องราวและเทคโนโลยี',group:'public',starred:true},{rowIdx:2,name:'Case A',url:'https://example.invalid/Docs',icon:'fas fa-star',description:'A & B',group:'public'}, {rowIdx:3,name:'Case B',url:'https://example.invalid/docs',icon:'safari',description:'คนละ URL ตัวใหญ่ตัวเล็ก',group:'public'},{rowIdx:4,name:'VeryLongApplicationNameWithoutSpaces'.repeat(6),url:'https://example.invalid/long',icon:'unknown',description:'คำอธิบายยาว'.repeat(35),group:'long'.repeat(30),starred:true},{rowIdx:5,name:'<img src=x onerror="window.__xss=1">',url:'https://example.invalid/escape',icon:'fab fa-github\" onclick=\"window.__xss=1',description:'<script>alert(1)</script>',group:'public'},{rowIdx:6,name:'Unsafe JS',url:'javascript:window.__xss=1',group:'public'},{rowIdx:7,name:'Credential URL',url:'https://name:password@example.invalid',group:'public'}];
const links=[{title:'Facebook (Wachirawich Kripindakul)',url:'https://example.invalid/social',icon:'fab fa-facebook',group:'public'},{title:'YouTube',url:'https://example.invalid/youtube',icon:'fab fa-youtube',group:'public'},{title:'Unsafe Link',url:'javascript:window.__xss=1',group:'public'}];
const user={email:'fixture@example.invalid',name:'VeryLongAccountNameWithoutSpaces'.repeat(4),role:'admin',pic:''};
const token=role=>'x.'+Buffer.from(JSON.stringify({email:user.email,exp:Math.floor(Date.now()/1000)+3600,role})).toString('base64url')+'.x';
function ok(name,value=true){assert.ok(value,name);checks.push(name);console.log('PASS '+name)}
async function setup(options={}){
 const context=await browser.newContext({viewport:options.viewport||{width:1440,height:960},isMobile:!!options.mobile,hasTouch:!!options.mobile,...(options.storageState?{storageState:options.storageState}:{}),colorScheme:options.colorScheme||'dark',reducedMotion:options.reduced?'reduce':'no-preference'});const page=await context.newPage();
 if(options.preferences)await page.addInitScript(value=>{if(!localStorage.getItem('koomean_portal_prefs_v3'))localStorage.setItem('koomean_portal_prefs_v3',JSON.stringify(value))},options.preferences);
 if(options.rawPreferences)await page.addInitScript(value=>localStorage.setItem('koomean_portal_prefs_v3',value),options.rawPreferences);
 if(options.clock)await page.clock.install();
 if(options.blockAutoplay)await page.addInitScript(()=>{const play=HTMLMediaElement.prototype.play;let blocked=false;HTMLMediaElement.prototype.play=function(){if(!blocked){blocked=true;return Promise.reject(new DOMException('Autoplay disabled','NotAllowedError'))}return play.call(this)}});
 const calls=[],errors=[],consoleErrors=[],media=[];page.on('request',r=>{if(r.resourceType()==='media')media.push(r.url())});let signedRole='admin',rateLimited=false,requiresRegistration=false,registered=false,maintenance=false,gate=null,anonymousGate=null,initialToolbarY=null;
 const fixtures=apps.map(app=>({...app}));
 let releaseInitial=()=>{},initialStarted=()=>{},bootstrapCount=0;
 const initialResponse=options.holdInitial?new Promise(resolve=>{releaseInitial=resolve}):null;
 const initialReady=options.holdInitial?new Promise(resolve=>{initialStarted=resolve}):null;
 function delayedGate(){let resolve,started,finished;const promise=new Promise(r=>resolve=r),ready=new Promise(r=>started=r),settled=new Promise(r=>finished=r);return{promise,started,finished,handle:{release:resolve,ready,settled}};}
 page.on('pageerror',e=>{errors.push(e.message);runtimeErrors.push(e.message)});page.on('console',e=>{if(e.type()==='error')consoleErrors.push(e.text())});
 if(options.storage)await page.addInitScript(()=>{localStorage.setItem('koomean_portal_session_v2',JSON.stringify({token:'legacy-private-token',user:{role:'admin',email:'old@example.invalid'}}))});
 if(options.blockStorage)await page.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Unavailable')};Storage.prototype.getItem=()=>{throw new DOMException('Unavailable')};Storage.prototype.removeItem=()=>{throw new DOMException('Unavailable')}});
 await page.route('https://koomean.com/**',async r=>{
  const url=new URL(r.request().url());
  let file=path.resolve(root,'.'+url.pathname),status=200;
  if(!file.startsWith(root+'/')&&file!==root)return r.fulfill({status:404,body:'missing'});
  if(fs.existsSync(file)&&fs.statSync(file).isDirectory()){
   if(!url.pathname.endsWith('/'))return r.fulfill({status:308,headers:{location:url.pathname+'/'+url.search}});
   file=path.join(file,'index.html');
  }
  if(!fs.existsSync(file)){file=path.join(root,'404.html');status=404;}
  return r.fulfill({status,path:file});
 });
 await page.route('https://koomean-status.meanchannel52.workers.dev/api/presence', r=>r.fulfill({status:204,headers:{'access-control-allow-origin':'https://koomean.com','access-control-allow-methods':'POST','access-control-allow-headers':'Content-Type'}}));
 await page.route('https://accounts.google.com/gsi/client',async r=>{calls.push({action:'google'});if(options.googleDelay)await new Promise(resolve=>setTimeout(resolve,options.googleDelay));return r.fulfill({contentType:'application/javascript',body:`window.google={accounts:{id:{initialize:()=>{},renderButton:element=>{const b=document.createElement('button');b.textContent='Google fixture sign-in';element.appendChild(b)},disableAutoSelect:()=>{}}}}`})});
 await page.route('https://thesvg.org/**',r=>r.request().url().includes('registry')?r.fulfill({json:options.logoRegistry??[{title:'GitHub',slug:'github'},{title:'Google',slug:'google'},{title:'Notion',slug:'notion'},{title:'OpenAI',slug:'openai'},{title:'Malicious',slug:'javascript:alert(1)'}]}):r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="10" fill="#888"/></svg>'}));
 await page.route('https://koomean-proxy.meanchannel52.workers.dev/**',async r=>{
  const params=new URLSearchParams(r.request().postData()),action=params.get('action');calls.push({action,authenticated:params.has('idToken'),params:Object.fromEntries([...params].filter(([key])=>key!=='idToken'))});
  if(action==='maintenanceStatus')return r.fulfill({json:{maintenance:{active:maintenance,note:'ทดสอบปิดปรับปรุง',reopenAt:Date.now()+60000}}});
  if(action==='bootstrap'){
   const authenticated=params.has('idToken'),firstBootstrap=bootstrapCount++===0;
   if(!authenticated && initialToolbarY===null)initialToolbarY=(await page.locator('.toolbar').boundingBox())?.y??null;
   const data={applications:options.emptyBootstrap?[]:fixtures.filter(app=>authenticated||app.group==='public').concat(authenticated?[{rowIdx:99,name:'PrivateAdmin',url:'https://example.invalid/private',group:signedRole}]:[]),links:options.emptyBootstrap?[]:links,user:authenticated?{...user,role:signedRole}:{role:'public'},allUsers:authenticated&&signedRole==='admin'?[{...user,email:'x'.repeat(120)+'@example.invalid'}]:[]};
   if(authenticated&&requiresRegistration&&!registered)data.requireRegistration=true;
   if(firstBootstrap&&initialResponse){initialStarted();await initialResponse;}
   const held=authenticated?gate:anonymousGate;
   if(held){if(authenticated)gate=null;else anonymousGate=null;held.started();await held.promise;}
   try{return await r.fulfill(rateLimited?{status:429,headers:{'Retry-After':'90'},json:{message:'Slow down'}}:options.bootstrapFailure?{status:503,json:{message:'Fixture bootstrap unavailable'}}:{json:data})}catch{return}finally{held?.finished();}
  }
  if(action==='register'){registered=true;return r.fulfill({json:{success:true}})}
  if(action==='updateUserName')return r.fulfill({json:{success:true,name:params.get('newName')}});
  if(action==='addApplication'||action==='updateApplication'){
   const rowIdx=action==='addApplication'?Math.max(...fixtures.map(app=>app.rowIdx))+1:Number(params.get('rowIdx'));
   const entry={rowIdx,name:params.get('name'),url:params.get('url'),icon:params.get('icon'),group:params.get('group')};
   if(action==='addApplication')fixtures.push(entry);
   else Object.assign(fixtures.find(app=>app.rowIdx===rowIdx),entry);
  }
  return r.fulfill({json:{success:true}});
 });
 const navigation=await page.goto('https://koomean.com'+(options.path||'/'),{waitUntil:'domcontentloaded'});
 if(initialReady)await initialReady;else await page.waitForFunction(()=>document.querySelector('#applications').getAttribute('aria-busy')==='false');
 return {page,context,calls,errors,consoleErrors,media,navigation,get initialToolbarY(){return initialToolbarY},setRole:role=>signedRole=role,setRate:v=>rateLimited=v,setRegistration:v=>requiresRegistration=v,setMaintenance:v=>maintenance=v,releaseInitial,delayNext:()=>{gate=delayedGate();return gate.handle},delayNextAnonymous:()=>{anonymousGate=delayedGate();return anonymousGate.handle},login:async(role='admin')=>{signedRole=role;await page.evaluate(token=>window.handleGoogleCredential({credential:token}),token(role));await page.waitForFunction(()=>document.querySelector('#applications').getAttribute('aria-busy')==='false');}};
}
async function within(page,selector){return page.locator(selector).evaluateAll(nodes=>nodes.filter(e=>e.offsetParent!==null).map(e=>{const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();return{selector:e.className||e.id,right:r.right,left:r.left,width:r.width,parentRight:p.right,parentLeft:p.left,scroll:e.scrollWidth,client:e.clientWidth}}).filter(r=>r.right>r.parentRight+2||r.left<r.parentLeft-2))}
async function go(page,route){
 if(new URL(page.url()).pathname===route)return;
 if(!await page.locator('.portal-sidebar').isVisible())await page.locator('#menu-toggle').click();
 await page.locator(`.portal-sidebar ${route==='/help/'?'.sidebar-bottom':'.side-nav'} [data-route="${route}"]`).click();
 await page.waitForURL('https://koomean.com'+route);
 await page.waitForFunction(path=>document.documentElement.dataset.route===path,route);
}
async function close(page){
 if(await page.locator('.modal-backdrop.open').count()){
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('.modal-backdrop.open'));
 }else await go(page,'/');
}
async function setPlayback(page, selector, enabled){
 await go(page,'/settings/');await page.locator(selector).setChecked(enabled);await go(page,'/');
 if(selector==='#marquee-enabled')await page.waitForFunction(enabled=>{
  const section=document.getElementById('marquee-section'),rail=document.getElementById('marquee-track');
  return !section.classList.contains('offscreen')&&getComputedStyle(rail).animationPlayState===(enabled?'running':'paused');
 },enabled);
}

try{
 const mobileNav=await setup({mobile:true,viewport:{width:390,height:844},path:'/settings/'});
 const navPage=mobileNav.page, menuButton=navPage.locator('#menu-toggle'), themeButton=navPage.locator('#theme-toggle');
 const statusLink=navPage.getByRole('link',{name:'Status Check',exact:true});
 ok('Status Check opens the public status page independently',await statusLink.evaluate(a=>a.href==='https://status.koomean.com/'&&a.target==='_blank'&&a.relList.contains('noopener')&&a.relList.contains('noreferrer')));
 for(const width of [320,390,768,1440]){
  await navPage.setViewportSize({width,height:844});
  ok('Status Check is reachable and the header fits at '+width,await statusLink.evaluate(a=>{
   const rect=a.getBoundingClientRect();
   return rect.width>=40&&rect.height>=40&&a.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2))&&document.querySelector('#auth-btn').getBoundingClientRect().right<=innerWidth;
  }));
 }
 await navPage.setViewportSize({width:390,height:844});
 await menuButton.press('Enter');
 ok('Opening mobile navigation focuses the current page',await navPage.evaluate(()=>document.activeElement.matches('.side-nav [data-route="/settings/"]')));
 await navPage.keyboard.press('Escape');
 ok('Escape collapses navigation and restores keyboard focus',await menuButton.getAttribute('aria-expanded')==='false'&&await menuButton.evaluate(b=>b===document.activeElement));
 await menuButton.tap();
 await themeButton.tap();
 ok('A tap outside the menu closes it and activates the tapped action',await menuButton.getAttribute('aria-expanded')==='false'&&await navPage.locator('#portal-sidebar').isHidden());
 ok('Quick theme change uses the applied system color and updates Settings',await navPage.locator('[data-theme-value="light"]').getAttribute('aria-pressed')==='true'&&await themeButton.getAttribute('aria-label')==='เปลี่ยนเป็นธีมมืด'&&await themeButton.locator('use').getAttribute('href')==='#ui-moon');
 await navPage.locator('[data-language-value="en"]').click();
 ok('Quick theme action follows language changes',await themeButton.getAttribute('title')==='Switch to dark theme');
 await themeButton.tap();
 await navPage.reload();
 await navPage.waitForFunction(()=>document.documentElement.dataset.themePreference==='dark');
 ok('Quick theme setting persists and names the opposite action',await themeButton.getAttribute('aria-label')==='Switch to light theme'&&await themeButton.locator('use').getAttribute('href')==='#ui-sun');
 await navPage.locator('[data-theme-value="auto"]').click();
 await navPage.emulateMedia({colorScheme:'light'});
 await navPage.waitForFunction(()=>document.documentElement.dataset.theme==='light');
 ok('System mode tracks changes after a manual toggle',await navPage.locator('[data-theme-value="auto"]').getAttribute('aria-pressed')==='true'&&await themeButton.getAttribute('aria-label')==='Switch to dark theme');
 await go(navPage,'/');
 await navPage.evaluate(()=>document.fonts.ready);
 ok('Phone home screen exposes the first app and search without scrolling',await navPage.evaluate(()=>document.querySelector('.app-card').getBoundingClientRect().bottom<=innerHeight && document.querySelector('#app-search').getBoundingClientRect().top>0));
 ok('One public group needs no selector or repeated heading',await navPage.locator('#group-filter').isHidden()&&await navPage.locator('.group-head').first().isHidden());
 await mobileNav.context.close();

 const logos=await setup({logoRegistry:{icons:Array.from({length:130},(_,i)=>({
  title:`Fixture logo ${i}`,slug:`fixture-logo-${i}`,categories:['Design']
 }))}});
 const logoPage=logos.page;
 await logos.login();
 await go(logoPage,'/admin/');
 await logoPage.locator('#choose-logo-btn').click();
 await logoPage.waitForSelector('.logo-result');
 ok('An admin can choose a logo file from the logo dialog',await logoPage.locator('#logo-upload').isVisible());
 const firstLogoPage=await logoPage.locator('.logo-result').count();
 await logoPage.locator('#logo-more').click();
 ok('Browsing loads additional logos while keeping the previous results',await logoPage.locator('.logo-result').count()>firstLogoPage&&await logoPage.locator('[data-logo="fixture-logo-0"]').isVisible());
 await logoPage.locator('#logo-search').fill('Fixture logo 129 Design');
 const searchLogo=logoPage.locator('[data-logo="fixture-logo-129"]');
 await searchLogo.waitFor();
 ok('Search reaches logos beyond the initial browse results',await logoPage.locator('.logo-result').count()===1);
 await searchLogo.click();
 ok('Choosing a registry logo applies it to the form preview',await logoPage.locator('#icon-preview img').getAttribute('src')==='https://thesvg.org/icons/fixture-logo-129/default.svg');
 await logoPage.locator('#choose-logo-btn').click();

 const [unsupportedFileChooser]=await Promise.all([
  logoPage.waitForEvent('filechooser'),
  logoPage.locator('#logo-upload').click()
 ]);
 await unsupportedFileChooser.setFiles({name:'unsupported.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')});
 await logoPage.waitForFunction(()=>document.querySelector('#logo-upload-error')?.textContent.trim());
 ok('Unsupported image files keep the picker open and show a file error',await logoPage.locator('#logo-modal').isVisible()&&await logoPage.locator('#logo-upload-error').isVisible());
 const imageBase64=await logoPage.evaluate(()=>{
  const canvas=document.createElement('canvas');
  canvas.width=96;
  canvas.height=48;
  const context=canvas.getContext('2d');
  context.fillStyle='#287aed';
  context.fillRect(0,0,96,48);
  return canvas.toDataURL().split(',')[1];
 });
 const [imageFileChooser]=await Promise.all([
  logoPage.waitForEvent('filechooser'),
  logoPage.locator('#logo-upload').click()
 ]);
 await imageFileChooser.setFiles({name:'custom-logo.png',mimeType:'image/png',buffer:Buffer.from(imageBase64,'base64')});
 await logoPage.waitForFunction(()=>{
  const image=document.querySelector('#icon-preview img');
  return /^data:image\/(?:png|webp);base64,/.test(image?.src??'')&&image.naturalWidth>0;
 });
 const savedIcon=await logoPage.locator('#icon-preview img').getAttribute('src');
 ok('A supported file is decoded and shown in the app preview',await logoPage.locator('#logo-modal').isHidden());

 const appUrl='https://example.invalid/custom-logo';
 await logoPage.locator('#admin-name').fill('App with custom logo');
 await logoPage.locator('#admin-url').fill(appUrl);
 await logoPage.locator('#admin-submit-btn').click();
 const row=logoPage.locator('.admin-item').filter({hasText:'App with custom logo'});
 await row.waitFor();
 ok('Adding an app saves the uploaded image as its logo',logos.calls.find(call=>call.action==='addApplication')?.params.icon===savedIcon);
 await row.locator('[data-admin-action="edit"]').click();
 ok('Editing an existing app restores its uploaded logo',await logoPage.locator('#icon-preview img').getAttribute('src')===savedIcon);
 await logoPage.locator('#admin-name').fill('Renamed app with custom logo');
 await logoPage.locator('#admin-submit-btn').click();
 await logoPage.locator('.admin-item').filter({hasText:'Renamed app with custom logo'}).waitFor();
 ok('Editing metadata preserves the existing uploaded logo',logos.calls.find(call=>call.action==='updateApplication')?.params.icon===savedIcon);
 await go(logoPage,'/apps/');
 const catalogIcon=logoPage.locator(`.app-card-body[href="${appUrl}"] .app-icon img`);
 await catalogIcon.scrollIntoViewIfNeeded();
 await catalogIcon.evaluate(image=>image.decode());
 ok('The uploaded logo renders on the saved application card',await catalogIcon.getAttribute('src')===savedIcon);
 await logos.context.close();

 const loading=await setup({holdInitial:true});const lp=loading.page;
 ok('Pending first bootstrap shows accessible spinning loaders instead of an empty catalog',await lp.locator('#catalog-loading').isVisible()&&await lp.locator('#catalog-loading').getAttribute('role')==='status'&&await lp.locator('#catalog-loading .loading-spinner').evaluate(e=>getComputedStyle(e).animationName==='spin')&&await lp.locator('#social-loading').isVisible()&&await lp.locator('#applications').getAttribute('aria-busy')==='true'&&await lp.locator('#applications .state-box').count()===0&&await lp.locator('#app-count').textContent()==='—');
 await lp.locator('#app-search').fill('Case A');await lp.waitForTimeout(160);await go(lp,'/apps/');
 ok('Search and catalog navigation cannot turn pending data into no results',await lp.locator('#catalog-loading').isVisible()&&await lp.locator('#applications .state-box').count()===0&&await lp.locator('#applications').getAttribute('aria-busy')==='true');
 await go(lp,'/settings/');await lp.locator('[data-language-value="en"]').click();await go(lp,'/');
 ok('Language changes translate pending loaders and preserve the social loading state',await lp.locator('#catalog-loading').isVisible()&&!/[\u0e00-\u0e7f]/.test(await lp.locator('#catalog-loading').innerText())&&await lp.locator('#social-loading').isVisible()&&await lp.locator('#marquee-section').getAttribute('data-loading')!==null);
 await go(lp,'/favorites/');ok('Favorites do not show a false empty state before bootstrap completes',await lp.locator('#catalog-loading').isVisible()&&await lp.locator('#applications .state-box').count()===0);
 await go(lp,'/apps/');loading.releaseInitial();await lp.waitForFunction(()=>document.getElementById('applications').getAttribute('aria-busy')==='false');
 ok('A completed response replaces loaders with the matching filtered application',await lp.locator('#catalog-loading').isHidden()&&await lp.locator('#social-loading').isHidden()&&await lp.locator('.app-card').count()===1&&await lp.locator('.app-name').textContent()==='Case A');await loading.context.close();
 const empty=await setup({emptyBootstrap:true});ok('A successful empty response shows a genuine empty state after loading ends',await empty.page.locator('#catalog-loading').isHidden()&&await empty.page.locator('#social-loading').isHidden()&&await empty.page.locator('#applications .state-box').isVisible()&&await empty.page.locator('#retry-btn').count()===0&&await empty.page.locator('#app-count').textContent()==='0');await empty.context.close();
 const failed=await setup({bootstrapFailure:true});ok('A failed first response stops loading and shows retry instead of an empty catalog',await failed.page.locator('#catalog-loading').isHidden()&&await failed.page.locator('#social-loading').isHidden()&&await failed.page.locator('#retry-btn').isVisible()&&await failed.page.locator('#applications').innerText().then(text=>text.includes('Fixture bootstrap unavailable')));await failed.context.close();
 const refreshLoading=await setup();const rlp=refreshLoading.page,heldRefresh=refreshLoading.delayNextAnonymous();await rlp.locator('#refresh-btn').click();await heldRefresh.ready;
 ok('Refresh retains usable applications while displaying loading status',await rlp.locator('.app-card').count()===4&&await rlp.locator('#catalog-loading').isVisible()&&await rlp.locator('#social-loading').isVisible()&&await rlp.locator('#applications').getAttribute('aria-busy')==='true');heldRefresh.release();await rlp.waitForFunction(()=>document.getElementById('applications').getAttribute('aria-busy')==='false');
 ok('Refresh completion removes its loaders without losing the catalog',await rlp.locator('#catalog-loading').isHidden()&&await rlp.locator('#social-loading').isHidden()&&await rlp.locator('.app-card').count()===4);
 await refreshLoading.login();const oldAuthenticated=refreshLoading.delayNext();await rlp.locator('#refresh-btn').click();await oldAuthenticated.ready;const newAnonymous=refreshLoading.delayNextAnonymous();await go(rlp,'/account/');await rlp.locator('#logout-btn').click();await newAnonymous.ready;await go(rlp,'/apps/');
 oldAuthenticated.release();await oldAuthenticated.settled;
 ok('A superseded authenticated request cannot clear a newer anonymous loading state',await rlp.locator('#catalog-loading').isVisible()&&await rlp.locator('#applications').getAttribute('aria-busy')==='true'&&await rlp.locator('.app-card').count()===0&&await rlp.locator('#applications .state-box').count()===0&&await rlp.locator('#admin-nav').isHidden());newAnonymous.release();await rlp.waitForFunction(()=>document.getElementById('applications').getAttribute('aria-busy')==='false');
 ok('The current anonymous response completes loading without restoring private applications',await rlp.locator('#catalog-loading').isHidden()&&await rlp.locator('.app-card').count()===4&&!await rlp.locator('#applications').innerText().then(text=>text.includes('PrivateAdmin')));await refreshLoading.context.close();
 const KEY='koomean_portal_public_catalog_v1';
 const first=await setup();
 ok('A signed-out visit saves only the public catalog',await first.page.evaluate(key=>{const saved=JSON.parse(localStorage.getItem(key));return saved.applications.length>0&&saved.applications.every(app=>app.group==='public')&&saved.links.length===3&&Object.keys(saved).sort().join()==='applications,links,savedAt'},KEY));
 const publicCopy=await first.page.evaluate(key=>localStorage.getItem(key),KEY);
 await first.login();ok('Signing in leaves the saved public catalog unchanged',await first.page.locator('#applications').innerText().then(text=>text.includes('PrivateAdmin'))&&await first.page.evaluate(key=>localStorage.getItem(key),KEY)===publicCopy);
 const savedState=await first.context.storageState();await first.context.close();
 const again=await setup({storageState:savedState,holdInitial:true}),ap=again.page;await ap.waitForSelector('.app-card');
 ok('A repeat visit shows saved applications and links before the API responds',await ap.locator('.app-card').count()===4&&await ap.locator('.marquee-loop').count()===2&&await ap.locator('#catalog-loading').isHidden()&&await ap.locator('#social-loading').isHidden()&&await ap.locator('#applications').getAttribute('aria-busy')==='true'&&await ap.locator('#admin-nav').isHidden());
 await ap.evaluate(()=>{window.__card=document.querySelector('.app-card');window.__rail=document.querySelector('.marquee-loop')});again.releaseInitial();await ap.waitForFunction(()=>document.getElementById('applications').getAttribute('aria-busy')==='false');
 ok('An unchanged refresh keeps the saved cards and rail in place',await ap.evaluate(()=>window.__card===document.querySelector('.app-card')&&window.__rail===document.querySelector('.marquee-loop')));
 await again.context.close();
 const changedState=structuredClone(savedState);for(const entry of changedState.origins[0].localStorage)if(entry.name===KEY){const saved=JSON.parse(entry.value);saved.applications=[{...saved.applications[0],name:'Removed app',url:'https://example.invalid/removed'}];entry.value=JSON.stringify(saved);}
 const changed=await setup({storageState:changedState});ok('The API response replaces an outdated saved catalog',await changed.page.locator('.app-card').count()===4&&!await changed.page.locator('#applications').innerText().then(text=>text.includes('Removed app')));await changed.context.close();
 const offlineCopy=await setup({storageState:savedState,bootstrapFailure:true});ok('A failed refresh keeps the saved applications usable',await offlineCopy.page.locator('.app-card').count()===4&&await offlineCopy.page.locator('#connection-status').evaluate(e=>e.classList.contains('offline')));await offlineCopy.context.close();
 for(const [label,value] of [['expired',JSON.stringify({...JSON.parse(publicCopy),savedAt:Date.now()-8*86400000})],['corrupt','{broken'],['wrongly typed','{"savedAt":'+Date.now()+',"applications":{"a":1},"links":"x"}']]){
  const stale=structuredClone(savedState);for(const entry of stale.origins[0].localStorage)if(entry.name===KEY)entry.value=value;
  const ignored=await setup({storageState:stale,holdInitial:true});ok('An '+label+' saved catalog is ignored',await ignored.page.locator('.app-card').count()===0&&await ignored.page.locator('#catalog-loading').isVisible()&&ignored.errors.length===0);ignored.releaseInitial();await ignored.context.close();
 }
 async function beforeAppScript(route,storage={}){
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),page=await context.newPage();
  await page.addInitScript(values=>{for(const [key,value] of Object.entries(values))localStorage.setItem(key,value)},storage);
  await page.route(url=>url.hostname!=='koomean.com',r=>r.abort());
  await page.route('https://koomean.com/**',r=>{const url=new URL(r.request().url());if(url.pathname.startsWith('/assets/app-'))return r.abort();return r.fulfill({path:path.join(root,url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname)})});
  await page.goto('https://koomean.com'+route,{waitUntil:'domcontentloaded'});
  const visibility=()=>page.evaluate(()=>getComputedStyle(document.body).visibility),initial=await visibility();
  return {context,page,initial,visibility,theme:await page.evaluate(()=>document.documentElement.dataset.theme)};
 }
 const firstVisit=await beforeAppScript('/');ok('A first visit to the home page is visible before the app script runs',firstVisit.initial==='visible'&&await firstVisit.page.locator('.toolbar').isVisible());await firstVisit.context.close();
 const [otherPage,returning]=await Promise.all([beforeAppScript('/settings/'),beforeAppScript('/',{koomean_portal_prefs_v3:'{"theme":"light","lang":"en"}'})]);
 ok('Another page or a returning visitor never sees default content first',otherPage.initial==='hidden'&&returning.initial==='hidden'&&returning.theme==='light');
 await returning.page.waitForFunction(()=>getComputedStyle(document.body).visibility==='visible',null,{timeout:6000});
 ok('The page is revealed even when the app script cannot load',await returning.visibility()==='visible');await otherPage.context.close();await returning.context.close();
 const revealed=await setup({preferences:{lang:'en'},path:'/apps/'});ok('The app reveals the page once it has rendered',await revealed.page.evaluate(()=>!document.documentElement.classList.contains('first-paint-wait')&&getComputedStyle(document.body).visibility==='visible'&&document.documentElement.lang==='en'));await revealed.context.close();
 const iconSheet=env=>env.page.locator('link[href^="/assets/icons-"]');
 const plain=await setup({emptyBootstrap:true});ok('The complete icon set is not requested when no icon needs it',await iconSheet(plain).count()===0);await plain.context.close();
 const icons=await setup();await icons.page.waitForFunction(()=>getComputedStyle(document.querySelector('.fa-star'),'::before').content==='"\uf005"');
 ok('Another Font Awesome icon loads the complete set once, ahead of the Portal styles',await iconSheet(icons).count()===1&&await icons.page.evaluate(()=>document.querySelector('link[href^="/assets/icons-"]').nextElementSibling.matches('link[href^="/assets/portal-"]')));
 ok('Public social icons keep their glyphs and brand font',await icons.page.locator('.marquee-loop:not([aria-hidden]) .fa-facebook').evaluate(e=>getComputedStyle(e,'::before').content==='"\uf09a"'&&getComputedStyle(e).fontFamily.includes('Font Awesome 6 Brands')));await icons.context.close();
 const env=await setup({storage:true});const {page,calls}=env;
 ok('Legacy token is removed without restoring unverified identity',await page.evaluate(()=>localStorage.getItem('koomean_portal_session_v2')===null)&&await page.locator('#admin-nav').isHidden());
 ok('Public link rail reserves layout space before the API responds',Math.abs((await page.locator('.toolbar').boundingBox()).y-env.initialToolbarY)<1);
 ok('Anonymous startup requests only bootstrap and maintenance',calls.filter(c=>!['bootstrap','maintenanceStatus'].includes(c.action)).length===0);
 await page.evaluate(()=>Promise.all([...document.querySelectorAll('.hero-art img')].map(image=>image.decode())));
 ok('Home illustration loads and the first full app row is in view',await page.evaluate(()=>document.querySelector('.app-card').getBoundingClientRect().bottom<=innerHeight&&document.querySelector('.hero-explorer').naturalWidth>0));
 ok('A short link rail fills the workspace before looping',await page.evaluate(()=>document.querySelector('.marquee-loop').offsetWidth>=document.querySelector('.marquee-wrapper').clientWidth));
 ok('First render contains no blocking loader and has a high-priority poster',await page.locator('#page-loader').count()===0&&await page.locator('.hero-poster').getAttribute('fetchpriority')==='high');
 await page.waitForFunction(()=>!document.getElementById('hero-video').paused&&document.getElementById('hero-video').currentTime>0);
 ok('Muted local background autoplays without on-page playback buttons',await page.locator('#hero-video').evaluate(e=>e.muted&&e.src.endsWith('/assets/hero-loop.mp4')));
 ok('Video and social rail playback buttons are absent from the document',await page.locator('#video-toggle,#marquee-toggle,.motion-toggle,.marquee-toggle').count()===0);
 await setPlayback(page,'#video-enabled',!await page.locator('#video-enabled').isChecked());await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'))});await page.waitForTimeout(100);
 ok('User pause survives visibility changes',await page.locator('#hero-video').evaluate(e=>e.paused)&&!await page.locator('#video-enabled').isChecked());
 await setPlayback(page,'#video-enabled',!await page.locator('#video-enabled').isChecked());await page.waitForFunction(()=>!document.getElementById('hero-video').paused);
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});ok('Hidden page pauses background video',await page.locator('#hero-video').evaluate(e=>e.paused));await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'))});await page.waitForFunction(()=>!document.getElementById('hero-video').paused);ok('Visible page resumes requested background playback');
 await page.setViewportSize({width:1440,height:360});await page.locator('.footer').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('.modern-hero').getBoundingClientRect().bottom<=0);await page.waitForFunction(()=>document.getElementById('hero-video').paused);ok('Offscreen hero pauses video');await page.evaluate(()=>window.scrollTo(0,0));await page.waitForFunction(()=>!document.getElementById('hero-video').paused);await page.setViewportSize({width:1440,height:960});
 await setPlayback(page,'#marquee-enabled',false);ok('Settings retain independent social rail playback',await page.locator('#marquee-section').evaluate(e=>e.classList.contains('user-paused')));await setPlayback(page,'#marquee-enabled',true);
 ok('Workspace surfaces and hero have distinct readable colors',await page.evaluate(()=>{const body=getComputedStyle(document.body),hero=getComputedStyle(document.querySelector('.modern-hero'));return body.backgroundColor!=='rgba(0, 0, 0, 0)'&&body.color!==body.backgroundColor&&hero.backgroundColor!==body.backgroundColor&&hero.color!==hero.backgroundColor}));
 ok('Visible UI SVG icons resolve to local symbols',await page.locator('.ui-icon').evaluateAll(nodes=>nodes.filter(e=>e.getBoundingClientRect().width&&e.closest('[hidden]')===null).every(e=>{const use=e.querySelector('use');return use&&document.querySelector(use.getAttribute('href'))&&e.getBBox().width>0})));
 ok('Unsafe app and marquee URLs are filtered',await page.locator('a[href^="javascript:"],a[href*="password@"],a[href*="name:"]').count()===0);
 ok('Malicious names, descriptions and icon classes stay inert',await page.evaluate(()=>!window.__xss)&&await page.locator('#applications img[onerror],#applications [onclick]').count()===0);
 await page.locator('#app-search').fill('<img');await page.waitForFunction(()=>document.querySelectorAll('.app-card').length===1);ok('Search safely highlights raw HTML-like text',await page.locator('.app-name mark').textContent()==='<img'&&await page.locator('.app-name img').count()===0);await page.locator('[data-clear-search="app-search"]').click();await page.waitForFunction(()=>document.querySelectorAll('.app-card').length===4);ok('Search clear restores results and returns focus to the input',await page.locator('[data-clear-search="app-search"]').isHidden()&&await page.evaluate(()=>document.activeElement.id==='app-search'));
 await page.locator('[data-pin-url="https://example.invalid/Docs"]').click();ok('Favorites preserve case-sensitive URL identity and keyboard focus',await page.locator('[data-pin-url="https://example.invalid/Docs"]').getAttribute('aria-pressed')==='true'&&await page.locator('[data-pin-url="https://example.invalid/docs"]').getAttribute('aria-pressed')==='false'&&await page.evaluate(()=>document.activeElement?.dataset.pinUrl==='https://example.invalid/Docs'));
 await page.locator('#app-search').fill('no such app');await page.waitForFunction(()=>document.querySelectorAll('.app-card').length===0);ok('Empty search offers a readable state',await page.locator('#applications .state-box').isVisible());await page.locator('#app-search').fill('');await page.waitForFunction(()=>document.querySelectorAll('.app-card').length===4);
 await go(page,'/settings/');ok('Settings is a focused page with active navigation and no modal isolation',await page.locator('#settings-modal').isVisible()&&!await page.locator('#main-content').evaluate(e=>e.inert)&&await page.locator('.side-nav [data-route="/settings/"]').getAttribute('aria-current')==='page'&&await page.evaluate(()=>document.activeElement.id==='page-heading'));await page.keyboard.press('Escape');ok('Escape does not dismiss the settings page',new URL(page.url()).pathname==='/settings/'&&await page.locator('#settings-modal').isVisible());await go(page,'/');ok('Leaving settings hides its content from the accessibility tree',await page.locator('#settings-modal').evaluate(e=>e.hidden&&e.inert&&e.getAttribute('aria-hidden')==='true'));
 await page.locator('#command-btn').click();await page.waitForFunction(()=>document.getElementById('command-modal').contains(document.activeElement));ok('A real dialog isolates the workspace and sidebar',await page.locator('#main-content').evaluate(e=>e.inert)&&await page.locator('#portal-sidebar').evaluate(e=>e.inert)&&await page.locator('#command-modal').evaluate(e=>e.contains(document.activeElement)));await page.keyboard.press('Shift+Tab');ok('Keyboard wraps inside the active dialog',await page.locator('#command-modal').evaluate(e=>e.contains(document.activeElement)));await close(page);ok('Dialog close restores its trigger focus',await page.evaluate(()=>document.activeElement.id==='command-btn'));
 await page.keyboard.press('Control+k');await page.locator('#command-search').fill('VeryLong');ok('Command palette long text stays inside its row',(await within(page,'.command-item>span:first-child')).length===0);await close(page);
 await env.login();ok('Only server verified admin response enables admin UI',await page.locator('#admin-nav').isVisible());
 ok('Multi-group accounts retain the group selector',await page.locator('#group-filter').isVisible());
 const navigationCalls=calls.length;await go(page,'/settings/');await go(page,'/account/');
 ok('Internal page navigation keeps the verified account without another bootstrap',await page.locator('#account-email').textContent()===user.email&&calls.length===navigationCalls);
 await page.goBack();ok('Browser back restores the previous page and active navigation',new URL(page.url()).pathname==='/settings/'&&await page.locator('#settings-modal').isVisible()&&await page.locator('.side-nav [data-route="/settings/"]').getAttribute('aria-current')==='page');await go(page,'/');
 ok('Token and account data are not persisted',await page.evaluate(({email,idToken})=>{
  const values=[...Object.values(localStorage),...Object.values(sessionStorage)];
  return values.every(value=>!value.includes(email)&&!value.includes(idToken)&&!/"exp"\s*:/.test(value));
 },{email:user.email,idToken:token('admin')}));
 for(const width of [280,320,390,520,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  for(const view of ['grid','list','compact']){
   await go(page,'/settings/');await page.locator(`#settings-modal [data-view="${view}"]`).click();await close(page);
   assert.deepEqual(await within(page,'.brand,.header-actions,.hero-title-modern,.hero-content-layer,.app-info,.app-name-row,.app-name'),[],`${width}/${view} content containment`);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.view-btn,.refresh-btn,.icon-button')].filter(e=>e.offsetParent).every(e=>{const a=e.getBoundingClientRect(),svg=e.querySelector('svg');if(!svg)return false;const b=svg.getBoundingClientRect();return a.width>=28&&a.height>=28&&b.left>=a.left&&b.right<=a.right&&b.top>=a.top&&b.bottom<=a.bottom})),`${width}/${view} visible controls have usable targets and contained icons`);

  }
  checks.push(`Responsive ${width}px: grid, list, compact and long account/app text fit`);
 }
 await page.setViewportSize({width:768,height:900});await go(page,'/admin/');await page.waitForTimeout(250);ok('Tablet admin columns and fields fit',(await within(page,'.admin-layout,.field,.icon-picker-row')).length===0);await page.screenshot({path:out+'/admin-tablet-after.png',animations:'disabled'});await page.locator('#users-tab-btn').click();ok('Long user email fits admin row',(await within(page,'.admin-user-info,.admin-user-controls')).length===0);await close(page);
 await page.setViewportSize({width:320,height:640});await go(page,'/account/');await page.waitForTimeout(250);ok('Account email wraps fully within mobile page',(await within(page,'.user-detail-copy,#account-email,.inline-form,.field')).length===0);await page.screenshot({path:out+'/account-mobile-after.png',animations:'disabled'});await close(page);
 await go(page,'/admin/');await page.locator('[data-admin-action="edit"]').first().click();await page.locator('#admin-url').fill('javascript:alert(1)');const writesBefore=calls.length;await page.locator('#admin-submit-btn').click();ok('Admin invalid URL validation prevents writes',calls.length===writesBefore&&await page.locator('#toast-message').textContent()!=='');await page.locator('#choose-logo-btn').click();await page.waitForSelector('.logo-result');ok('Nested logo picker isolates focus and filters invalid SVG slugs',await page.locator('#main-content').evaluate(e=>e.inert)&&await page.locator('#portal-sidebar').evaluate(e=>e.inert)&&await page.locator('.logo-result img[src=""]').count()===0&&await page.locator('[data-logo^="javascript:"]').count()===0);ok('Logo search and tile previews stay centered and square',await page.evaluate(()=>{const input=document.getElementById('logo-search').getBoundingClientRect(),icon=document.querySelector('#logo-modal .search-symbol').getBoundingClientRect();return Math.abs(input.top+input.height/2-icon.top-icon.height/2)<.5&&[...document.querySelectorAll('.logo-preview')].every(e=>{const a=e.getBoundingClientRect(),b=e.parentElement.getBoundingClientRect();return Math.abs(a.width-a.height)<.5&&Math.abs(a.left+a.width/2-b.left-b.width/2)<.5})}));await page.keyboard.press('Escape');ok('Closing the logo dialog restores its management page and focus',await page.locator('#admin-modal').evaluate(e=>!e.inert&&!e.hidden)&&!await page.locator('#main-content').evaluate(e=>e.inert)&&await page.evaluate(()=>document.activeElement.id==='choose-logo-btn'));await close(page);
 await go(page,'/admin/');await page.locator('#users-tab-btn').click();env.setRole('public');await page.locator('[data-save-user]').first().click();await page.waitForFunction(()=>document.querySelector('#admin-modal').hidden);ok('Losing admin role closes management UI and clears private admin DOM',await page.locator('#admin-users').textContent()===''&&await page.locator('#admin-nav').isHidden());await env.login();
 await page.setViewportSize({width:1440,height:960});await go(page,'/settings/');await page.locator('[data-theme-value="light"]').click();await close(page);await page.waitForTimeout(250);ok('Theme preference and selected control stay synchronized',await page.evaluate(()=>document.documentElement.dataset.theme==='light')&&await page.locator('[data-theme-value="light"]').getAttribute('aria-pressed')==='true');
 const delayed=env.delayNext();await page.locator('#refresh-btn').click();await delayed.ready;await go(page,'/account/');await page.locator('#logout-btn').click();await page.waitForFunction(()=>document.querySelector('#applications').getAttribute('aria-busy')==='false');delayed.release();await page.waitForTimeout(150);ok('Late authenticated response cannot restore data after logout',await page.locator('#admin-nav').isHidden()&&await page.locator('#applications').getAttribute('aria-busy')==='false'&&!await page.locator('#applications').textContent().then(t=>t.includes('PrivateAdmin')));
 await go(page,'/');const countBefore=await page.locator('.app-card').count();env.setRate(true);await page.locator('#refresh-btn').click();await page.waitForFunction(()=>!document.querySelector('#refresh-btn').disabled);const rateCalls=calls.length;await page.locator('#refresh-btn').click();ok('429 preserves visible apps and honors Retry-After',await page.locator('.app-card').count()===countBefore&&calls.length===rateCalls);
 ok('No application runtime error during interactions',env.errors.length===0);
 await env.context.close();
 for(const route of ['/apps/','/favorites/','/account/','/settings/','/help/','/admin/']){
  const direct=await setup({path:route});
  ok('Direct page '+route+' serves HTTP 200 with its own route',direct.navigation.status()===200&&await direct.page.evaluate(route=>document.documentElement.dataset.route===route&&document.title!=='Koo Mean Portal',route));
  if(['/account/','/admin/'].includes(route))ok('Direct protected page '+route+' hides account content',await direct.page.locator('#route-guard').isVisible()&&await direct.page.locator(route==='/admin/'?'#admin-modal':'#account-modal').isHidden());
  await direct.context.close();
 }
 const missing=await setup({path:'/apps/no-such-page'});
 ok('Unknown nested page retains its URL and serves HTTP 404 with the custom page',missing.navigation.status()===404&&new URL(missing.page.url()).pathname==='/apps/no-such-page'&&await missing.page.locator('#not-found').isVisible()&&await missing.page.locator('#home').isHidden()&&await missing.page.locator('#app-catalog').isHidden()&&await missing.page.title()==='404 · Koo Mean Portal');
 ok('Nested 404 loads its root-relative stylesheet',await missing.page.locator('.missing-illustration').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=100));
 await missing.page.locator('#not-found a[data-route="/"]').click();ok('404 recovery opens the home page',new URL(missing.page.url()).pathname==='/'&&await missing.page.locator('#home').isVisible());await missing.context.close();
 const prefs=await setup(),pp=prefs.page;await pp.mouse.move(0,0);
 const railTime=await pp.locator('.marquee-track').evaluate(e=>e.getAnimations()[0].currentTime);await pp.waitForFunction(time=>document.querySelector('.marquee-track').getAnimations()[0].currentTime>time+100,railTime);
 ok('Social links start moving without interaction at the faster default speed',await pp.locator('.marquee-track').evaluate(e=>getComputedStyle(e).animationDuration==='38s'&&getComputedStyle(e).animationPlayState==='running'));
 ok('Changing scroll speed preserves the current link position',await pp.evaluate(()=>{const rail=document.querySelector('.marquee-track');rail.getAnimations()[0].currentTime=21000;const before=new DOMMatrix(getComputedStyle(rail).transform).m41;const select=document.getElementById('marquee-speed');select.value='fast';select.dispatchEvent(new Event('change',{bubbles:true}));const after=new DOMMatrix(getComputedStyle(rail).transform).m41;return Math.abs(after-before)<.5&&getComputedStyle(rail).animationDuration==='28s'}));
 await setPlayback(pp,'#marquee-enabled',false);await setPlayback(pp,'#marquee-enabled',true);await pp.mouse.move(0,0);
 ok('Settings resume the rail after returning to the home page',await pp.evaluate(()=>getComputedStyle(document.querySelector('.marquee-track')).animationPlayState==='running'));
 await pp.locator('#marquee-section').hover();ok('Pointer hover temporarily pauses the rail',await pp.locator('.marquee-track').evaluate(e=>getComputedStyle(e).animationPlayState==='paused'));await pp.mouse.move(0,0);
 await pp.locator('.marquee-loop:not([aria-hidden]) .marquee-card').last().focus();ok('Keyboard focus on a social link pauses it for activation',await pp.evaluate(()=>document.activeElement.classList.contains('marquee-card')&&getComputedStyle(document.querySelector('.marquee-track')).animationPlayState==='paused'));await pp.locator('#app-search').focus();await pp.mouse.move(0,0);
 ok('Temporary focus pause does not overwrite the saved autoplay choice',await pp.evaluate(()=>JSON.parse(localStorage.getItem('koomean_portal_prefs_v3')).marqueeEnabled===true&&getComputedStyle(document.querySelector('.marquee-track')).animationPlayState==='running'));
 await pp.locator('#favorites-filter').click();ok('An empty favorites filter explains how to add stars',await pp.locator('.app-card').count()===0&&await pp.locator('#show-all-apps').isVisible());await pp.locator('#show-all-apps').click();
 await pp.locator('[data-pin-url="https://example.invalid/Docs"]').click();await pp.locator('#favorites-filter').click();ok('Favorites filter and count use the actual starred URL',await pp.locator('.app-card').count()===1&&await pp.locator('#favorites-count').textContent()==='1'&&await pp.locator('.app-card-body').getAttribute('href')==='https://example.invalid/Docs');
 await pp.locator('#app-search').fill('Case B');await pp.waitForSelector('#show-all-apps');ok('Favorites and search combine without including unstarred apps',await pp.locator('.app-card').count()===0);await pp.locator('#show-all-apps').click();ok('Show all clears restrictive search and favorites filters',await pp.locator('.app-card').count()===4&&await pp.locator('#app-search').inputValue()===''&&await pp.locator('#favorites-filter').getAttribute('aria-pressed')==='false');await pp.locator('#favorites-filter').click();
 await go(pp,'/settings/');await pp.locator('[data-theme-value="light"]').click();await pp.locator('#settings-modal [data-view="list"]').click();await pp.locator('[data-language-value="en"]').click();await pp.locator('#marquee-speed').selectOption('fast');await pp.locator('#marquee-enabled').uncheck();await pp.locator('#video-enabled').uncheck();await pp.locator('#data-saver').check();await close(pp);
 await pp.reload();await pp.waitForFunction(()=>document.querySelector('#applications').getAttribute('aria-busy')==='false');await pp.waitForTimeout(1400);
 ok('Reload restores theme, language, layout, motion, data saver and favorite filter',await pp.evaluate(()=>{const p=JSON.parse(localStorage.getItem('koomean_portal_prefs_v3'));return p.theme==='light'&&p.lang==='en'&&p.view==='list'&&!p.marqueeEnabled&&p.marqueeSpeed==='fast'&&!p.videoEnabled&&p.dataSaver&&p.favoritesOnly&&document.documentElement.dataset.theme==='light'&&document.documentElement.lang==='en'&&document.documentElement.dataset.view==='list'&&!document.getElementById('marquee-enabled').checked&&!document.getElementById('video-enabled').checked&&document.getElementById('data-saver').checked&&document.getElementById('marquee-speed').value==='fast'&&document.querySelectorAll('.app-card').length===1}));
 ok('Restored video-off preference leaves no media source',await pp.locator('#hero-video').getAttribute('src')===null&&!await pp.locator('#video-enabled').isChecked());
 const reopened=await setup({storageState:await prefs.context.storageState()});await reopened.page.waitForTimeout(1400);ok('A fresh browser context restores the saved choices without any clicks',await reopened.page.locator('#favorites-filter').getAttribute('aria-pressed')==='true'&&await reopened.page.locator('#data-saver').isChecked()&&await reopened.page.locator('.marquee-track').evaluate(e=>getComputedStyle(e).animationDuration==='28s'&&getComputedStyle(e).animationPlayState==='paused')&&reopened.media.length===0);
 await reopened.login();await go(reopened.page,'/settings/');await reopened.page.locator('#reset-preferences').click();await close(reopened.page);await reopened.page.waitForFunction(()=>!document.getElementById('hero-video').paused);
 ok('Reset restores defaults while retaining stars and signed-in identity',await reopened.page.evaluate(()=>document.documentElement.dataset.theme==='dark'&&document.documentElement.lang==='th'&&document.documentElement.dataset.view==='grid'&&document.getElementById('marquee-enabled').checked&&document.getElementById('video-enabled').checked&&!document.getElementById('data-saver').checked&&document.getElementById('marquee-speed').value==='normal'&&document.getElementById('favorites-filter').getAttribute('aria-pressed')==='false')&&await reopened.page.locator('[data-pin-url="https://example.invalid/Docs"]').getAttribute('aria-pressed')==='true'&&await reopened.page.locator('#admin-nav').isVisible());
 await reopened.page.reload();await reopened.page.waitForFunction(()=>document.querySelector('#applications').getAttribute('aria-busy')==='false');ok('Reset defaults are saved for the next visit',await reopened.page.locator('#marquee-speed').inputValue()==='normal'&&!await reopened.page.locator('#data-saver').isChecked()&&await reopened.page.locator('#favorites-filter').getAttribute('aria-pressed')==='false');await reopened.context.close();await prefs.context.close();
 const paused=await setup();await paused.page.waitForFunction(()=>!document.getElementById('hero-video').paused);await setPlayback(paused.page,'#video-enabled',false);await setPlayback(paused.page,'#marquee-enabled',false);const pauseMedia=paused.media.length;await paused.page.reload();await paused.page.waitForFunction(()=>document.querySelector('#applications').getAttribute('aria-busy')==='false');await paused.page.waitForTimeout(1400);
 ok('Settings playback choices persist independently across reload without fetching video',await paused.page.locator('#hero-video').getAttribute('src')===null&&paused.media.length===pauseMedia&&!await paused.page.locator('#video-enabled').isChecked()&&!await paused.page.locator('#marquee-enabled').isChecked());await paused.context.close();
 const saver=await setup({preferences:{dataSaver:true}});await saver.page.waitForTimeout(1400);ok('Data saver blocks startup media while retaining the video preference',saver.media.length===0&&await saver.page.locator('#hero-video').getAttribute('src')===null&&await saver.page.locator('#video-enabled').isChecked());
 await go(saver.page,'/settings/');await saver.page.locator('#data-saver').uncheck();await close(saver.page);await saver.page.waitForFunction(()=>document.getElementById('hero-video').currentTime>0);ok('Leaving data saver restores the requested video playback');
 await go(saver.page,'/settings/');await saver.page.locator('#data-saver').check();ok('Turning on data saver detaches an already-playing video',await saver.page.locator('#hero-video').evaluate(e=>e.paused&&e.hidden&&!e.hasAttribute('src'))&&await saver.page.locator('#data-saver').isChecked());await close(saver.page);const saverMedia=saver.media.length;await saver.page.reload();await saver.page.waitForTimeout(1400);ok('Data saver survives reload without another media download',saver.media.length===saverMedia&&await saver.page.locator('#hero-video').getAttribute('src')===null);await saver.context.close();
 const touch=await setup({mobile:true,viewport:{width:390,height:844}});await setPlayback(touch.page,'#marquee-enabled',false);await setPlayback(touch.page,'#marquee-enabled',true);ok('Touch settings resume is not held by a sticky hover or focus',await touch.page.locator('.marquee-track').evaluate(e=>getComputedStyle(e).animationPlayState==='running'));await touch.context.close();
 const migrated=await setup({preferences:{theme:'light',lang:'en',view:'compact'}});ok('Older saved preferences retain existing choices and adopt new defaults',await migrated.page.evaluate(()=>document.documentElement.dataset.theme==='light'&&document.documentElement.lang==='en'&&document.documentElement.dataset.view==='compact'&&document.getElementById('marquee-enabled').checked&&document.getElementById('video-enabled').checked&&!document.getElementById('data-saver').checked&&document.getElementById('marquee-speed').value==='normal'));await migrated.context.close();
 const invalidPrefs=await setup({preferences:{marqueeEnabled:'false',videoEnabled:0,dataSaver:'true',favoritesOnly:[],marqueeSpeed:['fast']}});ok('Invalid preference types fall back to safe defaults',await invalidPrefs.page.evaluate(()=>document.getElementById('marquee-enabled').checked&&document.getElementById('video-enabled').checked&&!document.getElementById('data-saver').checked&&document.getElementById('marquee-speed').value==='normal'&&document.getElementById('favorites-filter').getAttribute('aria-pressed')==='false'));await invalidPrefs.context.close();
 const corruptPrefs=await setup({rawPreferences:'{broken JSON'});ok('Corrupt stored preferences do not stop the catalog or controls',await corruptPrefs.page.locator('.app-card').count()===4&&await corruptPrefs.page.locator('#marquee-speed').inputValue()==='normal'&&corruptPrefs.errors.length===0);await corruptPrefs.context.close();
 const effects=await setup();const ep=effects.page;
 ok('Interface effects are enabled by default without adding a runtime dependency',await ep.evaluate(()=>document.documentElement.dataset.motion==='on'&&document.getElementById('interface-motion').checked));
 await go(ep,'/settings/');ok('Settings navigation exposes its current page',await ep.locator('.side-nav [data-route="/settings/"]').getAttribute('aria-current')==='page'&&await ep.locator('#settings-modal').isVisible());
 await ep.locator('#interface-motion').uncheck();await close(ep);await ep.reload();await ep.waitForFunction(()=>document.getElementById('applications').getAttribute('aria-busy')==='false');
 ok('Interface effect choice survives reload without disabling the rail',await ep.evaluate(()=>document.documentElement.dataset.motion==='off'&&!document.getElementById('interface-motion').checked&&JSON.parse(localStorage.getItem('koomean_portal_prefs_v3')).interfaceMotion===false&&getComputedStyle(document.querySelector('.marquee-track')).animationName==='portal-rail'));
 ok('Disabled interface effects skip catalog movement',await ep.evaluate(()=>{document.querySelector('.view-btn[data-view="list"]').click();return document.getElementById('applications').getAnimations().length===0}));
 await go(ep,'/settings/');await ep.locator('#interface-motion').check();await close(ep);
 ok('Rapid view changes replace the current effect instead of queuing animations',await ep.evaluate(()=>{for(const view of ['grid','compact','list'])document.querySelector('.view-btn[data-view="'+view+'"]').click();const animations=document.getElementById('applications').getAnimations();return animations.length===1&&animations[0].effect.getTiming().duration===210}));
 ok('Disabling effects cancels an in-flight catalog animation',await ep.evaluate(()=>{document.querySelector('.view-btn[data-view="grid"]').click();document.getElementById('settings-btn').click();document.getElementById('interface-motion').click();return document.documentElement.dataset.motion==='off'&&document.getElementById('applications').getAnimations().length===0}));
 await close(ep);ok('Leaving settings resets its current-page state',await ep.locator('.side-nav [data-route="/settings/"]').getAttribute('aria-current')===null&&await ep.locator('#settings-modal').isHidden());
 await ep.locator('.hero-browse').click();ok('Hero shortcut opens the applications page and focuses its heading',await ep.evaluate(()=>location.pathname==='/apps/'&&document.getElementById('home').hidden&&!document.getElementById('app-catalog').hidden&&document.activeElement.id==='page-heading'));
 await effects.context.close();
 const effectReduced=await setup({reduced:true});ok('System reduced motion suppresses effects without overwriting the saved intent',await effectReduced.page.evaluate(()=>document.documentElement.dataset.motion==='off'&&document.getElementById('interface-motion').checked&&getComputedStyle(document.querySelector('.hero-content-layer')).animationName==='none'));await effectReduced.context.close();
 const effectSaver=await setup({preferences:{dataSaver:true,interfaceMotion:true}});ok('Data saver suppresses interface effects while retaining the preference',await effectSaver.page.evaluate(()=>document.documentElement.dataset.motion==='off'&&document.getElementById('interface-motion').checked));await effectSaver.context.close();
 const registered=await setup();registered.setRegistration(true);await registered.page.evaluate(t=>handleGoogleCredential({credential:t}),token('public'));await registered.page.waitForSelector('#register-modal.open');ok('New users see registration with consent required',await registered.page.locator('#register-btn').isDisabled());await registered.page.locator('#register-terms-accepted').check();await registered.page.locator('#register-btn').click();await registered.page.waitForSelector('#register-modal',{state:'hidden'});await registered.page.waitForFunction(()=>document.querySelector('#applications').getAttribute('aria-busy')==='false');ok('Registration refreshes account and catalog automatically',await registered.page.locator('#auth-label').textContent()==='บัญชี');await registered.context.close();
 const ordinary=await setup();await ordinary.login('notadmin');ok('Substring admin role does not grant admin controls',await ordinary.page.locator('#admin-nav').isHidden());await ordinary.context.close();
 const gis=await setup();await gis.page.locator('#auth-btn').click();await gis.page.waitForSelector('#google-button button');await gis.page.keyboard.press('Escape');ok('Closing login tears down the provider frame before hiding the modal',await gis.page.locator('#google-button').evaluate(e=>e.childElementCount===0));await gis.context.close();
 const slow=await setup({googleDelay:500});await slow.page.locator('#auth-btn').click();await slow.page.waitForSelector('#login-modal.open');await slow.page.keyboard.press('Escape');await slow.page.waitForTimeout(650);ok('Closing login while Google loads does not reopen it',await slow.page.locator('#login-modal').isHidden());await slow.context.close();
 const reduced=await setup({reduced:true});await reduced.page.waitForTimeout(1400);ok('Reduced motion stops marquee, hero entrance and automatic video fetch',await reduced.page.locator('.marquee-track').evaluate(e=>getComputedStyle(e).animationName==='none')&&await reduced.page.locator('#hero-title').evaluate(e=>getComputedStyle(e).opacity==='1')&&await reduced.page.locator('#hero-video').getAttribute('src')===null);await reduced.context.close();
 const denied=await setup({blockAutoplay:true});await denied.page.waitForTimeout(1500);ok('Denied autoplay preserves poster without on-page controls or a toast',await denied.page.locator('#hero-video').evaluate(e=>e.paused&&e.hidden)&&!await denied.page.locator('#toast').evaluate(e=>e.classList.contains('show')));await setPlayback(denied.page,'#video-enabled',false);await setPlayback(denied.page,'#video-enabled',true);await denied.page.waitForFunction(()=>!document.getElementById('hero-video').paused);ok('Settings can retry playback after denied autoplay');await denied.context.close();
 const lightSystem=await setup({colorScheme:'light'});ok('New visits follow the light system theme',await lightSystem.page.evaluate(()=>document.documentElement.dataset.theme==='light'&&document.documentElement.dataset.themePreference==='auto'));await lightSystem.context.close();
 const unavailable=await setup({blockStorage:true});await go(unavailable.page,'/settings/');await unavailable.page.locator('[data-theme-value="light"]').click();await unavailable.page.locator('[data-language-value="en"]').click();await unavailable.page.locator('#data-saver').check();ok('Blocked saving is clearly reported even after a language change',await unavailable.page.locator('#preferences-status').textContent().then(t=>t.includes('blocked saving')));await close(unavailable.page);await unavailable.page.locator('[data-pin-url]').first().click();ok('Blocked storage does not break theme or favorites',unavailable.errors.length===0);await unavailable.context.close();
 const csp=await setup();await csp.page.evaluate(()=>{const script=document.createElement('script');script.textContent='window.__injected=1';document.body.appendChild(script);const image=document.createElement('img');image.setAttribute('onerror','window.__inlineHandler=1');image.src='data:image/png,bad';document.body.appendChild(image)});await csp.page.waitForTimeout(100);ok('Browser CSP blocks injected inline script and event handler',await csp.page.evaluate(()=>!window.__injected&&!window.__inlineHandler));await csp.context.close();
 const polling=await setup({clock:true});let start=polling.calls.filter(c=>c.action==='maintenanceStatus').length;await polling.page.clock.runFor(15000);ok('Maintenance no longer polls every 15 seconds',polling.calls.filter(c=>c.action==='maintenanceStatus').length===start);await polling.page.clock.runFor(46000);await polling.page.waitForTimeout(1);ok('Maintenance refreshes on the 60 second cadence',polling.calls.filter(c=>c.action==='maintenanceStatus').length===start+1);
 await polling.page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});await polling.page.clock.runFor(120000);ok('Hidden tabs stop maintenance network polling',polling.calls.filter(c=>c.action==='maintenanceStatus').length===start+1);
 polling.setMaintenance(true);await polling.page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'))});await polling.page.waitForSelector('#global-maintenance-overlay:not([hidden])');ok('Maintenance overlay uses safe text and isolates page focus',await polling.page.locator('#main-content').evaluate(e=>e.inert)&&await polling.page.locator('#global-maintenance-note').textContent()==='ทดสอบปิดปรับปรุง');await polling.page.evaluate(()=>document.getElementById('settings-btn').click());ok('Maintenance blocks delayed dialog opening',await polling.page.locator('.modal-backdrop.open').count()===0&&await polling.page.locator('#global-maintenance-overlay').evaluate(e=>e===document.activeElement));const maintenanceBootstraps=polling.calls.filter(c=>c.action==='bootstrap').length;await polling.page.clock.runFor(11000);await polling.page.evaluate(()=>{document.getElementById('connection-status').classList.add('offline');window.dispatchEvent(new Event('online'))});await polling.page.waitForTimeout(50);ok('Maintenance blocks catalog retries and reconnect requests',polling.calls.filter(c=>c.action==='bootstrap').length===maintenanceBootstraps);await polling.context.close();
 ok('No application runtime error in any test browser context',runtimeErrors.length===0);
 fs.writeFileSync(path.join(out,'browser-results.json'),JSON.stringify({passed:checks.length,checks},null,2)+'\n');console.log(`${checks.length} browser checks passed`);
}finally{clearTimeout(watchdog);await browser.close()}
