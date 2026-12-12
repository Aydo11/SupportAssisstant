// Re-records the help video (public/guide/demo.mp4) and the walkthrough pictures from the demo.
// 1. Start a clean demo:  DATA_DIR=$(mktemp -d) PORT=3000 node server.js --demo   (copy data/properties.json into that folder first)
// 2. Pictures:  PW=<jo.bloggs password from the console> OUT=/tmp/steps node scripts/record-guide.cjs
//    then crop the left menu off and save as public/guide/<name>.webp (names in public/walkthrough.js).
// 3. Restart the demo clean, then the video:  PW=<new password> VIDEO=1 node scripts/record-guide.cjs
//    ffmpeg -i /tmp/guide-video/*.webm -c:v libx264 -crf 30 -preset slow -pix_fmt yuv420p -movflags +faststart -an public/guide/demo.mp4
// Needs Playwright (not a dependency of the app). Captions and the cursor dot are drawn only in the video run.
const { chromium } = require('playwright');
const OUT = process.env.OUT || '/tmp/guide-steps';
const SLOW = !!process.env.VIDEO;
const W = (ms) => new Promise((r) => setTimeout(r, SLOW ? ms : Math.min(ms, 400)));
(async () => {
  require('fs').mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, ...(SLOW && { recordVideo: { dir: '/tmp/guide-video', size: { width: 1280, height: 800 } } }) });
  if (SLOW) await ctx.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      const st = document.createElement('style');
      st.textContent = `#vc{position:fixed;z-index:99999;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(40,160,120,.35);border:2px solid #1f8a66;pointer-events:none;transition:left .35s cubic-bezier(.2,.8,.2,1),top .35s cubic-bezier(.2,.8,.2,1),transform .15s}#vc.dn{transform:scale(.7);background:rgba(40,160,120,.6)}
      #vcap{position:fixed;z-index:99998;left:50%;bottom:28px;transform:translateX(-50%);max-width:880px;padding:14px 22px;border-radius:14px;background:rgba(17,24,28,.92);color:#fff;font:600 19px/1.4 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3);pointer-events:none;transition:opacity .3s}#vcap:empty{opacity:0}#vcap small{display:block;font-weight:500;font-size:15px;opacity:.8}`;
      document.head.append(st);
      const c = Object.assign(document.createElement('div'), { id: 'vc' }); const cap = Object.assign(document.createElement('div'), { id: 'vcap' });
      document.body.append(c, cap); cap.innerHTML = sessionStorage.getItem('vcap') || '';
      const pos = JSON.parse(sessionStorage.getItem('vcpos') || '[640,400]'); c.style.left = pos[0] + 'px'; c.style.top = pos[1] + 'px';
      addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; sessionStorage.setItem('vcpos', JSON.stringify([e.clientX, e.clientY])); }, true);
      addEventListener('mousedown', () => c.classList.add('dn'), true); addEventListener('mouseup', () => c.classList.remove('dn'), true);
      window.__cap = (h) => { sessionStorage.setItem('vcap', h); cap.innerHTML = h; };
    });
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  const cap = async (t, sub = '') => { if (SLOW) { await p.evaluate((h) => window.__cap?.(h), t ? `${t}${sub ? `<small>${sub}</small>` : ''}` : ''); await W(400); } };
  const shot = async (n) => { await W(300); await p.screenshot({ path: `${OUT}/${n}.png` }); };
  const type = async (sel, text) => { const el = p.locator(sel); await el.click(); await el.pressSequentially(text, { delay: SLOW ? 18 : 0 }); };
  const chip = async (t) => { await p.locator('main button:visible', { hasText: t }).first().click(); await W(500); };
  const next = async () => { await W(700); await p.locator('#go').click(); await W(1200); };
  const scrollTo = async (sel) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await W(900); };
  await p.goto('http://localhost:3000/');
  await p.waitForSelector('input[type=password]');
  await cap('Pathway: a support session from start to signed note', 'Demo data only. Every name here is made up.'); await W(2500);
  await type('input:not([type=password]) >> nth=0', 'jo.bloggs');
  await p.locator('input[type=password]').first().fill(process.env.PW); await W(400);
  await p.keyboard.press('Enter'); await W(1800);
  const sk = p.getByText('Skip the tour'); if (await sk.count()) { await sk.click(); }
  await p.waitForSelector('h1');
  await cap('1. Today shows who to see', 'Notes still to sign, urgent items, then one card per resident.'); await W(3200);
  await shot('01-today');
  await p.mouse.move(700, 500); await p.mouse.wheel(0, 900); await W(1500); await p.mouse.wheel(0, 700); await W(1200);
  const robin = p.locator('.today-card', { hasText: 'Robin' }).first();
  await robin.scrollIntoViewIfNeeded(); await W(1200);
  await shot('02-today-cards');
  await cap('Press Get ready on the resident you are seeing'); await W(1500);
  await robin.getByText('Get ready').click(); await W(2200);
  await cap('2. Get ready', 'What happened last time, what you agreed, and the questions to ask today.'); await W(2500);
  await shot('03-get-ready');
  await p.locator('main label:visible', { hasText: 'Done' }).first().click().catch((e) => console.log('done', e.message.slice(0, 80))); await W(1000);
  await p.mouse.wheel(0, 500); await W(1800);
  await cap('Then Start session');
  await p.getByText('Start session', { exact: true }).last().click(); await W(2000);
  await cap('3. The session: one short question at a time', 'Tap a chip to start a sentence, then add the details in your own words.');
  await chip('+ Went through the budget');
  await type('#sum', ' line by line. Robin rang the council about the rent account and we wrote down the reference 4471. We filled in the housing payment form together and posted it. We agreed Robin keeps food receipts this week so we can see where the money goes, and I will chase the council if we hear nothing by Friday.');
  await shot('04-session-did');
  await next();
  await cap('What did they do themselves? How did it go?'); await chip('+ Made the call'); await next();
  await chip('+ Form sent'); await p.locator('main input[name=ostat]').first().check({ force: true }); await next();
  await cap('Write down what they said, in their own words', 'Quotes stay exactly as typed. The AI never changes them.');
  await type('#q0', '"Yes, I sent two job forms."'); await type('#q1', '"It lasted till Friday, then I was short."'); if (await p.locator('#words').isVisible()) await type('#words', 'I want to get on top of it this month.');
  await shot('05-session-say');
  await next();
  await cap('How they seemed, and any safeguarding worries');
  await p.locator('main label:visible', { hasText: 'Settled' }).first().click(); await chip('+ Clean and tidy'); await next();
  await p.locator('main label:visible', { hasText: 'No worries' }).first().click(); await W(300); await shot('06-session-safe'); await W(1400);
  await cap('Proof: take a photo, or say there is none today'); await W(800);
  await p.locator('#no-proof').click(); await W(1200);
  await cap('Agree the next step', 'Who does it and by when are filled in for you.');
  await p.locator('#ns-ideas button').first().click(); await W(1200);
  await shot('07-session-next');
  await next();
  await cap('Nearly done: fill in anything still missing', 'The list at the top tells you exactly what is left.');
  await chip("+ Resident's room"); await chip('30 min'); await p.locator('main label:visible', { hasText: 'In Person' }).first().click(); await W(400);
  await p.locator('main input[name=goal]').first().check({ force: true }); await W(900);
  await shot('08-session-check');
  await cap('Elaborate: Pathway writes the full note from your answers', 'Only facts you gave. Short of facts? It asks you, it never pads.');
  await next(); await W(4000);
  await p.locator('#full').scrollIntoViewIfNeeded(); await W(2000);
  await shot('09-full-note');
  await cap('Happy with it? Press Use this'); await W(1200);
  await p.locator('#use-full').click(); await W(3000);
  await cap('4. Check and sign', 'A score out of 20 and what would make the note stronger, most important first.'); await W(3000);
  await shot('10-check-sign');
  await p.mouse.move(700, 450); await p.mouse.wheel(0, 700); await W(2500); await shot('11-check-fixes');
  await p.locator('main canvas').first().scrollIntoViewIfNeeded(); await W(800);
  await cap('Read the summary to the resident and ask them to sign');
  const c = await p.locator('main canvas').first().boundingBox();
  await p.mouse.move(c.x + 30, c.y + c.height * .6); await p.mouse.down();
  for (let k = 0; k <= 24; k++) await p.mouse.move(c.x + 30 + k * 9, c.y + c.height * (.6 - .25 * Math.sin(k / 2.5)), { steps: 2 });
  await p.mouse.up(); await W(800);
  await cap('Tick that it is accurate, then Approve and sign');
  await p.locator('#ok').check(); await W(900);
  await shot('12-sign');
  await p.locator('#approve').click(); await W(2500);
  await cap('Saved. The next session is built from this note, for any worker', 'Copy the summary into your CRM with one button.'); await W(3500);
  await shot('13-signed');
  await p.goto('http://localhost:3000/#/guided/kit'); await W(1500);
  await cap('Guided risk assessment', 'No forms yet, or time for a review? Go through each area with the resident.'); await W(2500);
  await shot('14-guided');
  await p.locator('main').getByText('Mental health', { exact: true }).first().click(); await W(1500);
  await cap('Pick an answer for each question, then a rating from 1 to 10');
  const q = (k, j) => p.locator('main fieldset.rq-q:visible').nth(k).locator('label').nth(j);
  for (const [k, j] of [[0, 1], [1, 0], [2, 0], [3, 1], [4, 3]]) { await q(k, j).click().catch((e) => console.log('guided', e.message.slice(0, 80))); await W(700); }
  await W(800);
  await shot('15-guided-area');
  await cap('Then deeper questions, and Pathway drafts the forms for you to check and sign'); await W(3500);
  await cap('That is the guided method', 'Get ready, session, check and sign. Help in the menu has this video and the written guide.'); await W(4000);
  await ctx.close(); await b.close();
})();
