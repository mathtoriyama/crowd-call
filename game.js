'use strict';
const player = document.documentElement.classList.contains('audience');
const modal = $('modal');
const sessionKey = 'crowd.call.session.v1';
const sourceURL = 'https://family-feud.com/new-years-eve-family-feud-questions';
const defaultTeams = [{name:'Red Foxes',score:0},{name:'Blue Sharks',score:0}];
const readyRound = {lineup:null,earned:[],leftovers:[],strikes:0,review:false,award:-1};
let game, custom=[], historyStack=[], soundOn=true, seeKey=false, screenWindow;
// The clock runs independently of scoring. Undoing a strike must never rewind it.
let roundTimer=null,timerSeconds=30,tickHandle,armedDeadline=0;
let effectTimer,toastTimer,context,revision='',channel;
const allRounds=()=>starterRounds.concat(custom);

// Shuffle IDs, leaving the bank's browsing order and each answer ranking intact.
function shuffledDeck(avoid=[]){
  const ids=allRounds().map(r=>r.id);
  for(let i=ids.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [ids[i],ids[j]]=[ids[j],ids[i]];
  }
  // Don't open with the previous question or the previous game's opener.
  if(avoid.includes(ids[0])){
    const options=ids.filter(id=>!avoid.includes(id));
    if(options.length){
      const j=ids.indexOf(choose(options));
      [ids[0],ids[j]]=[ids[j],ids[0]];
    }
  }
  return ids;
}
function newGame(teams=defaultTeams,goal=300,avoid=[]){
  const deck=shuffledDeck(avoid), id=deck[0];
  return {...readyRound,teams:teams.map(t=>({...t,score:0})),goal,id,number:1,deck,used:[id],champion:-1};
}
// An import or deletion changes the bank for saved undo snapshots as well.
// Insert new questions at random without reordering the existing ones.
function reconcileDeck(state){
  const available=new Set(allRounds().map(r=>r.id));
  const used=(state.used||[state.id]).filter(id=>available.has(id));
  const deck=(state.deck||[]).filter(id=>available.delete(id));
  for(const id of available)deck.splice(Math.floor(Math.random()*(deck.length+1)),0,id);
  return {...state,deck,used};
}
const current=()=>allRounds().find(r=>r.id===game.id);
const points=()=>game.earned.reduce((sum,i)=>sum+current().a[i][1],0);
const pointLabel = n=>n===1?'1 point':n+' points';
const escapeText = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const choose = list => list[Math.floor(Math.random()*list.length)];
const el = (tag,classname,text) => {
  const node=document.createElement(tag);
  if(classname)node.className=classname;
  if(text!==undefined)node.textContent=text;
  return node;
};
function notify(message,ms=2600){
  clearTimeout(toastTimer);
  $('toast').textContent=message;
  $('toast').classList.add('visible');
  toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),ms);
}
function loaded(value,restore=false){
  if(!value?.game || !Array.isArray(value.custom))return false;
  const prior=value.game;
  const oldStarter=/^b\d+$/.test(prior.id);
  if(oldStarter&&!restore)return false;
  const own=new Set(value.custom.map(r=>r.id));
  if(!oldStarter&&!own.has(prior.id)&&!starterRounds.some(r=>r.id===prior.id))return false;
  custom=value.custom;
  soundOn=value.soundOn??true;
  timerSeconds=value.timerSeconds||30;
  revision=value.revision;
  if(oldStarter){
    // The old question no longer exists. Keep banked points, never reuse its answer indices.
    game={...newGame(prior.teams,prior.goal,[...own]),teams:prior.teams,
      number:(prior.number||1)+(prior.award>=0?1:0),champion:prior.champion??-1};
    historyStack=[];roundTimer=null;
  }else{
    game=reconcileDeck(prior);
    const liveIds=new Set(game.deck);
    historyStack=(value.historyStack||[]).filter(state=>liveIds.has(state.id));
    roundTimer=value.roundTimer||null;
  }
  return true;
}
let needsSave=true;
try{
  const stored=JSON.parse(localStorage.getItem(sessionKey));
  if(loaded(stored,true))needsSave=stored.game.id!==game.id ||
    JSON.stringify(stored.game.deck)!==JSON.stringify(game.deck) || historyStack.length!==(stored.historyStack||[]).length;
}catch{}
if(!game)game=newGame();
function snapshot(){return {game,custom,soundOn,historyStack,revision,roundTimer,timerSeconds}}
function post(data){
  channel?.postMessage(data);
  if(screenWindow && !screenWindow.closed)screenWindow.postMessage(data,location.origin);
}
function save(effect){
  revision=Date.now()+'-'+Math.random();
  const data={...snapshot(),effect};
  try{localStorage.setItem(sessionKey,JSON.stringify(data))}
  catch{notify('Storage unavailable. Keep this window open to keep your scores.')}
  post({kind:'update',data});
  window.syncPhoneBoard?.();
}
function receive({kind,data}={}){
  if(kind==='request'&&!player){post({kind:'update',data:snapshot()});return}
  if(kind!=='update'||data.revision===revision)return;
  if(loaded(data)){
    if(modal.open)modal.close();
    render(data.effect);
  }
}
try{
  channel=new BroadcastChannel('crowd-call-game-v1');
  channel.onmessage=e=>receive(e.data);
}catch{}
window.addEventListener('message',e=>{if(e.origin===location.origin && (e.source===window.opener||e.source===screenWindow))receive(e.data)});
window.addEventListener('storage',e=>{
  if(e.key===sessionKey && e.newValue)receive({kind:'update',data:JSON.parse(e.newValue)});
});
// Store immutable score snapshots. Revealing leftover answers never changes the pot.
function commit(change,effect){
  historyStack=[...historyStack.slice(-79),game];
  game={...game,...change};
  if(change.id || roundComplete())roundTimer=null;
  save(effect);render(effect);playSound(effect?.type);
}
function undo(){
  if(!historyStack.length)return;
  const prior=game;
  game=reconcileDeck(historyStack.pop());
  window.alignPhoneSeat?.();
  if(prior.id!==game.id||prior.number!==game.number||roundComplete())roundTimer=null;
  save();render();notify('Last action undone',1350);
}
function flip(i){
  if(!current().a[i] || game.review)return;
  const removing=game.earned.includes(i);
  if(game.award!==-1){
    if(removing)return;
    const alreadyShown=(game.leftovers||[]).includes(i);
    const leftovers=alreadyShown?game.leftovers.filter(n=>n!==i):[...(game.leftovers||[]),i];
    commit({leftovers},{type:alreadyShown?'hide':'flip',i});
    return;
  }
  const earned=removing?game.earned.filter(n=>n!==i):[...game.earned,i];
  commit({earned,...(!removing&&window.nextInLine?.(false))},{type:removing?'hide':'flip',i});
}
function strike(){
  if(game.strikes>=3||game.award!==-1||game.review||game.earned.length===current().a.length)return;
  commit({strikes:game.strikes+1,...window.nextInLine?.(game.strikes===2)},{type:'strike'});
}
function award(index){
  if(game.award!==-1)return;
  const value=points();
  if(!value){notify('Reveal a correct answer to build the round score.');return}
  const teams=game.teams.map((t,i)=>i===index?{...t,score:t.score+value}:t);
  const champion=game.goal>0&&teams[index].score>=game.goal&&game.champion===-1?index:game.champion;
  const win=champion!==game.champion;
  commit({teams,award:index,champion},{type:win?'win':'award',index,value});
  if(win)showWinner();
}
function advance(id){
  const usedIds=new Set(game.used);
  const next=game.deck.find(questionId=>!usedIds.has(questionId));
  const fresh=next===undefined;
  const deck=fresh?shuffledDeck([game.id]):game.deck;
  const chosen=id || next || deck[0];
  const proceed=()=>{
    if(modal.open)modal.close();
    // Switching the opening prompt in the bank is still round one.
    const replacing=id && game.number===1 && !game.strikes && !game.earned.length && !game.review;
    const used=fresh||replacing?[chosen]:[...new Set([...game.used,chosen])];
    commit({...readyRound,number:replacing?1:game.number+1,id:chosen,used,deck}, {type:'new'});
  };
  if(game.award===-1 && points()>0){
    confirmAction('Leave points behind?','There are unawarded points on the board. Give '+pointLabel(points())+' to a team or skip this round.','Skip round',proceed);
  }else proceed();
}
function openPlayer(){
  const url=new URL(location.href);url.searchParams.set('screen','1');
  if(screenWindow && !screenWindow.closed)screenWindow.focus();
  else screenWindow=window.open(url.toString(),'CrowdCallPlayers','popup,width=1260,height=840');
  if(!screenWindow){notify('Allow pop-ups for this site to open the player screen.',5000);return}
  notify('Move the player window to your TV, then open the answer key here.',4700);
}
function playSound(type){
  if(!soundOn||player||!type||type==='hide')return;
  try{
    if(!context)context=new (window.AudioContext||window.webkitAudioContext)();
    if(context.state==='suspended')context.resume();
    const notes={
      flip:[659,988],strike:[136,117],award:[523,659,784,1047],win:[523,659,784,1047,784,1047,1319],
      new:[440,587,880],all:[659,784,988],timeout:[880,659,440]
    }[type] || [];
    notes.forEach((hz,i)=>{
      const bad=type==='strike', start=context.currentTime+i*(bad?.14:.095);
      const osc=context.createOscillator(),gain=context.createGain();
      osc.frequency.value=hz;osc.type=bad?'sawtooth':'sine';
      if(bad)osc.frequency.exponentialRampToValueAtTime(hz*.76,start+.22);
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(bad?.058:.145,start+.012);
      gain.gain.exponentialRampToValueAtTime(.0001,start+(bad?.36:.48));
      osc.connect(gain).connect(context.destination);osc.start(start);osc.stop(start+.52);
    })
  }catch{}
}
function cross(active){
  return '<svg class="cross'+(active?' hit':'')+'" viewBox="0 0 36 36" aria-hidden="true"><path d="M8.3 2.4 18 12l9.7-9.6 6 6L24 18l9.7 9.6-6 6L18 24l-9.7 9.6-6-6L12 18 2.3 8.4z"/></svg>';
}
function special(effect){
  clearTimeout(effectTimer);const root=$('effect');root.replaceChildren();
  $('announce').textContent='';
  if(!effect)return;
  if(effect.type==='strike'){
    root.innerHTML=cross(true);
    effectTimer=setTimeout(()=>root.replaceChildren(),860);
    $('announce').textContent=game.strikes===3?'Three strikes. The other team can steal.':'Strike '+game.strikes;
  }
  if(effect.type==='flip')$('announce').textContent=current().a[effect.i].join(', ')+' points';
  if(['award','win'].includes(effect.type)){
    const team=game.teams[effect.index];
    notify(effect.type==='win'?team.name+' win with '+pointLabel(team.score)+'!':team.name+' +'+pointLabel(effect.value),effect.type==='win'?6500:2350);
    const colors=['#ffcf22','#ff4d62','#a6fbff','#f892fd','#fff','#48ceff'];
    for(let i=0;i<70;i++){
      let piece=el('i');
      piece.style.cssText='background:'+choose(colors)+';left:'+Math.random()*100+'%;--dx:'+(Math.random()-.5)*240+'px;animation-delay:'+Math.random()*.62+'s;animation-duration:'+(1.2+Math.random()*1.35)+'s';
      root.append(piece);
    }
    effectTimer=setTimeout(()=>root.replaceChildren(),3300);
  }
}
function drawTeam(t,i){
  const root=$('team'+i);
  root.classList.toggle('won',game.award===i);
  const label=el(player?'div':'button','name');
  label.append(el('span','',t.name));
  if(!player){
    label.insertAdjacentHTML('beforeend',icon('pen'));
    label.title='Edit team name or score';
    label.setAttribute('aria-label','Edit '+t.name+' and score');
    label.onclick=()=>settings(i);
  }
  const score=el('div','score'+(t.score>999?' big':''),t.score);
  const card=el('div','teamcard');
  card.append(label,score);
  if(!player){
    const btn=el('button','award');
    btn.innerHTML=icon(game.award===i?'check':'trophy')+(game.award===i?'Awarded':'Award points');
    btn.disabled=game.award!==-1;
    btn.title=game.award===-1?'Give '+pointLabel(points())+' to '+t.name:'Already awarded this round';
    btn.setAttribute('aria-label',btn.title);
    btn.onclick=()=>award(i);
    card.append(btn);
  }
  const mascot=el('div','mascot');mascot.setAttribute('aria-hidden','true');
  root.replaceChildren(mascot,card);
}
function fitLabels(){
  for(const label of document.querySelectorAll('.tile .label')){
    const tile=label.parentElement;
    tile.style.fontSize='';
    let fs=parseFloat(getComputedStyle(tile).fontSize);
    while(fs>10 && (label.scrollHeight>tile.clientHeight-7 || label.scrollWidth>label.clientWidth+1)){
      fs-=.7;tile.style.fontSize=fs+'px';
    }
  }
  for(const score of document.querySelectorAll('.score')){
    score.style.fontSize='';
    let fs=parseFloat(getComputedStyle(score).fontSize);
    while(fs>17 && score.scrollWidth>score.clientWidth+1){score.style.fontSize=(--fs)+'px'}
  }
}
function drawTiles(r,effect){
  const root=$('tiles');
  const focusIndex=document.activeElement?.dataset.tile;
  root.style.setProperty('--rows',Math.ceil(r.a.length/2));
  root.replaceChildren();
  r.a.forEach(([answer,value],i)=>{
    const earned=game.earned.includes(i),shown=earned||game.review||game.leftovers?.includes(i),preview=!shown&&!player&&seeKey;
    const tile=el(player?'div':'button','tile '+(shown?'open'+(earned?'':' unclaimed'):preview?'preview':'covered'));
    tile.dataset.tile=i;
    if(i===r.a.length-1 && i%2===0)tile.classList.add('wide');
    if((effect?.type==='flip'&&effect.i===i)||(effect?.type==='all'&&!earned)){
      tile.classList.add('flip');if(effect.type==='all')tile.style.animationDelay=i*.04+'s';
    }
    if(shown||preview){
      if(preview)tile.append(el('span','number',i+1));
      tile.append(el('span','label',answer),el('span','value',value));
    }else tile.append(el('span','rank',i+1));
    if(!player){
      tile.onclick=()=>flip(i);
      tile.disabled=game.review || (game.award!==-1&&earned);
      tile.setAttribute('aria-label',(shown?'Answer ':preview?'Reveal ':'Reveal answer ')+(i+1)+(shown||preview?', '+answer+', '+pointLabel(value):''));
      if(game.award!==-1&&!earned)tile.title=shown?'Cover this answer':'Show this answer without scoring';
      else if(!tile.disabled)tile.title=earned?'Hide and remove '+pointLabel(value):'Reveal answer '+(i+1);
    }
    root.append(tile);
  });
  fitLabels();
  if(focusIndex!==undefined)root.children[focusIndex]?.focus({preventScroll:true});
}
function setButton(id,svg,text){
  $(id).innerHTML=icon(svg)+text;
}
function render(effect){
  const r=current();
  if(!player){
    $('prompt').textContent=r.q;
    $('prompt').className=r.q.length>90?'verylong':r.q.length>53?'long':'';
  }
  $('round').textContent='Round '+String(game.number).padStart(2,'0');
  $('pot').textContent=points();
  const steal=game.strikes>=3&&game.award===-1&&!game.review&&game.earned.length<r.a.length;
  $('strike-label').textContent=steal?'Steal!':'Strikes';
  $('strike-label').classList.toggle('steal',steal);
  $('strikes').innerHTML=[0,1,2].map(i=>cross(i<game.strikes)).join('');
  $('strikes').setAttribute('aria-label',game.strikes+' out of 3 strikes');
  game.teams.forEach(drawTeam);
  drawTiles(r,effect);
  if(!player){
    setButton('sound',soundOn?'sound':'quiet','');
    $('sound').title=soundOn?'Mute sound effects':'Turn on sound effects';
    $('sound').setAttribute('aria-label',$('sound').title);
    setButton('key',seeKey?'hide':'eye',seeKey?'Hide key':'Answer key');
    $('key').classList.toggle('active',seeKey);
    $('key').setAttribute('aria-pressed',seeKey);
    const complete=game.review||game.earned.length+(game.leftovers?.length||0)===r.a.length;
    setButton('all','grid',complete && game.earned.length<r.a.length?'Hide rest':'Reveal all');
    $('all').title=complete?'Hide unscored answers (R)':'Show the rest without scoring (R)';
    $('all').disabled=game.earned.length===r.a.length;
    $('strike').disabled=game.strikes>=3||game.award!==-1||game.review||game.earned.length===r.a.length;
    $('undo').disabled=!historyStack.length;
  }
  renderTimer();
  special(effect);
}
function roundComplete(){
  return game.review || game.award!==-1 || game.earned.length===current().a.length;
}
function timeLeft(){
  if(!roundTimer)return 0;
  return roundTimer.endsAt?Math.max(0,roundTimer.endsAt-Date.now()):roundTimer.remainingMs;
}
function setTimer(value){
  if(player)return;
  roundTimer=value;
  save();renderTimer();
}
function startTimer(seconds=timerSeconds){
  if(player||roundComplete()||!Number.isInteger(seconds)||seconds<1||seconds>600)return;
  timerSeconds=seconds;
  setTimer({endsAt:Date.now()+seconds*1000,remainingMs:0});
}
function toggleTimer(){
  const left=timeLeft();
  if(!left){startTimer();return}
  setTimer(roundTimer.endsAt?{endsAt:0,remainingMs:Math.min(left,600000)}:{endsAt:Date.now()+left,remainingMs:0});
}
function clearTimer(){setTimer(null)}
function formatClock(seconds){
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
function renderTimer(){
  clearTimeout(tickHandle);
  const live=!!roundTimer;
  const hidden=!live&&(player||roundComplete());
  $('roundClock').hidden=$('timerBar').hidden=hidden;
  $('timerSetup').hidden=live;
  $('timerLive').hidden=!live;
  if(!live){
    armedDeadline=0;
    $('timerMessage').textContent='';
    if(!player){
      $('durationLabel').textContent=timerSeconds+'s';
      $('duration').title='Change timer duration';
      $('duration').setAttribute('aria-label','Change timer duration, '+timerSeconds+' seconds');
    }
    return;
  }
  // Render from a shared deadline so background tabs catch up without per-tick messages.
  const left=timeLeft(), seconds=Math.ceil(left/1000), paused=!roundTimer.endsAt;
  const status=!left?'expired':paused?'paused':seconds<=5?'urgent':'running';
  $('timerLive').dataset.status=status;
  $('timerValue').textContent=left?formatClock(seconds):'Time’s up!';
  $('timerPaused').hidden=!paused;
  const message=!left?'Time’s up!':paused?'Timer paused at '+formatClock(seconds):'Timer running';
  if($('timerMessage').textContent!==message)$('timerMessage').textContent=message;
  if(!player){
    const mode=!left?'restart':paused?'play':'pause';
    const label=!left?'Restart timer':paused?'Resume timer':'Pause timer';
    const button=$('toggleTimer');
    if(button.title!==label){
      button.innerHTML=icon(mode);
      button.title=label;
      button.setAttribute('aria-label',label);
    }
  }
  if(!left && armedDeadline===roundTimer.endsAt)playSound('timeout');
  armedDeadline=left?roundTimer.endsAt:0;
  if(left&&!paused)tickHandle=setTimeout(renderTimer,(left-1)%1000+1);
}
function chooseDuration(){
  dialog('Round timer','<form id="clockForm"><p>Everyone sees the countdown. You control the buzzer and scoring when time runs out.</p>'+
    '<div class="quickTimes">'+[5,10,15,30,60].map(n=>'<button class="action" type="button" data-seconds="'+n+'">'+n+'s</button>').join('')+'</div>'+
    '<label>Seconds (1–600)<input required id="seconds" type="number" min="1" max="600" step="1" inputmode="numeric" value="'+timerSeconds+'"></label>'+
    '<div class="row actions"><button type="submit" class="action" value="save">Save</button><button type="submit" class="action gold" value="start">'+icon('timer')+'Start timer</button></div></form>','clockDialog');
  const input=$('seconds'),buttons=modal.querySelectorAll('[data-seconds]');
  const select=()=>buttons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.seconds===input.value));
  buttons.forEach(b=>b.onclick=()=>{input.value=b.dataset.seconds;select()});
  input.oninput=select;select();
  $('clockForm').onsubmit=e=>{
    e.preventDefault();
    timerSeconds=input.valueAsNumber;
    modal.close();
    if(e.submitter?.value==='start')startTimer();
    else {save();renderTimer()}
  };
}
// Host dialogs never get sent to the audience window.
function dialog(title,html,css=''){
  modal.className=css;
  modal.innerHTML='<div class="dialoghead"><h2 id="dialog-title">'+escapeText(title)+'</h2><button class="iconbutton" id="close" aria-label="Close">'+icon('x')+'</button></div>'+html;
  $('close').onclick=()=>modal.close();
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function confirmAction(title,text,action,perform,back){
  dialog(title,'<p>'+escapeText(text)+'</p><div class="row actions"><button id="cancel" class="action">Go back</button><button id="confirm" class="action gold">'+escapeText(action)+'</button></div>');
  $('cancel').onclick=back||(()=>modal.close());
  $('confirm').onclick=()=>{modal.close();perform()};
  $('cancel').focus();
}
function resetGame(){
  modal.close();historyStack=[];seeKey=false;
  roundTimer=null;
  game=newGame(game.teams,game.goal,[game.id,game.used[0]]);
  save();render({type:'new'});playSound('new');
}
function showWinner(){
  const t=game.teams[game.champion];
  dialog(t.name+' win!', '<p>Victory with <b>'+pointLabel(t.score)+'</b>. Keep playing with these scores or start a fresh game.</p><div class="row actions"><button class="action" id="stay">Keep playing</button><button class="action gold" id="fresh">New game</button></div>');
  $('stay').onclick=()=>modal.close();$('fresh').onclick=resetGame;
}
function settings(teamIndex){
  dialog('Game settings','<form id="setup">'+game.teams.map((t,i)=>
    '<div class="fieldrow"><label>Team '+(i+1)+'<input id="name'+i+'" maxlength="18" value="'+escapeText(t.name)+'" required></label>'+
    '<label>Score<input id="score'+i+'" type="number" min="0" max="99999" value="'+t.score+'" required></label></div>').join('')+
    '<label>Winning score<input id="target" type="number" min="0" max="99999" value="'+game.goal+'" required></label><p class="fine">Use 0 to play without a score limit.</p>'+
    '<div class="row actions"><button type="submit" class="action gold">Save changes</button></div></form><hr>'+
    '<details><summary>How to host &amp; keyboard shortcuts</summary>'+
    '<ol><li>Open <b>Player screen</b> in this browser. Move that window to a TV or share just that window on a call.</li>'+
    '<li>Choose <b>Answer key</b> on the host screen. Tap a tile when guessed to flip it and add points. Tap it again to take it back.</li>'+
    '<li>Give a strike for a miss. At three strikes, let the other team guess once to steal. You decide the winner.</li>'+
    '<li>Use <b>Award points</b> on the winning team. Show missed answers one at a time after awarding points or use <b>Reveal all</b> at any time. These lilac tiles add no points. Pick <b>Next round</b> to continue.</li></ol>'+
    '<p><kbd>1</kbd>–<kbd>9</kbd> and <kbd>0</kbd> for tiles 1–10<br><kbd>K</kbd> Key &nbsp; <kbd>R</kbd> Reveal all &nbsp; <kbd>X</kbd> Strike<br><kbd>Z</kbd> Undo &nbsp; <kbd>N</kbd> Next round<br><kbd>T</kbd> Start, pause or resume timer</p></details>'+
    '<hr><div class="row between"><button class="textbutton" id="repeat">Reset round</button><button class="textbutton" id="newgame">New game</button></div>');
  if(typeof teamIndex==='number')$('name'+teamIndex).select();
  $('setup').onsubmit=e=>{
    e.preventDefault();
    const teams=game.teams.map((t,i)=>({name:$('name'+i).value.trim()||t.name,score:Number($('score'+i).value)}));
    const goal=Number($('target').value);
    const changed=goal!==game.goal || game.teams.some((t,i)=>t.score!==teams[i].score);
    if(changed && goal && Math.max(teams[0].score,teams[1].score)>=goal && teams[0].score!==teams[1].score){
      const champion=teams[0].score>teams[1].score?0:1;
      modal.close();commit({teams,goal,champion},{type:'win',index:champion});
      showWinner();
    }else{
      modal.close();commit({teams,goal,champion:changed?-1:game.champion});
    }
  };
  $('repeat').onclick=()=>confirmAction('Reset this round?','Hide the answers, clear the strikes and return any points awarded this round.','Reset round',()=>{
    roundTimer=null;
    const teams=game.teams.map((t,i)=>game.award===i?{...t,score:Math.max(0,t.score-points())}:t);
    commit({...readyRound,teams,champion:game.champion===game.award?-1:game.champion});
  },()=>settings());
  $('newgame').onclick=()=>confirmAction('Start a new game?','This shuffles all questions and clears scores, round progress and undo history. Team names, the winning score and added questions stay.','New game',resetGame,()=>settings());
}
function questionBank(){
  dialog('Question bank','<div class="between"><button class="action" id="random">'+icon('shuffle')+'Random round</button><button id="add" class="action gold">'+icon('plus')+'Add questions</button></div>'+
  '<div class="bankFilters"><input id="filter" type="search" placeholder="Question or number…" aria-label="Find a question"><select id="category" aria-label="Filter by category"><option value="">All categories</option></select></div>'+
  '<div class="between"><span id="count"></span><span class="fine">Choose a prompt to play it</span></div>'+
  '<div id="catalog"></div><p class="fine"><a href="'+sourceURL+'" target="_blank" rel="noopener noreferrer">New Year’s Eve by Family Feud Maker</a> includes 84 questions. The point values are estimates. Added questions stay in this browser.</p>','bank');
  for(const title of new Set(starterRounds.map(r=>r.category)))$('category').append(el('option','',title));
  if(custom.length)$('category').append(el('option','','Your questions'));
  $('add').onclick=addQuestions;
  $('random').onclick=()=>{
    const pool=filtered().filter(r=>r.id!==game.id);
    if(!pool.length)return;
    const rest=pool.filter(r=>!game.used.includes(r.id));
    advance(choose(rest.length?rest:pool).id);
  };
  function filtered(){
    const normalize=s=>s.toLowerCase().replaceAll('’',"'");
    const phrase=normalize($('filter').value.trim()).replace(/^#(?=\d)/,'');
    const category=$('category').value;
    return custom.concat(starterRounds).filter(r=>{
      const group=r.category||'Your questions';
      if(category&&category!==group)return false;
      if(/^\d+$/.test(phrase))return r.source===Number(phrase);
      return normalize(r.q).includes(phrase)||normalize(group).includes(phrase);
    });
  }
  function showList(){
    const list=filtered();
    $('random').disabled=!list.some(r=>r.id!==game.id);
    $('count').textContent=list.length+' question'+(list.length===1?'':'s');
    $('catalog').replaceChildren();
    list.forEach(r=>{
      const active=r.id===game.id;
      const article=el('article',active?'active':'');
      const btn=el('button','select');
      btn.append(el('span','',r.q),el('small','',(active?'Now playing  ·  ':game.used.includes(r.id)?'Played  ·  ':'')+(r.source?'#'+r.source+'  ·  '+r.category:'Your question')+'  ·  '+r.a.length+' answers'));
      btn.onclick=()=>active?modal.close():advance(r.id);
      const peek=el('button','iconbutton');peek.innerHTML=icon('eye');peek.title='Preview answers';peek.setAttribute('aria-label','Preview answers for '+r.q);
      peek.onclick=()=>{
        if(btn.querySelector('.answerrow')){
          btn.querySelectorAll('.answerrow').forEach(row=>row.remove());
          peek.innerHTML=icon('eye');peek.setAttribute('aria-expanded','false');
        }else{
          r.a.forEach(([a,v])=>{const b=el('b','answerrow',a);b.append(el('span','',v));btn.append(b)});
          peek.innerHTML=icon('hide');peek.setAttribute('aria-expanded','true');
        }
      };
      article.append(btn,peek);
      if(!r.source&&!active){
        const remove=el('button','iconbutton');remove.innerHTML=icon('trash');remove.title='Delete question';remove.setAttribute('aria-label','Delete '+r.q);
        remove.onclick=()=>confirmAction('Delete this question?',r.q,'Delete',()=>{
          custom=custom.filter(t=>t.id!==r.id);
          historyStack=historyStack.filter(g=>g.id!==r.id);
          game=reconcileDeck(game);save();questionBank();
        },questionBank);
        article.append(remove);
      }
      $('catalog').append(article);
    });
    if(!list.length)$('catalog').append(el('p','','No matching questions.'));
    $('catalog').scrollTop=0;
  }
  $('category').onchange=$('filter').oninput=showList;showList();
}
function addQuestions(){
  dialog('Add questions','<p>The 84 New Year’s Eve questions are already in the bank. To add your own, give each numbered question 2–10 answers with points from 1 to 100, one per line.</p>'+
    '<textarea id="raw" aria-label="Questions and answers" placeholder="1. What do you bring on a picnic?&#10;Blanket (38)&#10;Sandwiches (26)&#10;Basket (16)&#10;&#10;2. What might you see on a hike?&#10;Trees (44)&#10;Birds (23)"></textarea>'+
    '<p class="fine" id="result" role="status">Include the question number and each score in parentheses.</p><div id="sample"></div>'+
    '<div class="row actions"><button id="back" class="action">Go back</button><button class="action gold" disabled id="importNow">Add to bank</button></div>');
  let ready=[];
  $('raw').oninput=()=>{
    const {rounds,skipped,invalid}=parseRounds($('raw').value);
    const seen=new Set(allRounds().map(r=>r.q.toLowerCase()));
    ready=rounds.filter(r=>{
      const q=r.q.toLowerCase();if(seen.has(q))return false;
      seen.add(q);return true;
    });
    $('result').textContent=ready.length+' ready. '+(skipped?skipped+' incomplete or invalid. ':'')+(rounds.length>ready.length?(rounds.length-ready.length)+' duplicates skipped. ':'')+
      (!ready.length?'Check the numbered prompts and scores.':'Review before adding.');
    $('importNow').disabled=!ready.length;
    $('sample').replaceChildren();
    if(invalid.length){
      const errors=el('p');
      errors.append(el('b','','Skipped questions'));
      invalid.forEach(q=>errors.append(el('span','',q),el('br')));
      $('sample').append(errors);
    }
    ready.forEach(r=>{
      let p=el('p');
      p.append(el('b','',r.q),r.a.map(([a,v])=>a+' ('+v+')').join(' · '));
      $('sample').append(p);
    });
  };
  $('back').onclick=questionBank;
  $('importNow').onclick=()=>{
    custom=[...ready.map(r=>({...r,id:'custom-'+crypto.randomUUID()})),...custom];
    game=reconcileDeck(game);save();questionBank();
  };
  $('raw').focus();
}
function hostControls(){
  $('startTimer').onclick=()=>startTimer();
  $('duration').onclick=chooseDuration;
  $('toggleTimer').onclick=toggleTimer;
  $('clearTimer').onclick=clearTimer;
  $('key').onclick=()=>{seeKey=!seeKey;render()};
  $('all').onclick=()=>{
    const hide=game.review||game.earned.length+(game.leftovers?.length||0)===current().a.length;
    commit({review:!hide,leftovers:[]},hide?undefined:{type:'all'});
  };
  $('strike').onclick=strike;$('undo').onclick=undo;
  $('next').onclick=()=>advance();
  $('settings').onclick=()=>settings();
  $('bank').onclick=questionBank;
  $('screen').onclick=openPlayer;
  $('sound').onclick=()=>{
    soundOn=!soundOn;save();render();if(soundOn)playSound('flip');
    notify(soundOn?'Sound on':'Sound off',1050);
  };
  modal.onclick=e=>{
    if(e.target!==modal)return;
    const rect=modal.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)modal.close();
  };
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||modal.open||e.defaultPrevented)return;
    const k=e.key.toLowerCase();
    if(k==='t')toggleTimer();
    else if(/^[0-9]$/.test(k))flip((Number(k)||10)-1);
    else{
      const id={k:'key',r:'all',n:'next',z:'undo',x:'strike'}[k];
      if(id)$(id).click();
    }
  });
}
if(player){
  document.title='Crowd Call! • Players';
  $('prompt').remove();
  $('round').setAttribute('role','heading');
  $('round').setAttribute('aria-level','1');
  $('fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{notify('Use fullscreen in your browser menu.')}
  };
  channel?.postMessage({kind:'request'});
  window.opener?.postMessage({kind:'request'},location.origin);
}else{
  hostControls();
  // Persist the opening round before any clicks, including on first load.
  if(needsSave)save();
}
for(const [i,row] of [...document.querySelectorAll('.lamps div')].entries())row.innerHTML='<i></i>'.repeat(i<2?20:9);
render();
document.fonts.ready.then(fitLabels);
window.addEventListener('resize',fitLabels);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)renderTimer()});
