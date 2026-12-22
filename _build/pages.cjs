// Writes the six service pages from one shell. Run: node _build/pages.cjs
// Change words here, not in the generated .html files. index.html is written by hand.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const mark = home.match(/<svg class="sr-only"[\s\S]*?<\/symbol><\/svg>/)[0];
const geyserSvg = home.match(/<svg class="gp-svg"[\s\S]*?<\/svg>/)[0];
const tel = 'tel:+27725716179', num = '072&nbsp;571&nbsp;6179';
const phone = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>';
const chat = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.4A9 9 0 1 1 21 12z"/></svg>';
const wa = (m) => `https://wa.me/27725716179?text=${encodeURIComponent('Hi Lightning Plumbers. ' + m).replace(/'/g, '%27')}`;
const acts = (m, label = 'WhatsApp us') => `<div class="actions"><a class="btn btn-primary" href="${tel}">${phone}Call ${num}</a><a class="btn btn-ghost" href="${wa(m)}" target="_blank" rel="noopener">${chat}${label}</a></div>`;
const img = (n, a, b, w, h, alt, sizes, extra = 'loading="lazy"') => `<img src="images/${n}-${b}.webp" srcset="images/${n}-${a}.webp ${a}w, images/${n}-${b}.webp ${b}w" sizes="${sizes}" width="${w}" height="${h}" ${extra} alt="${alt}">`;
const cd = (n, x, y) => `<g class="gp-cd" data-n="${n}" style="--d:${(0.5 + n * 0.12).toFixed(2)}s"><circle class="gp-ring" cx="${x}" cy="${y}" r="17"/><circle cx="${x}" cy="${y}" r="11"/><text x="${x}" y="${y}">${n}</text></g>`;
const hatch = (id) => `<defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v6" class="gp-hl"/></pattern></defs>`;
// a message the visitor can see before it is sent; service.js fills it in from what they picked
const send = (base, label = 'Send this on WhatsApp') => `<div class="send" data-base="${base}">
        <p class="send-t">Your message</p>
        <p class="send-msg msg me">Hi Lightning Plumbers. ${base}</p>
        <div class="actions"><a class="btn btn-primary" href="${tel}">${phone}Call ${num}</a><a class="btn btn-ghost send-wa" href="${wa(base)}" target="_blank" rel="noopener">${chat}${label}</a></div>
      </div>`;
const signs = (name, list) => `<div class="signs">${list.map(([q, n, msg, a, warn], i) => `
          <details name="${name}" data-n="${n}" data-msg="${msg}"${i ? '' : ' open'}><summary>${q}</summary><div class="sign-a">${warn ? `<p class="case-w">${warn}</p>` : ''}${a.map((p) => `<p>${p}</p>`).join('')}</div></details>`).join('')}
        </div>`;
const qa = (h, list) => `<section class="qa"><div class="wrap qa-in"><h2>${h}</h2><div>${list.map(([q, a]) => `
      <details><summary>${q}</summary><p>${a}</p></details>`).join('')}
    </div></div></section>`;

const nav = [
  ['burst-geysers', 'Burst geysers', 'Replaced day or night, with the report for your insurer'],
  ['burst-pipes-and-leaks', 'Burst pipes and leaks', 'From the wall to the street'],
  ['blocked-drains', 'Blocked drains', 'Jetted clear, roots and fat included'],
  ['plumbing-coc', 'Plumbing COC', 'The certificate you need to sell'],
  ['bathrooms-and-kitchens', 'Bathrooms and kitchens', 'The plumbing behind the tiles'],
  ['plumbing-maintenance', 'Plumbing maintenance', 'One visit for the whole list'],
];

// how each chip reads inside the message
const SAY = {"Bath out":"take the bath out","Move the toilet":"move the toilet","Dishwasher or washing machine point":"a dishwasher or washing machine point","New taps and fittings":"new taps and fittings","Slow sink":"a slow sink","New mixer":"a new mixer","Dripping tap":"a dripping tap","Toilet keeps running":"a toilet that keeps running","Weak shower":"a weak shower","Leak under the basin":"a leak under the basin","Loose toilet":"a loose toilet","Leak under the sink":"a leak under the sink","Garden tap":"the garden tap","Stopcock is stuck":"a stuck stopcock","Overflow pipe drips":"a dripping overflow pipe","Gutter into the drain":"a gutter that runs into the drain","Pipes bang":"banging pipes","Low pressure":"low pressure","Geyser service":"a geyser service","Not sure what it is":"something I need to show you","New shower":"a new shower","New basin or sink":"a new basin or sink","New tiles":"new tiles","Everything":"everything"};

const ROOM = { 'New shower': 'bathroom', 'Bath out': 'bathroom', 'Move the toilet': 'bathroom', 'Dishwasher or washing machine point': 'kitchen' };

const pages = {
  'burst-geysers': {
    title: 'Burst geyser repair and replacement in Somerset West',
    desc: "Burst or leaking geyser in Somerset West, Strand or Gordon's Bay? We switch off, replace and certify it, day or night, and write the report your insurer wants. Call 072 571 6179.",
    msg: 'My geyser has burst.',
    body: (p) => `
<section class="hero sv-hero"><div class="wrap hero-in">
  <div class="hero-copy"><h1>Burst geyser</h1>
    <p class="lede">Call first, at any hour. We'll talk you through switching it off while a plumber drives to you.</p>
    <p class="case-w sv-warn"><b>Ceiling sagging, or water near plugs or the DB board?</b> Stay out of that room, touch nothing and call us.</p>
    ${acts(p.msg)}</div>
  <figure class="photo hero-photo lift">${img('geyser', 800, 1600, 1600, 1066, 'A Lightning Plumbers plumber carrying a new 100 litre geyser past the company van', '(max-width: 980px) 100vw, 50vw', 'fetchpriority="high"')}</figure>
</div></section>
<section class="sv" aria-labelledby="g-s"><div class="wrap two">
  <div><h2 id="g-s">What is it doing?</h2>
    <p class="sub">Most geysers give a warning before they go. Pick the one you're seeing.</p></div>
  <div>${signs('g', [
      ['Water is coming through the ceiling', 0, 'My geyser has burst and water is coming through the ceiling', ['Switch the geyser off at the DB board. Close the stopcock, usually at the water meter near the street. If it is stuck, don\'t force it: open an outside tap to take the pressure off.', 'Then open a hot tap, so the geyser stops pushing water into the roof. That water can be very hot.', 'If the ceiling is flat and firm, move what you can from under the wet patch and take photos for your insurer.'], "<b>Ceiling sagging, or water near plugs or the DB board?</b> Stay out of that room, touch nothing and call us."],
      ['The overflow pipe outside keeps running', 0, 'The overflow pipe from my geyser keeps running', ['A few drops while the water heats is normal. A cool, steady trickle usually means a worn valve or too much pressure, and it isn\'t an emergency. Book it this week.', "Hot water or steam pouring out can mean the thermostat has failed. Switch the geyser off at the DB board and call us now. Never block that pipe."]],
      ['The hot water is brown or runs out fast', 0, 'My hot water is brown or runs out fast', ['Brown water from the hot tap only can mean rust inside the tank. Hot water that runs out quickly can be the element, the thermostat or a leak.', "We'll tell you whether it needs a part or a new geyser."]],
      ['There is no hot water at all', 0, 'I have no hot water', ["Look at the DB board. If the geyser's switch has tripped, look for leaks first. Only if everything is dry, turn it back on once. If anything is wet, or it trips again, leave it off and call us."]],
    ])}${send('My geyser has burst.')}</div>
</div></section>
<section class="sv" aria-labelledby="g-p"><div class="wrap">
  <div class="proper-head"><h2 id="g-p">What goes in with the new one</h2><p class="sub">A geyser is only as safe as the parts around it. These are the five to look for.</p></div>
  <div class="gp sheet"><figure class="gp-fig">${geyserSvg}</figure>
    <div class="gp-legend"><h3>Check it against the drawing</h3><ol class="gp-list"><li>Drip tray, drained outside</li><li>Vacuum breakers on hot and cold</li><li>Pressure control valve and isolating valve</li><li>Safety valve with a metal vent outside</li><li>Isolator switch nearby</li></ol><p class="fine">As SANS 10254 sets out for geysers in South African homes.</p></div></div>
</div></section>
<section class="sv" aria-labelledby="g-c"><div class="wrap two">
  <div><h2 id="g-c">How the claim works</h2><figure class="photo lift claim-photo">${img('night', 1000, 1800, 1800, 1350, 'The crew working in a trench at night under a street light, with a company bakkie on the road behind them', '(max-width: 980px) 100vw, 38vw')}</figure></div>
  <ol class="steps">
    <li><b>Phone us, then your insurer.</b> Stopping the water comes first. Then ask your insurer whether they must approve a new geyser before it goes in.</li>
    <li><b>Keep the photos.</b> The wet ceiling, the geyser, and anything the water ruined.</li>
    <li><b>We write the report.</b> What failed, why, and what we replaced, with the certificate.</li>
    <li><b>You send it in.</b> Your insurer decides what your policy covers and what your excess is.</li>
  </ol>
</div></section>
${qa('Geyser questions', [
      ['Can it be repaired, or must it be replaced?', "If the tank itself has split, it has to be replaced. If it's a valve, the element or the thermostat, it can usually be repaired. We'll show you which it is before we start."],
      ['Do I have to use the plumber my insurer sends?', "That depends on your policy, so ask them when you phone. If you can choose, tell them you've called us and we'll send them what they need."],
      ['Should I switch the geyser off when I go away?', "For a few days or longer, yes. Switch it off at the DB board and close the stopcock too, so a leak can't run while nobody is home."],
    ])}` },

  'burst-pipes-and-leaks': {
    title: 'Burst pipes and leak repairs in Somerset West',
    desc: "Burst pipe, damp wall or a water bill that jumped? Do the 15 minute meter test, then call Lightning Plumbers in Somerset West, Strand and Gordon's Bay. 072 571 6179.",
    msg: 'I have a burst pipe or a leak.',
    body: (p) => `
<section class="hero sv-hero"><div class="wrap hero-in">
  <div class="hero-copy"><h1>Burst pipes and leaks</h1>
    <p class="lede">We look for the leak before we dig. A new main from the street is ours to do too.</p>
    <p class="case-w sv-warn"><b>Water running now?</b> Close the stopcock, usually at the water meter near the street, and call. Stuck? Don't force it, open an outside tap. Water near plugs or lights? Don't touch them.</p>
    ${acts(p.msg)}</div>
  <figure class="photo hero-photo lift sv-tall">${img('trench', 600, 1000, 1000, 1333, 'A new blue water main laid along the bottom of a long trench beside a Helderberg street, with two of the crew digging further along', '(max-width: 980px) 100vw, 46vw', 'fetchpriority="high"')}</figure>
</div></section>
<section class="sv" aria-labelledby="m-h"><div class="wrap two">
  <div><h2 id="m-h">Is it leaking? Your meter knows</h2>
    <p class="sub">If nothing in the house is using water, the meter should stand still. This takes 15 minutes.</p></div>
  <div class="sheet meter">
    <ol class="steps"><li>Close every tap and leave the toilets alone.</li><li>Write down every number on the meter, black and red.</li><li>Wait 15 minutes, then read it again.</li></ol>
    <div class="meter-in" hidden>
      <label>First reading<input id="m1" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="0123456"></label>
      <label>15 minutes later<input id="m2" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="0123456"></label>
    </div>
    <p class="meter-out">If the second reading is higher, water is getting out somewhere.</p>
    <p class="fine">Black numbers count kilolitres. The red ones count litres, so a leak shows there first.</p>
    <div class="actions meter-send" hidden><a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/27725716179">Send both readings on WhatsApp</a></div>
  </div>
</div></section>
<section class="sv" aria-labelledby="l-h"><div class="wrap">
  <div class="proper-head"><h2 id="l-h">Where it could be hiding</h2><p class="sub">Four common signs, and where each one usually starts. Pick the one you've noticed.</p></div>
  <div class="gp sheet"><figure class="gp-fig">
    <svg class="gp-svg" viewBox="0 0 680 380" role="img" aria-labelledby="lk-t"><title id="lk-t">Cutaway drawing from the street to the house: the meter, the pipe under the garden, the pipes in the wall and the pipes in the roof, numbered 1 to 4</title>${hatch('lk-h')}
      <rect class="gp-soil" x="0" y="262" width="680" height="118" fill="url(#lk-h)"/>
      <path class="gp-s" d="M0 262H680"/>
      <path class="gp-s gp-f" d="M0 254H92l10 8H0z"/><path class="gp-s gp-f" d="M176 262v-64h14v64"/>
      <path class="gp-s gp-f" d="M372 262V132M640 262V132M340 146 506 62 672 146"/>
      <path class="gp-s gp-f" d="M372 132H640V146H372z"/><path class="gp-s gp-f" d="M488 146h20v116h-20z"/>
      <path class="gp-s gp-f" d="M362 262h288v12H362z"/>
      <path class="gp-s gp-f" d="M534 226h64v8q0 14-14 14h-36q-14 0-14-14z"/><path class="gp-s" d="M566 226v-14h14"/>
      <path class="gp-s gp-f" d="M404 262v-28h34v28M438 234v-22h12v50"/>
      <path class="gp-p" pathLength="1" d="M20 322H98V284H122"/><path class="gp-p" pathLength="1" d="M158 284H182V322H498V118H580V206"/>
      <rect class="gp-s gp-f" x="122" y="272" width="36" height="24" rx="4"/><circle class="gp-s" cx="140" cy="284" r="6"/>
      <text class="gp-lb gp-minor" x="14" y="346">City main</text><text class="gp-lb gp-minor" x="196" y="289">Meter</text><text class="gp-lb gp-minor" x="230" y="346">Your pipe</text><text class="gp-lb gp-minor" x="506" y="98" text-anchor="middle">Roof space</text>
      ${cd(1, 140, 226)}${cd(2, 280, 298)}${cd(3, 460, 190)}${cd(4, 540, 118)}</svg></figure>
    <div class="gp-legend">${signs('l', [
      ['The meter keeps turning', 1, 'My water meter keeps turning with every tap closed', ["Water is leaving the pipe on your side. Close the stopcock by the meter. If the meter stops, the leak is between there and your taps."]],
      ['One patch of lawn is always wet', 2, 'One patch of my lawn is always wet', ["Usually the pipe under the garden. We look for the spot before a spade goes in, then replace the bad length."]],
      ['A wall is damp, or paint is bubbling', 3, 'I have a damp wall and the paint is bubbling', ['Often a pipe in the wall, or the seal around a shower. We check the shower first, because it saves opening the wall for nothing.']],
      ['A brown ring on the ceiling', 4, 'There is a brown ring on my ceiling', ["Pipes in the roof, or the geyser's drip tray doing its job. If the ceiling sags, keep everyone out from under it and phone us."]],
    ])}</div></div>
  ${send('I have a burst pipe or a leak.')}
</div></section>
<section class="sv" aria-labelledby="t-h"><div class="wrap two two-photo">
  <figure class="photo lift">${img('crew', 600, 1000, 1000, 1333, 'The Lightning Plumbers crew laying a new water main in a trench beside a digger', '(max-width: 980px) 100vw, 42vw')}</figure>
  <div><h2 id="t-h">When the whole pipe has had it</h2>
    <p class="sub">Old pipes leak in one place, then the next. After the second or third patch, a new line is often the cheaper answer.</p>
    <p class="sub">We dig, lay and test the new pipe, then fill the trench. These photos are from one of our own jobs.</p></div>
</div></section>
${qa('Leak questions', [
      ["Whose pipe is it, mine or the City's?", "As a rule the City looks after the main and the meter, and you look after everything on your side of it. If it's on their side, we'll tell you, and you can log it with them."],
      ['Will you have to break my wall or paving?', "Sometimes. We'll tell you what we need to open before we open it."],
      ['My bill doubled. Could that be a leak?', 'It could. A toilet that runs quietly can use a surprising amount, and so can a slow leak underground. Do the meter test above and send us both readings.'],
    ])}` },

  'blocked-drains': {
    title: 'Blocked drains and high-pressure jetting in Somerset West',
    desc: "Blocked drain or toilet in Somerset West, Strand or Gordon's Bay? High-pressure jetting clears fat and roots properly. Open 24/7. Call Lightning Plumbers on 072 571 6179.",
    msg: 'I have a blocked drain.',
    body: (p) => `
<section class="hero sv-hero sv-flip"><div class="wrap hero-in">
  <figure class="photo hero-photo lift sv-tall">${img('van', 600, 1000, 1000, 1499, 'A Lightning Plumbers plumber in the navy uniform with the orange high-pressure drain jetter, beside a company bakkie', '(max-width: 980px) 100vw, 46vw', 'fetchpriority="high"')}</figure>
  <div class="hero-copy"><h1>Blocked drains</h1>
    <p class="lede">Rods poke a hole in the blockage. Our jetter washes the whole pipe, so it stays clear for longer.</p>
    <p class="case-w sv-warn"><b>Overflowing now?</b> Stop the taps, the washing machine and the toilets, and keep children and pets away from it.</p>
    ${acts(p.msg)}</div>
</div></section>
<section class="sv" aria-labelledby="d-h"><div class="wrap">
  <div class="proper-head"><h2 id="d-h">Where is it stuck?</h2><p class="sub">What you see usually gives away where the pipe is blocked. Pick yours.</p></div>
  <div class="gp sheet"><figure class="gp-fig">
    <svg class="gp-svg" viewBox="0 0 680 380" role="img" aria-labelledby="dr-t"><title id="dr-t">Cutaway drawing of the drain from the house to the street: the sink and its gully, the toilet branch, tree roots in the pipe and the sewer in the road, numbered 1 to 4</title>${hatch('dr-h')}
      <rect class="gp-soil" x="0" y="204" width="680" height="176" fill="url(#dr-h)"/>
      <path class="gp-s" d="M0 204H680"/>
      <path class="gp-s gp-f" d="M20 204V64M262 204V64M0 74 141 8 282 74"/><path class="gp-s gp-f" d="M12 204h258v12H12z"/>
      <path class="gp-s gp-f" d="M184 132h60v10q0 12-12 12h-36q-12 0-12-12z"/><path class="gp-s" d="M184 154v50M244 154v50M206 132v-16h14"/>
      <path class="gp-s gp-f" d="M60 204v-24h40v24M100 180v-26h12v50"/>
      <path class="gp-dr" d="M84 204V252"/><path class="gp-dr" d="M214 154V178H292V278"/><path class="gp-dr" d="M84 252 610 316"/>
      <path class="gp-s gp-f" d="M280 196h24v8h-24zM372 200h26v6h-26z"/><path class="gp-s" d="M385 206V286"/>
      <path class="gp-s gp-f" d="M592 204h36v112h-36z"/><circle class="gp-s gp-f" cx="610" cy="330" r="24"/>
      <path class="gp-s" d="M488 204v-60"/><path class="gp-s gp-f" d="M488 148c-44 6-58-24-40-44-10-30 22-50 42-38 26-16 58 6 48 34 20 22 0 54-50 48z"/>
      <path class="gp-root" d="M488 204c-4 30-16 50-22 92M488 204c6 34 4 60 2 96M488 204c10 28 24 60 30 100M478 252c-12 8-20 20-28 40M494 256c14 6 30 20 40 44"/>
      <text class="gp-lb gp-minor" x="312" y="226">Gully</text><text class="gp-lb gp-minor" x="404" y="196">Rodding eye</text><text class="gp-lb gp-minor" x="610" y="196" text-anchor="middle">Manhole</text><text class="gp-lb gp-minor" x="610" y="370" text-anchor="middle">City sewer</text>
      ${cd(1, 262, 178)}${cd(2, 140, 259)}${cd(3, 450, 297)}${cd(4, 566, 311)}</svg></figure>
    <div class="gp-legend">${signs('d', [
      ['Only the kitchen sink is slow', 1, 'Only my kitchen sink is slow', ["Fat, set hard in the pipe between the sink and the gully outside. Boiling water moves it a metre and it sets again. Jetting strips it off the wall of the pipe."]],
      ['The toilet gurgles or rises', 2, 'My toilet gurgles or rises when I flush', ["Something is sitting in the pipe under the house. Wipes are the usual one, even the kind that says flushable. Don't flush again until it's clear."]],
      ['It blocks again every few months', 3, 'My drain blocks again every few months', ["That is what roots do. They get in at a joint and grow back. We wash them out, and tell you if we think the pipe itself needs a repair."]],
      ['Water is coming up in the yard', 4, 'Water is coming up out of the drain in my yard', ["The main line is blocked, or the sewer in the street is. If it's the City's side, we'll tell you so you can log it with them, and you won't pay for digging you didn't need."]],
    ])}</div></div>
  ${send('I have a blocked drain.')}
</div></section>
<section class="sv" aria-labelledby="k-h"><div class="wrap two">
  <h2 id="k-h">Keep it clear</h2>
  <ul class="ticks">
    <li><b>Pour fat into a tin,</b> let it set, and throw it in the bin.</li>
    <li><b>Bin the wipes,</b> earbuds and sanitary pads. Only toilet paper breaks up.</li>
    <li><b>Put a strainer</b> in the shower and the kitchen sink.</li>
    <li><b>Know your trees.</b> A thirsty tree over the drain line will find it.</li>
  </ul>
</div></section>
${qa('Drain questions', [
      ['Should I try drain cleaner first?', "We'd rather you didn't. It seldom clears a real blockage, it can damage older pipes, and it leaves a pipe full of chemicals for whoever opens it. If you've already used some, tell us."],
      ['Will jetting damage my pipes?', "Sound pipes handle it well. If yours are cracked or very old, we'll tell you before we start and use less pressure."],
      ['Can you come at night?', "Yes, we're open 24/7. If only one sink is slow, morning is fine. If the yard is flooding, phone now."],
    ])}` },

  'plumbing-coc': {
    title: 'Plumbing COC for selling a house in Somerset West',
    desc: "Selling a house in Somerset West, Strand or Gordon's Bay? Walk through the seven plumbing COC checks yourself, then book the certificate with a plumber on the City's register. 072 571 6179.",
    msg: 'I need a plumbing COC.',
    body: (p) => `
<section class="hero sv-hero sv-coc"><div class="wrap hero-in">
  <div class="hero-copy"><h1>Plumbing COC</h1>
    <p class="lede">The City of Cape Town wants this certificate before a home changes hands. Walk through the seven checks first, and there will be fewer surprises on the day.</p>
    <p class="reg"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><span>Martin Rossouw, who started Lightning Plumbers, is on the <a href="https://www.capetown.gov.za/media/3cmgnf0c/plumbers-register.pdf" target="_blank" rel="noopener">City's register of plumbers</a>. Only a registered plumber can issue this certificate.</span></p>
    ${acts(p.msg)}</div>
  <form class="sheet walk" aria-labelledby="w-h">
    <div class="walk-top"><h2 id="w-h">Walk your house</h2><p class="walk-n" aria-live="polite">Tick what looks fine</p></div>
    ${[['Geyser overflows run outside', 'the geyser overflows', 'Two pipes from the roof should end outside, where you can see them'],
      ['The meter stops', 'the meter', 'Close every tap, read it, and read it again after 15 minutes'],
      ['No drips, no running toilets', 'dripping taps or toilets', 'Drop food colouring in the cistern. If the bowl colours, it leaks'],
      ["Gutters don't run into the sewer", 'stormwater in the sewer', 'Follow the downpipes. They should end in the garden or the street'],
      ['Greywater is kept apart', 'the greywater or borehole pipes', 'Borehole, tank and greywater pipes must never join the drinking water'],
      ['The stopcock closes fully', 'the stopcock', 'Turn it off, then open a tap inside. It should stop after the first few seconds'],
      ['Pipes are clipped', 'loose pipes', 'No pipes that swing, sag or bang, in the roof too']]
      .map(([t, s, h], i) => `<label class="wk"><input type="checkbox" data-say="${s}"><span><b>${t}</b><small>${h}</small></span></label>`).join('')}
  </form>
</div></section>
<section class="sv" aria-labelledby="c-s"><div class="wrap two">
  <div><h2 id="c-s">Send us what's left</h2><p class="sub">Tick what looks fine. The rest goes into the message, whether it failed or you didn't get to it.</p></div>
  <div>${send('I need a plumbing COC.')}</div>
</div></section>
<section class="sv" aria-labelledby="c-w"><div class="wrap two">
  <h2 id="c-w">From offer to certificate</h2>
  <ol class="steps">
    <li><b>Book as soon as you've signed.</b> If something needs fixing, you'll want the time.</li>
    <li><b>We inspect.</b> All seven checks, inside, outside and in the roof.</li>
    <li><b>We fix what fails,</b> if you want us to. You'll know what it is before we start.</li>
    <li><b>We sign the certificate</b> and your conveyancing attorney sends it to the City.</li>
  </ol>
</div></section>
${qa('COC questions', [
      ['Who pays, the seller or the buyer?', 'Usually the seller, but your offer to purchase decides. Check it, or ask your attorney.'],
      ['Does it cover the drains?', "It's about the water: the geyser, the pipes, the meter, and keeping stormwater out of the sewer. It isn't an inspection of the drains themselves. We can look at those on the same visit."],
      ['Is this the same as the electrical certificate?', 'No. Electrical, gas and electric fence certificates come from other trades. Your attorney will tell you which ones your sale needs.'],
    ])}` },

  'bathrooms-and-kitchens': {
    title: 'Bathroom and kitchen plumbing and renovations in Somerset West',
    desc: "Planning a new bathroom or kitchen in Somerset West, Strand or Gordon's Bay? See what goes behind the tiles, then send us your plan. Lightning Plumbers, 072 571 6179.",
    msg: 'I am planning a bathroom or kitchen renovation.',
    body: (p) => `
<section class="hero sv-hero sv-reno"><div class="wrap hero-in">
  <div class="hero-copy"><h1>Bathrooms and kitchens</h1>
    <p class="lede">You choose the tiles. We look after the part you'll never see again once they're up.</p>
    ${acts(p.msg)}</div>
</div></section>
<section class="sv" aria-labelledby="b-h"><div class="wrap">
  <div class="proper-head"><h2 id="b-h">Behind the tiles</h2><p class="sub">A shower wall, from the bricks out. Each layer has to be right before the next one hides it.</p></div>
  <div class="gp sheet"><figure class="gp-fig">
    <svg class="gp-svg" viewBox="0 0 680 380" role="img" aria-labelledby="bw-t"><title id="bw-t">Drawing of a shower wall with its layers peeled back: pipes in the brickwork, the mixer body, the floor sloped to the drain, waterproofing, then tiles and fittings, numbered 1 to 5</title>${hatch('bw-h')}
      <defs><pattern id="bw-b" width="48" height="24" patternUnits="userSpaceOnUse"><path class="gp-hl" d="M0 .5H48M0 12.5H48M.5 0V12M24.5 12V24"/></pattern><pattern id="bw-t2" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M.5 0V34M0 .5H34" class="gp-hl"/></pattern></defs>
      <rect x="40" y="24" width="190" height="272" fill="url(#bw-b)"/><rect class="gp-s" x="40" y="24" width="190" height="272"/>
      <path class="gp-s" d="M230 24h210v272H230z" fill="#DCE8E0"/><path d="M230 24h210v272H230z" fill="url(#bw-h)" opacity=".45"/>
      <path class="gp-s gp-f" d="M440 24h200v272H440z"/><path d="M440 24h200v272H440z" fill="url(#bw-t2)"/>
      <path class="gp-s gp-f" d="M40 296H640v14L360 334 40 310z"/><path class="gp-s" d="M348 334h24v10h-24z"/><path class="gp-dr" d="M360 344V362H640"/>
      <path class="gp-p gp-hot" pathLength="1" d="M96 296V196H170"/><path class="gp-p gp-cold" pathLength="1" d="M136 296V216H170"/><path class="gp-p" pathLength="1" d="M190 196V66H214"/>
      <rect class="gp-s gp-f" x="168" y="186" width="40" height="42" rx="6"/>
      <path class="gp-s gp-f" d="M536 72h-30v-8h38v22"/><path class="gp-s gp-f" d="M522 86h44l6 10h-56z"/><circle class="gp-s gp-f" cx="544" cy="206" r="17"/><path class="gp-s" d="M544 206l12-10"/>
      ${cd(1, 116, 160)}${cd(2, 188, 252)}${cd(3, 300, 314)}${cd(4, 334, 150)}${cd(5, 598, 206)}</svg></figure>
    <div class="gp-legend"><h3>In this order</h3><ol class="gp-list"><li>New pipes, tested under pressure while the wall is open</li><li>Mixer body set to the right depth for your tiles</li><li>Floor sloped to the drain</li><li>Waterproofing on the floor, up the wall and into the corners</li><li>Tiles, then taps and shower on last</li></ol></div></div>
</div></section>
<section class="sv" aria-labelledby="pl-h"><div class="wrap two">
  <div><h2 id="pl-h">Start with a rough plan</h2><p class="sub">Tick what you'd like to change. It gives us enough to come and measure with the right questions.</p>
  <p class="fine sv-fine">Moving a toilet is the big one: the waste pipe under the floor has to move with it. If it can stay where it is, you save the most.</p></div>
  <form class="sheet plan" aria-labelledby="pl-h">
    <fieldset><legend>Which room?</legend><div class="chips">${['Bathroom', 'Kitchen', 'Both'].map((r, i) => `<label class="chip"><input type="radio" name="room" value="${r.toLowerCase()}"${i ? '' : ' checked'}><span>${r}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>What changes?</legend><div class="chips">${['New taps and fittings', 'New shower', 'Bath out', 'New basin or sink', 'Move the toilet', 'Dishwasher or washing machine point', 'New tiles', 'Everything'].map((r) => `<label class="chip"${ROOM[r] ? ` data-room="${ROOM[r]}"` : ''}><input type="checkbox" value="${SAY[r]}"><span>${r}</span></label>`).join('')}</div></fieldset>
    ${send('I am planning a bathroom renovation.')}
  </form>
</div></section>
${qa('Renovation questions', [
      ['Do I need a plan from an architect?', "Not to swap fittings in the same places. If walls move, you add a room, or drains have to be moved or extended, the City may need plans. Ask before you break anything down."],
      ['Can we still live in the house?', "Usually, if there's a second toilet. We'll tell you beforehand on which days the water will be off."],
      ['Will I need a certificate afterwards?', 'If the geyser or the water pipes changed, keep the paperwork we give you. It saves trouble when you sell or claim.'],
    ])}` },

  'plumbing-maintenance': {
    title: 'Plumbing maintenance and small repairs in Somerset West',
    desc: "Dripping tap, running toilet, weak shower? Make one list and get it all done in one visit. Lightning Plumbers in Somerset West, Strand and Gordon's Bay. 072 571 6179.",
    msg: 'I have a few small plumbing jobs.',
    body: () => `
<section class="hero sv-hero sv-list"><div class="wrap">
  <div class="list-head"><h1>One visit for the whole list</h1>
    <p class="lede">The dripping tap, the toilet that never quite stops, the shower that lost its push. Tap everything that needs doing and send it as one message.</p></div>
  <form class="jobs" aria-label="Small jobs around the house">
    ${[['Bathroom', ['Dripping tap', 'Toilet keeps running', 'Weak shower', 'Leak under the basin', 'Loose toilet']],
      ['Kitchen', ['Slow sink', 'New mixer', 'Dishwasher or washing machine point', 'Leak under the sink']],
      ['Outside', ['Garden tap', 'Stopcock is stuck', 'Overflow pipe drips', 'Gutter into the drain']],
      ['Everywhere', ['Pipes bang', 'Low pressure', 'Geyser service', 'Not sure what it is']]]
      .map(([r, l]) => `<fieldset><legend>${r}</legend><div class="chips">${l.map((j) => `<label class="chip"><input type="checkbox" value="${SAY[j]}"><span>${j}</span></label>`).join('')}</div></fieldset>`).join('')}
    <div class="sheet jobs-send">${send('I have a few small plumbing jobs.')}</div>
  </form>
</div></section>
<section class="sv" aria-labelledby="y-h"><div class="wrap two">
  <div><h2 id="y-h">Worth doing once a year</h2><p class="sub">Ten minutes that can save you a night with buckets.</p></div>
  <ol class="steps">
    <li><b>Close and open the stopcock.</b> One that hasn't moved in years is the one that sticks on the night you need it.</li>
    <li><b>Read the meter with everything off.</b> <a href="burst-pipes-and-leaks.html#m-h">The 15 minute test</a> finds a hidden leak.</li>
    <li><b>Look at the geyser's overflow outside.</b> A steady trickle: book it this week. <a href="burst-geysers.html#g-s">Hot water or steam</a> from it: call us now.</li>
    <li><b>Clear the gully</b> outside the kitchen before the winter rain.</li>
  </ol>
</div></section>
<section class="sv sv-team" aria-labelledby="tm-h"><div class="wrap">
  <figure class="photo lift team-photo">${img('team', 800, 1600, 1600, 1066, 'The Lightning Plumbers team in navy uniforms, standing in front of the company van', '(max-width: 1240px) 100vw, 1240px')}</figure>
  <div class="proper-head"><h2 id="tm-h">You'll get to know us</h2><p class="sub">Ask for Martin Rossouw, who started the business, or for whoever came last time.</p></div>
</div></section>
${qa('Before you book', [
      ['Is a dripping tap worth a visit?', "On its own it can wait, though it's still water you pay for. Put it on the list with two other things and it makes sense."],
      ['Can I buy the tap or mixer myself?', "Yes. Send us a photo or the model first, so we can check it suits your water pressure and the holes you've got."],
      ['Do you work for landlords and complexes?', 'Yes. Send us the address, the problem and who will let us in, and tell us who should get the invoice.'],
    ])}` },
};

const strip = (t) => t.replace(/&nbsp;/g, ' ');
for (const [slug, p] of Object.entries(pages)) {
  const others = nav.filter(([s]) => s !== slug);
  const ld = { '@context': 'https://schema.org', '@type': 'Service', name: nav.find(([s]) => s === slug)[1], description: p.desc, areaServed: ['Somerset West', 'Strand', "Gordon's Bay"], provider: { '@type': 'Plumber', name: 'Lightning Plumbers', telephone: '+27725716179', email: 'info@lightningplumbers.co.za', openingHours: 'Mo-Su 00:00-24:00' } };
  const html = `<!DOCTYPE html>
<html lang="en-ZA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${p.title} · Lightning Plumbers</title>
<meta name="description" content="${p.desc}">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#F6F7F5">
<meta property="og:type" content="website">
<meta property="og:title" content="${p.title}">
<meta property="og:description" content="${p.desc}">
<meta property="og:url" content="https://shandre04.github.io/lightning-plumbers-preview/${slug}.html">
<meta property="og:image" content="https://shandre04.github.io/lightning-plumbers-preview/images/share.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/mark.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/touch-icon.png">
<link rel="preload" href="assets/fonts/figtree-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="styles.css">
<link rel="stylesheet" href="service.css">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script>
  document.documentElement.classList.add('js');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('motion');
</script>
</head>
<body class="svc">
<!-- Generated by _build/pages.cjs. Edit the words there. -->
<a class="skip" href="#main">Skip to the page</a>
${mark}
<aside class="concept" aria-label="About this page"><span class="concept-long">Concept by Coppice for lightningplumbers.co.za · not live</span><span class="concept-short">Concept by Coppice · not live</span></aside>
<header class="top"><div class="wrap top-in">
  <a class="brand" href="index.html" aria-label="Lightning Plumbers, home"><svg class="mark" viewBox="1 2 47 47" aria-hidden="true"><use href="#mark"/></svg><span class="word"><b>LIGHTNING</b>PLUMBERS</span></a>
  <nav class="nav" aria-label="Main"><a href="index.html#services">Services</a><a href="${slug === 'burst-geysers' ? '#g-c' : 'index.html#insurance'}">Insurance claims</a><a href="index.html#areas">Areas</a></nav>
  <a class="btn btn-primary btn-sm head-call" href="${tel}">${phone}${num}</a>
  <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu"><span class="menu-ico" aria-hidden="true"><i></i><i></i></span><span class="menu-label">Menu</span></button>
</div>
<div class="menu" id="menu"><nav class="wrap menu-in" aria-label="Services">${nav.map(([s, t]) => `<a href="${s}.html"${s === slug ? ' aria-current="page"' : ''}>${t}</a>`).join('')}<a class="btn btn-primary menu-call" href="${tel}">Call ${num}</a></nav></div>
</header>
<main id="main">${p.body(p)}
<section class="also" aria-labelledby="al-h"><div class="wrap two"><h2 id="al-h">Something else?</h2><ul class="also-l">${others.map(([s, t, d]) => `<li><a href="${s}.html"><b>${t}</b><span>${d}</span></a></li>`).join('')}</ul></div></section>
</main>
<footer class="foot"><div class="wrap foot-in"><div><a href="index.html" class="word word-light"><b>LIGHTNING</b>PLUMBERS</a>
<p><a href="${tel}">${num}</a> · <a href="mailto:info@lightningplumbers.co.za">info@lightningplumbers.co.za</a></p><p>Open 24/7 in Somerset West, Strand, Gordon's Bay and <a href="index.html#areas">nearby</a></p></div><div class="foot-meta"><span>Site by Coppice</span></div></div></footer>
<nav class="bar" aria-label="Quick contact"><a class="btn btn-primary" href="${tel}">Call ${num}</a><a class="btn btn-ghost bar-wa" href="${wa(p.msg)}" target="_blank" rel="noopener"><span>WhatsApp</span></a></nav>
<script src="main.js" defer></script>
<script src="service.js" defer></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(root, `${slug}.html`), html);
}
console.log('wrote', Object.keys(pages).join(', '));
