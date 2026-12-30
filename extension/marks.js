// The same hand-drawn marks appear on the post, in the picker and in the
// toolbar preview. Each instance owns its paint IDs, including on X's timeline.
(() => {
  'use strict';
  const styles = ['pearl', 'eclipse', 'bloom', 'orbit', 'ribbon', 'ink'];
  const normalize = style => styles.includes(style) ? style : styles[0];
  let current = styles[0];
  let serial = 0;

  function node(name, attrs) {
    const item = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, value);
    return item;
  }

  function draw(style = current, saved = false) {
    const width = style === 'ink' ? 52 : style === 'orbit' ? 30 : 26;
    const svg = node('svg', {
      'aria-hidden': true, focusable: false, viewBox: '0 0 ' + width + ' 24',
      width, height: 24, fill: 'none', stroke: 'none', 'data-bm-mark': style,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round'
    });
    function gradient(colors, radial = false) {
      const id = 'bm-paint-' + (++serial);
      const paint = radial
        ? node('radialGradient', { id, cx: '.27', cy: '.18', r: '.93' })
        : node('linearGradient', { id, x1: '0', y1: '0', x2: '.7', y2: '1' });
      colors.forEach((color, index) => {
        paint.append(node('stop', { offset: index / (colors.length - 1), 'stop-color': color }));
      });
      svg.append(paint);
      return 'url(#' + id + ')';
    }
    function path(d, fill, props = {}) {
      svg.append(node('path', {d, fill, ...props}));
    }
    function stroke(d, color, weight, props = {}) {
      path(d, 'none', { stroke: color, 'stroke-width': weight, ...props });
    }
    function spark(x, y, r, color) {
      path('M0-4Q.55-.55 4 0 .55.55 0 4-.55.55-4 0-.55-.55 0-4Z', color,
        {transform: 'translate(' + x + ' ' + y + ') scale(' + r / 4 + ')'});
    }

    // Keep the center silhouette large enough to read at timeline size.
    // Only the surround turns on hover, so the check stays legible.
    function centerGlyph(color, offset = 0) {
      const props = {'data-bm-glyph': '', transform: 'translate(' + offset + ' 0)'};
      if (saved) stroke('M7.9 12.3l3.4 3.4 6.8-7.4', color, 2.65, props);
      else path('M8.4 7.6q0-1.7 1.7-1.7h5.8q1.7 0 1.7 1.7v10q0 1.1-1 .48L13 15.5l-3.6 2.58q-1 .62-1-.48Z',
        color, props);
    }

    if (style === 'pearl') {
      const enamel = gradient(saved ? ['#ffffeb','#a9ffd9','#46efad','#0aa18c'] :
        ['#ffffff','#b6fff4','#55e5ed','#1690bc'], true);
      svg.append(node('circle', {cx:13, cy:12, r:11, fill:enamel, stroke:'#0a6b79', 'stroke-width':.85}));
      stroke('M4.3 9.3a9.2 9.2 0 0 1 12-5.8', '#ffffff', 1.35);
      stroke('M10 20.8a9.4 9.4 0 0 0 11.6-5', '#e4fff8', 1.2);
      centerGlyph('#05394a');
      spark(20.8,5.9,3.25,'#fffef0');
    } else if (style === 'eclipse') {
      const gold = saved ? '#90ffcd' : '#ffcf67';
      const sky = gradient(saved ? ['#174a45','#042427'] : ['#273e52','#061420']);
      svg.append(node('circle', {cx:13, cy:12, r:10.9, fill:sky, stroke:gold, 'stroke-width':1}));
      path('M12.3 2.25a9.8 9.8 0 0 0 1.5 19.5C5.4 19.8 3.9 7.3 12.3 2.25Z',gold);
      spark(19.8,6.1,2.75,gold);
      spark(20.5,14.6,1.5,'#fff9dd');
      spark(8.6,4.9,1.2,'white');
      centerGlyph(saved ? gold : '#fff8df', .85);
    } else if (style === 'bloom') {
      const petals = gradient(saved ? ['#fff9b6','#9afb96','#36cea1'] :
        ['#fff389','#ffb21f','#fa741a']);
      path('M9.5 3.6C10-.3 16-.3 16.5 3.6C20 .8 24.2 5 21.4 8.5C25.3 9 25.3 15 21.4 15.5' +
        'C24.2 19 20 23.2 16.5 20.4C16 24.3 10 24.3 9.5 20.4C6 23.2 1.8 19 4.6 15.5' +
        'C.7 15 .7 9 4.6 8.5C1.8 5 6 .8 9.5 3.6Z',petals,
        {stroke:saved ? '#148e6b' : '#cc650c', 'stroke-width':.7});
      svg.append(node('circle', {cx:13, cy:12, r:7.85, fill:saved ? '#c5ffbb' : '#ffe670'}));
      stroke('M5.3 5.8q.7-1.5 2.3-1.4M11.5 3.2q.7-1 2-1','#fffac8',1.1);
      centerGlyph(saved ? '#095939' : '#69300c');
    } else if (style === 'ribbon') {
      const back = gradient(['#2fc8c5','#07869c','#04516d']);
      const face = gradient(saved ? ['#d1fff0','#52ffc6','#27cf99'] : ['#c9fff5','#54ebf4','#15aee4']);
      path('M10 2.8 20 5q2 .4 1.5 2.4L18.7 21q-.35 1.7-1.6.7L12 17l-5.5 1.6Z',back);
      path('M4 5Q4 2 7 2h8q3 0 3 3v15.5q0 1.8-1.55.8L11 17.65 5.55 21.3Q4 22.3 4 20.5Z',face,
        {stroke:'#135976', 'stroke-width':.55});
      stroke('M5.2 6V5q0-1.95 2-1.95h7.2','#ffffffa6',.9);
      if (saved) stroke('M7.5 10.3 10 12.9l4.9-5.4','#053d3c',2.1);
      else stroke('M8 10h6m-3-3v6','#063456',1.85);
      spark(21.5,4.1,3.8,'#fff5b1');
    } else if (style === 'ink') {
      // The lettering and the highlighter are both paths. No external font.
      const paper = gradient(saved ? ['#a5ffca','#54f4b7'] : ['#fbff91','#ffe34e']);
      path('M3.5 5 48 2.5 46.7 4l4.5-.2-2 4 .8 1.3-1.5 2.5.9.8-1.4 3.1.4 3.4L4 21l.8-1.6-3.8.4 2.4-4.6-.9-1.8 1.3-3.5L2.4 9Z',paper,
        {stroke:'#a97a1f','stroke-width':.4});
      path('M4 6 44.5 3.5 5.2 7.4 2.4 14Z','#ffffff66');
      const ink = '#1a1931';
      if (saved) {
        stroke('M16 12.5q3.8 1.7 5.4 4.3Q27 10 35 6.6',ink,2.6);
        stroke('M35 10.5l2 1m-3 1.5.5 1.5',ink,1.3);
      } else {
        stroke('M18.15 8.6C22.4 3 11.2 6.7 10.6 9.7c-.48 2.5 8.5.7 7.2 3.9-1.15 2.9-11 5.1-8.5 1.3',ink,1.83);
        stroke('M25.5 10.1c-.1-2.2-5.7.6-6.2 4.2-.5 3.5 5.4-1.9 6.8-5.1-1.1 2.4-2.8 8.6 1.8 4.3M29.3 9.1c-.15 1.7-.5 6 1 6.1 1.4 0 4.8-4.9 4.2-6.8M36.4 12.9c8.8-3.2 4.6-6.9 1.4-3.1-4 4.8-.5 7 5.4 2.8',ink,1.73);
      }
    } else {
      const orb = gradient(saved ? ['#effff7','#6effc9','#0abc9a','#126583'] :
        ['#ffffda','#ffdf83','#ff9c2f','#be511c'], true);
      stroke('M3 18C-1 14 23 2.3 27.8 5.8','#ffbc4b',1.45);
      svg.append(node('circle', {cx: 15, cy: 12, r: 9.4, fill: orb, stroke: '#a9500b', 'stroke-width': .6}));
      stroke('M1.8 16.5C.8 24 33.5 9.2 27.8 5.8','#fff3aa',1.9);
      if (saved) stroke('M11 10.2 13.6 12.3l4.4-5','#07333a',1.95);
      else spark(14,9.5,5.3,'#793303');
      spark(26,17,3.5,'#fff3ad');
    }
    return svg;
  }

  const listeners = new Set();
  function select(value) {
    current = normalize(value);
    for (const fn of listeners) fn(current);
  }
  let changed = false;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.markStyle) {
      changed = true;
      select(changes.markStyle.newValue);
    }
  });
  chrome.storage.local.get('markStyle').then(({markStyle}) => {
    if (!changed) select(markStyle);
  });
  globalThis.BookmarkerMarks = {
    draw, styles,
    onChange(fn) { listeners.add(fn); fn(current); }
  };
})();
