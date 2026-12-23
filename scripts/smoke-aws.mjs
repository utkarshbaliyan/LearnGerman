import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createServer} from 'node:net';
import {applyMigrations} from '../deploy/aws/migrate.mjs';

import {createMember,checkGuestAccess} from '../tests/fixtures/member.mjs';

const member=await createMember();
const directory=mkdtempSync(join(tmpdir(),'leselaut-node-smoke-'));
const database=join(directory,'learners.sqlite');
applyMigrations(database,'drizzle');
const probe=createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));
const port=probe.address().port;await new Promise(r=>probe.close(r));
const child=spawn(process.execPath,['--import',resolve('tests/fixtures/member.mjs'),'server.js'],{cwd:resolve('dist/standalone'),env:{...process.env,
  LESELAUT_TEST_JWKS:JSON.stringify(member.jwks),HOST:'127.0.0.1',PORT:String(port),LESELAUT_SQLITE_PATH:database,LESELAUT_MEDIA_BUCKET:'smoke-test-no-network',LESELAUT_LAYOUT_AUDIT:'1'},stdio:['ignore','pipe','pipe']});
let logs='';child.stdout.on('data',c=>logs+=c);child.stderr.on('data',c=>logs+=c);
const base=`http://127.0.0.1:${port}`;
try{
  let ready=false;
  for(let i=0;i<60;i++){
    if(child.exitCode!==null)throw new Error('Standalone server exited before readiness.');
    try{if((await fetch(`${base}/api/health`)).status===200){ready=true;break;}}catch{}
    await new Promise(r=>setTimeout(r,500));
  }
  assert.ok(ready,'Standalone AWS server must connect to its SQLite database.');
  const health=await(await fetch(`${base}/api/health`)).json();
  assert.equal(health.release,process.env.GITHUB_SHA??execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),'AWS build must embed the checked commit');
  await checkGuestAccess(path=>fetch(base+path,{redirect:'manual'}));
  const memberPage=(path,init={})=>fetch(base+path,{redirect:'manual',...init,headers:{cookie:member.cookie}});
  for(const path of ['/','/stories','/stories/reading-a1-01-v1','/grammar','/vocabulary','/books','/books/b1/zwischen-hoersaal-und-arbeitswelt/1','/account','/auth/reset-password','/privacy','/support']){
    const response=await memberPage(path);assert.equal(response.status,200,path);
    assert.equal(response.headers.get('x-frame-options'),'DENY',`framing protection: ${path}`);
    assert.equal(response.headers.get('x-content-type-options'),'nosniff',`content sniffing protection: ${path}`);
    assert.ok((response.headers.get('content-security-policy')??'').includes("frame-ancestors 'none'"),`CSP framing protection: ${path}`);
    assert.equal(response.headers.get('referrer-policy'),'strict-origin',`private referrer protection: ${path}`);
    const html=await response.text();
    assert.match(html,/LeseLaut/,path);
    assert.doesNotMatch(html,/data-layout-audit|RESPONSIVE_AUDIT|Local responsive audit/,`development audit must never render in production: ${path}`);
    assert.doesNotMatch(html,/<script[^>]+src=["']https:\/\/static\.cloudflareinsights\.com\//,`no beacon before consent: ${path}`);
    if(path==='/') {
      assert.match(html.slice(0,html.indexOf('</head>')),/<script[^>]+id="leselaut-analytics-boundary"/,'privacy guard must load in the document head');
      const viewports=[...html.matchAll(/<meta[^>]*name="viewport"[^>]*>/g)].map(match=>match[0]);
      assert.equal(viewports.length,1,'one viewport tag');
      assert.match(viewports[0],/viewport-fit=cover/,'safe-area viewport');
      assert.match(viewports[0],/interactive-widget=resizes-content/,'keyboard-aware viewport');
      assert.doesNotMatch(viewports[0],/user-scalable=no|maximum-scale=1(?:[,"\s])/,'pinch zoom remains available');
    }
  }
  const guard=await fetch(base+'/analytics-boundary.js');
  assert.equal(guard.status,200,'privacy guard asset');
  assert.match(guard.headers.get('content-type')??'',/javascript/,'privacy guard MIME type');
  const map=await fetch(base+'/maps/den-tisch-dem-tisch-v1.pdf');
  assert.equal(map.status,200,'free grammar map PDF');
  assert.match(map.headers.get('content-type')??'',/application\/pdf/,'grammar map MIME type');
  for(const path of ['/', '/stories', '/stories/a1', '/stories/a2', '/stories/b1', '/stories/b2', '/course', '/grammar/reference', '/grammar/lessons', '/grammar/lessons/dative-case-basics', '/grammar/lessons/genitive-verbs-and-double-accusative', '/exams/a1', '/exams/a2', '/books/a1/der-schluessel-im-blauen-korb']) {
    const response=await memberPage(path), html=await response.text();
    assert.equal(response.status,200,path);
    const canonicals=[...html.matchAll(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(canonicals,[`https://leselaut.com${path}`],`canonical ${path}`);
    assert.match(html,/<meta property="og:image" content="https:\/\/leselaut\.com\/social-card\.png"/,`preview ${path}`);
    assert.doesNotMatch(html,/<meta name="robots" content="[^"]*noindex/,`public ${path}`);
    if(path==='/stories') for(const level of ['a1','a2','b1','b2']) assert.match(html,new RegExp(`href="/stories/${level}"`));
    if(path==='/') assert.match(html,/<h1[^>]*>Learn German, one story at a time\.<\/h1>/);
  }
  const moved=await memberPage('/grammar/lessons/a1-4-1');
  assert.ok([301,308].includes(moved.status),'old grammar lesson URL redirects permanently');
  assert.equal(new URL(moved.headers.get('location'),base).pathname,'/grammar/lessons/dative-case-basics');
  const bookPage=await (await memberPage('/books/a1/der-schluessel-im-blauen-korb/1')).text();
  assert.match(bookPage,/<meta name="robots" content="noindex, follow"/,'single book pages stay out of the index');
  for(const path of ['/books/a1/der-schluessel-im-blauen-korb/1','/books/a2/nicht-nur-ein-profil/1','/books/b1/zwischen-hoersaal-und-arbeitswelt/1']) {
    const html=await(await memberPage(path)).text();
    const mp4=html.indexOf('type="audio/mp4"'), webm=html.indexOf('type="audio/webm"');
    assert.ok(mp4>0 && webm>mp4, `book page renders compatible MP4 audio before WebM fallback: ${path}`);
  }
  for(const path of ['/account','/auth/confirm','/auth/reset-password','/active-learning','/practice/tutor']) {
    const html=await(await memberPage(path)).text();
    assert.match(html,/<meta name="robots" content="[^"]*noindex/,`private ${path}`);
  }
  const sitemap=await fetch(base+'/sitemap.xml');assert.equal(sitemap.status,200);assert.match(sitemap.headers.get('content-type'),/xml/);
  const xml=await sitemap.text();assert.ok([...xml.matchAll(/<loc>/g)].length>700);assert.doesNotMatch(xml,/<loc>[^<]*(?:account|auth\/|cloudfront|chatgpt|\?)/);assert.doesNotMatch(xml,/<loc>[^<]*(?:\/stories\/practice\/[^<])/,'account-gated practice URLs stay out of sitemap');
  for(const p of ['/video-course/a1/episode-0','/video-course/a1/episode-1','/video-course/a1/episode-8','/podcasts/a1-karte-ab-10-euro-baeckerei']) assert.ok(xml.includes(`<loc>https://leselaut.com${p}</loc>`),`sitemap includes ${p}`);
  for(const p of ['/video-course/a1/episode-9','/podcasts/a1-first-24-hours-germany']) assert.ok(!xml.includes(`<loc>https://leselaut.com${p}</loc>`),`sitemap excludes ${p}`);
  const robots=await fetch(base+'/robots.txt');assert.equal(robots.status,200);assert.match(await robots.text(),/Sitemap: https:\/\/leselaut.com\/sitemap.xml/);
  for(const path of ['/llms.txt','/llms-full.txt','/.well-known/ai-catalog.json']){
    const res=await fetch(base+path);assert.equal(res.status,200,path);
    const body=await res.text();
    assert.ok(body.length>100,path);
    if(path.endsWith('.json')) assert.doesNotMatch(body,/\bTODO\b/i,'ai-catalog.json has no TODO placeholders');
    if(path==='/llms.txt'){assert.match(body,/a1-karte-ab-10-euro-baeckerei/);assert.doesNotMatch(body,/a1-first-24-hours-germany/);}
    if(path==='/llms-full.txt'){assert.match(body,/video-course\/a1\/episode-1/);assert.match(body,/a1-karte-ab-10-euro-baeckerei/);assert.doesNotMatch(body,/a1-first-24-hours-germany/);}
  }
  for(const path of ['/video-course','/podcasts','/video-course/a1/episode-0','/video-course/a1/episode-1','/video-course/a1/episode-2','/video-course/a1/episode-9']){
    const response=await memberPage(path);assert.equal(response.status,200,path);
    assert.equal(response.headers.get('x-frame-options'),'DENY',`framing protection: ${path}`);
    assert.ok((response.headers.get('content-security-policy')??'').includes('https://www.youtube-nocookie.com'),`YouTube embed CSP: ${path}`);
    const html=await response.text();
    const canonicals=[...html.matchAll(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(canonicals,[`https://leselaut.com${path}`],`canonical ${path}`);
    if(path==='/video-course/a1/episode-9') assert.match(html,/<meta name="robots" content="[^"]*noindex/,'coming-soon episode stays out of the index');
    if(path==='/video-course/a1/episode-2'){
      assert.match(html,/aria-label="Play video: LeseLaut A1 Episode 2/,'published Episode 2 shows a play control');
      assert.ok(html.includes('youtube-nocookie.com/embed/Nc1h3R3MNV8'),'Episode 2 embeds the verified public video');
    }
    if(path==='/video-course/a1/episode-0') assert.ok(html.includes('youtube-nocookie.com/embed/K56AYZaMz7U'),'Episode 0 embeds the verified public video');
    if(path==='/video-course/a1/episode-1'){
      assert.doesNotMatch(html,/Play video:|youtube-nocookie\.com\/embed\//,'unpublished Episode 1 must not expose play controls');
      assert.match(html,/Video not published yet/);
    }
  }
  const worksheet=await fetch(base+'/video-course/pdf/a1-episode-1.pdf');
  assert.equal(worksheet.status,200,'Episode 1 worksheet PDF is public');
  assert.match(worksheet.headers.get('content-type')??'',/application\/pdf/,'Worksheet PDF MIME type');
  assert.match(worksheet.headers.get('cache-control')??'',/public, max-age=3600/,'Worksheet PDF public cache');
  assert.equal(Buffer.from(await worksheet.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
  const pdf=await fetch(base+'/video-course/pdf/a1-episode-1.pdf',{method:'HEAD'});
  assert.equal(pdf.status,200,'Episode 1 worksheet PDF HEAD is public');
  assert.match(pdf.headers.get('content-type')??'',/application\/pdf/,'Worksheet PDF MIME type');
  assert.ok(Number(pdf.headers.get('content-length'))>1000,'Worksheet PDF HEAD length');
  for(const [path,location] of [['/course/a1/chapter-1','/stories/reading-a1-01-v1'],['/stories?level=B2','/stories/b2'],['/podcasts/a1-first-24-hours-germany','/podcasts/a1-karte-ab-10-euro-baeckerei'],['/stories/a1-first-24-hours-germany','/podcasts/a1-karte-ab-10-euro-baeckerei']]) {
    const response=await memberPage(path);assert.equal(response.status,308,path);assert.equal(response.headers.get('location'),'https://leselaut.com'+location);
  }
  assert.equal((await memberPage('/course/a1/no-such-chapter')).status,404);
  for(const path of ['/api/account','/api/progress','/api/account/export','/api/video-course/access']){
    const response=await fetch(base+path);assert.equal(response.status,401,path);
    assert.match(response.headers.get('cache-control'),/private, no-store/);
  }
  assert.equal((await fetch(base+'/api/internal/migration',{method:'POST'})).status,404);
  assert.equal((await fetch(base+'/api/account/delete',{method:'POST'})).status,401);
  console.log('AWS standalone smoke passed: database readiness, public pages, SEO metadata, sitemap, redirects, protected APIs and disabled export.');
}catch(error){console.error(logs.replace(/(?:sk-|gsk_)[A-Za-z0-9_-]+/g,'[redacted]'));throw error;}
finally{
  child.kill('SIGTERM');await new Promise(r=>{if(child.exitCode!==null)r();else child.once('exit',r);});
  rmSync(directory,{recursive:true,force:true});
}
