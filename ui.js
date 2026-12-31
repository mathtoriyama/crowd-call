const $ = id => document.getElementById(id);
const icons = {
  timer:'<path d="M10 2h4m-2 0v3m6 2 2-2m-8 9 3-4"/><circle cx="12" cy="13.5" r="8.5"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  play:'<path d="M6 4v16l13-8Z" fill="currentColor"/>',
  restart:'<path d="M4 4v6h6M4 10a8.5 8.5 0 1 1 .6 6"/>',
  monitor: '<rect x="2" y="3.5" width="20" height="14" rx="2.5"/><path d="M12 18v3M8 21h8"/>',
  deck: '<rect x="2" y="8" width="20" height="13" rx="2.3"/><path d="M5 5h14M8 2h8M9.6 13a2.4 2.4 0 1 1 3.8 2c-.9.55-1.4.7-1.4 1.4m0 2.1h.01"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  quiet: '<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m-5 0 5-5"/>',
  settings: '<path d="M10 2h4l.7 2.5 1.9.9 2.4-.9 2 3.5-1.8 1.9.1 2.1 2 1.9-2 3.6-2.7-.5-1.7 1.2L14 21h-4l-.8-2.8-1.9-1.1-2.5.5-2-3.5 2-2v-2.1l-1.9-2 2-3.5 2.6.9 1.8-.9z" transform="translate(0 .5)"/><circle cx="12" cy="12" r="3.3"/>',
  expand:'<path d="M3 9V4h6M15 4h6v5M21 15v5h-6M9 20H3v-5"/>',
  x: '<path d="M5 5l14 14m0-14L5 19" stroke-width="3.3"/>',
  eye: '<path d="M1.5 12s3.4-7.2 10.5-7.2S22.5 12 22.5 12 19 19.2 12 19.2 1.5 12 1.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  hide: '<path d="M3 3l18 18M10 5q8-1.5 12.5 7-1 2-3 4M5.5 6.5a17 17 0 0 0-4 5.5Q7 22 17 18M9.8 10a3 3 0 0 0 4.3 4.3"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  undo: '<path d="M3 4v7h7M3 11a9 9 0 1 1 2 8" stroke-width="2.4"/>',
  skip: '<path stroke-width="1.8" fill="currentColor" d="M4 5q0-1.5 1.4-.5l10 7q.7.5 0 1.1l-10 7Q4 20.4 4 19z"/><path d="M20 5v14" stroke-width="3.1"/>',
  pen:'<path d="M4 15 16 3q1-1 2 0l3 3q1 1 0 2L9 20l-6 1zM14 5l5 5"/>',
  trophy:'<path d="M6 3h12v5q0 7-6 7T6 8zM6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v4m-4 2h8m-6-1h4"/>',
  plus:'<path d="M12 4v16M4 12h16"/>',
  check:'<path d="M4 12l5 5L20 6"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 10a3 3 0 1 1 4.6 2.6Q12 13.4 12 14.6m0 2.9h.01"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/>',
  shuffle:'<path d="M3 6h1q4 0 6 3m4 7q1 2 5 2h2m-3-3 3 3-3 3M3 18h1c7 0 8-12 15-12h2m-3-3 3 3-3 3"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/>',
};
const icon = id => '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">'+icons[id]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const accentPaths = [
  'M20 0Q21 17 40 20Q22 23 20 40Q18 22 0 20Q18 18 20 0',
  'M20 3l5 12 13 1-10 9 3 13-11-7-12 7 3-13-9-9 13-1z',
  'M16 1h18L21 17h13L8 40l8-17H5z',
  'M3 12h35v14H3z'
];
const accents=[
  [0,12,11,28,0,'#ffda44'],[0,13.9,10,12,0,'#e6b4ff'],[3,5,23,15,-60],
  [2,22,8,36,-9],[1,2.5,64,35,-20],[0,20,71,18,10,'#ebc8ff'],[0,11,80,31,0],
  [3,24,87,17,35],[3,9,65,15,35,'#ea85cd'],[0,84,12,18,0,'#e6b4ff'],
  [1,92,14,45,16],[3,79,7,16,-28,'#ea85cd'],[0,95,35,20,0,'#ffd550'],[0,96,37,11,0],
  [2,89.5,78,52,7],[3,93.5,68,17,25],[0,80,74,28,0,'#ffda44'],[0,78.9,75.5,12,0],
  [0,20,56,13,0],[0,4,44,12,0],[3,74,83,13,-56]
];
$('accents').innerHTML=accents.map(([kind,x,y,size,rotation,c])=>
  '<svg viewBox="-2 -2 44 44" fill="'+(kind===1||kind===2?'none':c||'#bc92ff')+'" stroke="'+(kind===1||kind===2?'#b38bff':'none')+'" stroke-linejoin="round" stroke-width="3.4" style="left:'+x+'%;top:'+y+'%;width:'+size+'px;transform:translate(-50%,-50%) rotate('+rotation+'deg);opacity:'+(c?.9:kind===0?.73:.5)+'"><path d="'+accentPaths[kind]+'"/></svg>').join('');
