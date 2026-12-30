// Scene coordinates follow the crop of the 1672 × 941 background painting.
(() => {
  'use strict';

  function railway(stage) {
    function layer(parent, className) {
      const part = document.createElement('div');
      part.className = className;
      parent.append(part);
      return part;
    }
    layer(stage, 'bm-railway');
    for (const direction of ['outbound', 'return']) {
      const train = layer(stage, 'bm-train bm-' + direction);
      for (let i = 0; i < 2; i++) {
        const car = layer(train, 'bm-car');
        // Axle centres in the carriage's 640 × 180 drawing.
        for (const x of [74,136,500,562]) {
          const wheel = layer(car, 'bm-wheel');
          wheel.style.left = (x - 11) / 640 * 100 + '%';
        }
      }
    }
    layer(stage, 'bm-meadow');
  }

  function populate(backdrop, name) {
    const stage = document.createElement('div');
    stage.className = 'bm-stage';
    function place(effect, x, y, width, delay, period) {
      const el = document.createElement('i');
      el.className = 'bm-' + effect;
      el.style.cssText = `left:${x}%; top:${y}%; width:${width}%; animation-delay:-${delay}s; animation-duration:${period}s`;
      stage.append(el);
    }

    if (name === 'lantern') {
      // Hand-positioned halos on the foreground paper lanterns.
      place('lamp', 7.2, 34, 29, 0, 5.4);
      place('lamp', 96.1, 28.5, 11, 1, 4);
      place('lamp', 90.6, 38.5, 9, 1.5, 4.6);
      place('lamp', 85.3, 46, 7, .3, 4.9);
      for (const layer of ['far', 'near']) {
        const drops = document.createElement('div');
        drops.className = 'bm-rain bm-' + layer;
        stage.append(drops);
      }
    } else {
      // Sea reflections are behind the train. Loose leaves drift in front.
      const glints = [[10.7,39],[14.8,61],[6.9,57],[14.6,57.5],[12,62],[19.5,67],
        [18,68],[29,61],[38,56],[58,68],[69,62],[85,59],[90.6,63],[95,60],[98,63]];
      glints.forEach(([x,y], i) => place('glint', x,y, .55 + (i%4)*.18, i*1.9, 3.4 + i%4));
      railway(stage);
      // Bias the breeze towards the two visible margins of a desktop feed.
      const starts = [-8, 75, 2, 85, 12, 71, 7, 81, -4, 88, 9, 79, 0, 65, 17, 91];
      starts.forEach((x,i) => place('leaf', x, -8, .52 + (i%5)*.14, (i*7.1+3)%16, 12 + i%6));
    }
    backdrop.replaceChildren(stage);
  }

  // One seamless vector tile for each depth, composited by translation.
  function rainTile(seed, length) {
    let paths = '';
    for (let i = 1; i <= 45; i++) {
      const x = (seed*i*73) % 293, y = (seed*i*i*31) % 290;
      paths += `<path opacity="${.2 + (i%7)*.11}" d="M${x} ${y}v${length+i%9}"/>`;
    }
    const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="293" height="320">
      <g stroke="#eafff9" stroke-width="1" stroke-linecap="round">${paths}</g></svg>`;
    return 'url("data:image/svg+xml,' + encodeURIComponent(tile) + '")';
  }

  const art = chrome.runtime.getURL('assets/');
  const css = `
    [data-bm-backdrop] { container-type: size; }
    [data-bm-backdrop] .bm-stage {
      container-type: size;
      position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%);
      width: max(100%, 177.68cqh); height: max(100%, 56.28cqw);
    }
    @media (min-aspect-ratio: 21/9) {
      html[data-bm-appearance=coast] body > [data-bm-backdrop] { background-position-y: 68% !important; }
      html[data-bm-appearance=coast] [data-bm-backdrop] .bm-stage {
        top:68%; transform:translate(-50%,-68%);
      }
    }
    [data-bm-backdrop] .bm-railway, [data-bm-backdrop] .bm-meadow {
      position: absolute; inset: 0;
      background: url("${art}railway.svg") center / 100% 100% no-repeat;
    }
    /* Follow the flower tops so the train runs behind the foreground. */
    [data-bm-backdrop] .bm-meadow {
      background-image: url("${art}coast.webp");
      clip-path: polygon(0 70%,2% 72%,3% 69%,4% 69%,5% 67%,6% 69%,7.9% 69%,7.5% 73%,
        9% 76%,10% 74%,11% 76%,13% 75%,12% 78%,15% 79%,16% 77%,19% 77%,20% 79%,
        23% 78%,24% 79.8%,29% 78%,35% 80%,42% 78.5%,48% 80%,60% 79%,69% 80%,
        74% 78%,80% 79%,84% 77%,86% 78%,88% 74%,89% 72%,91% 75%,93% 72%,95% 76%,
        97% 70%,99% 69%,100% 70%,100% 100%,0 100%);
    }
    [data-bm-backdrop] .bm-train {
      position:absolute; left:0; bottom:24.14%; width:84%; aspect-ratio:1280/180;
      display:flex; transform: translateX(-71%);
    }
    [data-bm-backdrop] .bm-train::before {
      content:''; position:absolute; bottom:-1.5%; left:1%; width:98%; height:10%;
      border-radius: 50%; background:#17291ec9; filter:blur(3px);
    }
    [data-bm-backdrop] .bm-car {
      width:50%; position:relative;
      background: url("${art}train.svg") center / contain no-repeat;
    }
    [data-bm-backdrop] .bm-return .bm-car { background-image:url("${art}train.svg#express"); }
    [data-bm-backdrop] .bm-car:first-child { transform:scaleX(-1); }
    [data-bm-backdrop] .bm-wheel {
      position:absolute; width:3.4375%; aspect-ratio:1; bottom:0; border-radius:50%;
      background: radial-gradient(circle,#a8a390 0 14%,#383f3a 16% 27%,transparent 29% 63%,#202826 65%),
        conic-gradient(#263439,#9a9a87 18%,#343c3b 25%,#162629 70%,#65716a 82%,#263439);
    }
    [data-bm-backdrop] .bm-return { visibility:hidden; }
    /* Each train travels 184% of the scene in 12 s. The timetable leaves
       four clear seconds between trains. Reverse the rear car's wheel spin
       to account for its mirrored cab. One rotation = 22π drawing units. */
    @media (prefers-reduced-motion: no-preference) {
      [data-bm-backdrop]:not([data-still]) .bm-train {
        animation: bm-crossing 32s -.8s linear infinite;
      }
      [data-bm-backdrop]:not([data-still]) .bm-return {
        animation-direction: reverse; animation-delay:-4.8s; visibility:visible;
      }
      [data-bm-backdrop]:not([data-still]) .bm-wheel {
        animation: bm-roll .2958s linear infinite;
      }
      [data-bm-backdrop]:not([data-still]) .bm-outbound .bm-car:first-child .bm-wheel,
      [data-bm-backdrop]:not([data-still]) .bm-return .bm-car:last-child .bm-wheel {
        animation-direction:reverse;
      }
    }
    @keyframes bm-roll { to { transform:rotate(1turn); } }
    @keyframes bm-crossing {
      0% { transform:translateX(-100%); }
      37.5%,100% { transform:translateX(100cqw); }
    }
    [data-bm-backdrop] .bm-stage > i {
      position: absolute; display: block; aspect-ratio: 1; animation-iteration-count: infinite;
    }
    [data-bm-backdrop] .bm-lamp {
      translate: -50% -50%; animation-name: bm-breathe;
      background: radial-gradient(closest-side, #fff891ad, #ffad2d68 46%, transparent);
      mix-blend-mode: screen;
    }
    @keyframes bm-breathe {
      0%,100% { opacity: .22; transform: scale(.88); }
      39% { opacity: .84; transform: scale(1.15); }
      58% { opacity: .57; transform: scale(1); }
      67% { opacity: .74; transform: scale(1.06); }
    }
    [data-bm-backdrop] .bm-rain {
      position: absolute; inset: -320px -5% 0; opacity: .28;
      background-image: ${rainTile(17,12)};
      animation: bm-shower .79s linear infinite;
    }
    [data-bm-backdrop] .bm-far {
      background-image: ${rainTile(13,5)}; opacity: .19; animation-duration: 1.3s;
    }
    @keyframes bm-shower {
      from { transform: skewX(-2.5deg) translateY(0); }
      to { transform: skewX(-2.5deg) translateY(320px); }
    }
    [data-bm-backdrop] .bm-glint {
      translate: -50% -50%; animation-name: bm-shine; background: #ffffea;
      clip-path: polygon(50% 0,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0 50%,40% 40%);
    }
    @keyframes bm-shine {
      0%,35%,100% { transform: scale(0); opacity: 0; }
      13% { transform: scale(1.4); opacity: 1; }
    }
    [data-bm-backdrop] .bm-leaf {
      border-radius: 95% 0 95% 0;
      background: linear-gradient(135deg,#fff9a2 5%, #e8bf33 50%, #c87e1a 51%,#ffe351 80%);
      box-shadow: inset 0 0 0 1px #a7751644, 0 1px 2px #244e2a2e;
      animation-name: bm-breeze; animation-timing-function: linear;
    }
    [data-bm-backdrop] .bm-leaf:nth-child(3n) {
      background: linear-gradient(135deg,#dded72, #bfd84a 50%, #79a130 51%, #c9e23c);
    }
    @keyframes bm-breeze {
      0% { transform: translate(0,0) rotate(0deg); }
      18% { transform: translate(8vw,19cqh) rotate(82deg) rotateX(132deg); }
      33% { transform: translate(9vw,37cqh) rotate(160deg) rotateX(220deg); }
      54% { transform: translate(6vw,58cqh) rotate(216deg) rotateX(365deg); }
      79% { transform: translate(15vw,89cqh) rotate(312deg) rotateX(444deg); }
      100% { transform: translate(18vw,116cqh) rotate(410deg) rotateX(630deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      [data-bm-backdrop] .bm-stage > :is(i, .bm-rain) { display:none; }
    }
    [data-bm-backdrop][data-still] .bm-stage > :is(i, .bm-rain) { display:none; }
  `;

  globalThis.BookmarkerScenes = { populate, css };
})();
