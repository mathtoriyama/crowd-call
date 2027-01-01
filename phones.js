'use strict';
(()=>{
  const lobby=new URL('./',location.href).href;
  const phoneKey='crowd.call.phone.v1', displayKey='crowd.call.invite.v1';
  const qrIcon='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="6" height="6" rx=".7"/><rect x="15" y="3" width="6" height="6" rx=".7"/><rect x="3" y="15" width="6" height="6" rx=".7"/><path d="M13 13h3v3m5-3v3m-8 3v2h3m3-2h2v2M3 12h2m7-9v3m0 3v1"/></svg>';
  const link=code=>lobby+'#'+code;
  const codeBlock=code=>'<div class="qrbox">'+roomQR(link(code))+'</div><div class="joinCode">'+escapeText(code)+'</div>';
  const lobbyName=escapeText(lobby.replace(/^https?:\/\//,''));
  let room=null,roster=[],buzz=null,offline=false,sending=false,dirty=false,lastBoard='',timer,lastSent='',casting=false;
  let lastClock='',lastTurn='',clockOffset=0,bestDelay=Infinity;
  const label=p=>(p.seat?'#'+p.seat+' ':'')+p.name;
  function statusText(info){
    if(info.offline)return 'Reconnecting…';
    if(info.waiting)return 'Round complete';
    if(info.paused)return 'Play paused';
    const {turn,buzz}=info;
    if(buzz&&info.guess&&!player)return label(buzz)+' · “'+info.guess+'”';
    if(!turn)return 'Waiting for lineup…';
    if(turn.phase==='faceoff'){
      if(buzz)return label(buzz)+' buzzed in!';
      if(turn.players.length<2)return 'Waiting for a player on each team';
      return 'Face-off · '+turn.players.map(label).join(' vs ');
    }
    const active=turn.players[0];
    if(info.chooseSteal)return 'Choose the team that will steal';
    if(!active)return 'Waiting for a teammate';
    const lead=turn.phase==='steal'?'Steal':'Up now';
    return lead+' · '+label(active)+(turn.next?'   /   Next · '+label(turn.next):'');
  }
  function display(info){
    document.documentElement.classList.toggle('connected',!!info);
    $('phoneStatus').hidden=!info;
    if(player)$('tvcode').hidden=!info;
    else{
      $('phones').innerHTML=qrIcon+'<span>'+(info?info.count+' player'+(info.count===1?'':'s'):'Invite players')+'</span>';
      $('phones').title=info?'Manage phone players':'Invite players';
      $('phones').setAttribute('aria-label',$('phones').title);
    }
    if(!info){if(modal.open&&modal.classList.contains('tvqr'))modal.close();return}
    const {code,paused,waiting}=info;
    const hit=info.buzz;
    const text=statusText(info);
    if($('buzzText').textContent!==text)$('buzzText').textContent=text;
    $('phoneStatus').classList.toggle('buzzed',!!hit);
    if(player){
      $('tvcode').innerHTML=qrIcon+' Join · '+escapeText(code);
      $('tvcode').onclick=()=>showTV(code);
      if(info.casting&&(!modal.open||modal.dataset.code!==code))showTV(code);
      if(!info.casting&&modal.open&&modal.dataset.cast==='yes')modal.close();
    }else{
      $('showInvite').innerHTML=qrIcon+' '+escapeText(code);
      const choosing=info.turn?.phase==='faceoff'||info.chooseSteal;
      const available=!offline&&!waiting&&!paused;
      for(const [i,id] of ['giveRed','giveBlue'].entries()){
        const button=$(id);
        button.hidden=!choosing||waiting||!roster.length;
        button.disabled=!available||!roster.some(p=>p.team===i);
        button.textContent=(info.chooseSteal?'Steal · ':'Play · ')+game.teams[i].name;
      }
      $('skipTurn').hidden=choosing||waiting;
      $('skipTurn').disabled=!available||!info.turn.players.length;
      $('turnOptions').hidden=choosing||waiting;
      $('turnOptions').disabled=!available;
      $('buzzControl').textContent=hit?(choosing?'Clear buzzer':'Clear guess'):paused?'Resume':'Pause';
      $('buzzControl').disabled=waiting||offline;
      if(modal.open&&modal.classList.contains('invites'))drawRoster();
    }
  }
  function showTV(code){
    dialog('Scan to join',codeBlock(code)+'<p>Or enter the code at</p><strong>'+lobbyName+'</strong>','tvqr');
    modal.dataset.code=code;
    modal.dataset.cast=casting?'yes':'no';
  }
  if(player){
    const read=data=>{casting=!!data?.casting;display(data)};
    window.addEventListener('storage',e=>{if(e.key===displayKey)read(JSON.parse(e.newValue||'null'))});
    channel?.addEventListener('message',e=>{if(e.data?.kind==='room')read(e.data.info)});
    try{const data=JSON.parse(localStorage.getItem(displayKey));if(data&&Date.now()-data.time<180000)read(data)}catch{}
    return;
  }
  const state=()=>room&&game.lineup?.code===room.code?game.lineup:null;
  const chooseSteal=()=>game.strikes===3&&!state();
  const faceKey=()=>JSON.stringify([game.id,game.number]);
  function turn(){
    // A manual game may already have three strikes when a room opens.
    // Neither team can buzz until the host chooses the stealing side.
    if(chooseSteal())return {phase:'steal',players:[],next:null};
    const pair=room?.face?.key===faceKey()?room.face.players:[];
    // The service requires two names to accept a face-off guess. Keep the
    // original matchup while the connected winner answers, even if the
    // other player drops. Clearing the buzzer releases that matchup.
    if(!state()&&buzz&&pair.some(p=>p.id===buzz.id)&&roster.some(p=>p.id===buzz.id))
      return {phase:'faceoff',players:pair,next:null};
    return Lineup.turn(roster,game.number,state(),room?.spans,pair);
  }
  function rememberPair(){
    const current=turn();
    // Keep this round's pair through Play so Undo restores the same matchup.
    if(room.face?.key!==faceKey())room.face=null;
    if(current.phase==='faceoff'&&current.players.length===2)
      room.face={key:faceKey(),players:current.players};
  }
  // Save an actual replacement seat without adding an extra Undo step.
  // Undo can itself restore a seat that has since gone offline.
  window.alignPhoneSeat=()=>{
    const active=state();
    if(!active)return false;
    const replacement=turn().players[0];
    if(!replacement||replacement.seat===active.seat)return false;
    game={...game,lineup:{...active,seat:replacement.seat}};
    return true;
  };
  function recordSeats(){
    room.spans=[0,1].map(team=>Math.max(room.spans?.[team]||0,
      ...roster.filter(p=>p.team===team).map(p=>p.seat)));
  }
  function updateRoster(members){
    roster=members;
    recordSeats();
    if(buzz&&!roster.some(p=>p.id===buzz.id))buzz=null;
    remember();
    if(window.alignPhoneSeat())save();
    else window.syncPhoneBoard();
  }
  const order=(next)=>next?{...next,code:room.code,step:(state()?.step||0)+1}:null;
  // Commit the next seat together with the score. Undo restores them together.
  window.nextInLine=steal=>{
    const active=state();
    if(!active||active.phase==='steal')return {};
    return {lineup:order(Lineup.advance(roster,game.number,active,steal,room.spans))};
  };
  function playTeam(team){
    if(!room||state()||roundComplete()||!roster.some(p=>p.team===team))return;
    const called=turn().players.find(p=>p.team===team);
    const next=chooseSteal()?Lineup.stealTurn(roster,game.number,team,room.spans)
      :Lineup.play(roster,game.number,team,room.spans,called);
    commit({lineup:order(next)});
  }
  function changeTurn(){
    if(!room||!state()||roundComplete())return;
    const active=state();
    commit({lineup:order(Lineup.advance(roster,game.number,active))});
  }
  function options(){
    if(!room||!state())return;
    dialog('Lineup','<p>Choose who answers now. Scores and strikes stay the same.</p><div id="turnList"></div>'+
      '<div class="row actions"><button class="action" id="faceAgain">Return to face-off</button></div>','lineupOptions');
    const current=turn().players[0];
    roster.forEach(person=>{
      const row=el('button','person');
      row.append(el('span','badge team'+person.team,game.teams[person.team].name),el('span','',label(person)));
      if(person.id===current?.id)row.append(el('b','','Now'));
      row.onclick=()=>{
        modal.close();
        if(!room||!state()||!roster.some(p=>p.id===person.id))return;
        commit({lineup:order({...state(),team:person.team,seat:person.seat})});
      };
      $('turnList').append(row);
    });
    $('faceAgain').hidden=state().phase==='steal';
    $('faceAgain').onclick=()=>{modal.close();commit({lineup:null})};
  }
  // Only the display state crosses to the public service. No answer key,
  // history, future questions, or imported decks are included.
  function board(){
    const r=current();
    return {number:game.number,turn:turn(),teams:game.teams.map(t=>({name:t.name,score:t.score})),points:points(),
      tiles:r.a.map(([label,value],i)=>{
        const earned=game.earned.includes(i);
        return earned||game.review||game.leftovers?.includes(i)?[label,value,earned]:null;
      }),
      strikes:game.strikes,award:game.award,champion:game.champion,paused:!!room?.paused};
  }
  // Detect a new question even when its blank tile count matches the old one.
  // Only the host compares the question ID. It never goes into the public board.
  const localBoardKey=(state=board())=>JSON.stringify([game.id,state]);
  // Updating the on-deck player, team name, timer or face-off points must
  // not erase a pending answer. Only a new turn releases the previous one.
  const turnKey=()=>JSON.stringify([game.id,game.number,game.lineup,chooseSteal(),turn().players.map(p=>p.id),roundComplete(),!!room?.paused]);
  // Timer changes reuse the current turn, preserving the winner and any typed guess.
  const clockKey=()=>JSON.stringify(roundTimer);
  function publicBoard(state=board()){
    const timer=roundTimer?.endsAt?{endsAt:roundTimer.endsAt+clockOffset,remainingMs:0}:roundTimer;
    return {...state,timer};
  }
  function remember(){
    try{
      if(room)sessionStorage.setItem(phoneKey,JSON.stringify({...room,seats:roster,heldId:buzz?.id}));else sessionStorage.removeItem(phoneKey);
    }catch{}
  }
  let lastRefresh=0;
  function refresh(){
    const info=room?{code:room.code,count:roster.length,offline,paused:room.paused,casting,turn:turn(),chooseSteal:chooseSteal(),
      waiting:game.award!==-1||game.review||game.earned.length===current().a.length,
      buzz:buzz?{name:buzz.name,team:buzz.team,seat:buzz.seat}:null}:null;
    display(info?{...info,guess:buzz?.guess}:null);
    const serialized=JSON.stringify(info);
    if(serialized!==lastSent||Date.now()-lastRefresh>30000){
      lastSent=serialized;lastRefresh=Date.now();
      try{localStorage.setItem(displayKey,JSON.stringify(info?{...info,time:Date.now()}:null))}catch{}
      channel?.postMessage({kind:'room',info});
    }
  }
  async function api(action,fields={}){
    // Plain-text JSON lets the private host call the separate player site
    // without transmitting its own sign-in cookies or credentials.
    const sent=Date.now();
    const response=await fetch(window.CROWD_CALL_SERVICE+'/api/room',{method:'POST',credentials:'omit',referrerPolicy:'origin',
      headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,code:room?.code,token:room?.token,...fields}),
      signal:AbortSignal.timeout(9000)});
    const result=await response.json();
    if(!response.ok)throw Object.assign(new Error(result.error),{status:response.status});
    if(result.serverNow && result.receivedAt){
      const received=Date.now();
      const delay=Math.max(0,received-sent-(result.serverNow-result.receivedAt));
      const offset=Math.round((result.receivedAt-sent+result.serverNow-received)/2);
      if(delay<bestDelay || Math.abs(offset-clockOffset)>delay+250){
        if(roundTimer?.endsAt&&Math.abs(offset-clockOffset)>100)dirty=true;
        clockOffset=offset;bestDelay=delay;
      }
    }
    return result;
  }
  function disconnect(message){
    clearTimeout(timer);room=null;roster=[];buzz=null;offline=false;dirty=false;casting=false;
    if(modal.open&&(modal.classList.contains('invites')||modal.classList.contains('lineupOptions')))modal.close();
    remember();refresh();notify(message,4000);
  }
  function release(toggle=false){
    if(!room)return;
    if(toggle)room.paused=!room.paused;
    room.epoch=crypto.randomUUID();buzz=null;rememberPair();
    lastBoard=localBoardKey();lastTurn=turnKey();lastClock=clockKey();
    dirty=true;remember();refresh();sync();
  }
  window.syncPhoneBoard=()=>{
    if(!room)return;
    if(turnKey()!==lastTurn){release();return}
    if(clockKey()!==lastClock||localBoardKey()!==lastBoard){
      lastClock=clockKey();lastBoard=localBoardKey();dirty=true;refresh();sync();
    }
  };
  async function sync(){
    if(!room||sending)return;
    clearTimeout(timer);sending=true;
    const session=room, epoch=room.epoch,push=dirty;
    dirty=false;
    try{
      const res=await api('sync',push?{epoch,board:publicBoard()}:{});
      if(!room||room!==session)return;
      offline=false;
      if(epoch===room.epoch&&res.epoch===epoch){
        if(res.buzz&&!buzz)playSound('new');
        buzz=res.buzz;
        if(JSON.stringify(roster)!==JSON.stringify(res.roster))updateRoster(res.roster);
      }else dirty=true;
      refresh();
    }catch(err){
      if(!room||room!==session)return;
      if([403,410].includes(err.status)){disconnect('Room closed. Open a new room to play again.');return}
      offline=true;dirty=true;refresh();
    }finally{
      sending=false;
      if(room)timer=setTimeout(sync,offline?2900:dirty?0:1050);
    }
  }
  async function start(){
    if(room){invite();return}
    $('phones').disabled=true;
    const token=crypto.randomUUID(),epoch=crypto.randomUUID(),snapshot=board(),key=localBoardKey(snapshot),clock=clockKey();
    $('phones').innerHTML=qrIcon+'<span>Opening…</span>';
    try{
      const data=await api('start',{token,epoch,board:publicBoard(snapshot)});
      room={token,epoch,code:data.code,paused:false};
      lastBoard=key;lastClock=clock;lastTurn=turnKey();
      remember();invite();refresh();window.syncPhoneBoard();sync();
    }catch(err){
      refresh();notify(err.status?err.message:'Couldn’t open a phone room. Check your connection and try again.',4500);
    }finally{$('phones').disabled=false}
  }
  async function copyInvite(){
    const url=link(room.code);
    try{
      await navigator.clipboard.writeText(url);
      if($('copyInvite'))$('copyInvite').innerHTML=icon('check')+'Link copied';
    }catch{
      if(!$('manualLink'))return;
      $('manualLink').hidden=false;$('manualLink').value=url;$('manualLink').select();
    }
  }
  function invite(){
    if(!room)return;
    dialog('Invite players',
      '<div class="invitation"><div>'+codeBlock(room.code)+'</div><div class="inviteText"><strong>Scan with a phone</strong><p>Or enter the room code at <a target="_blank" rel="noopener" href="'+link(room.code)+'">'+lobbyName+'</a></p><button id="copyInvite" class="gold action">Copy invite link</button><input readonly id="manualLink" aria-label="Invite link" hidden><button class="textbutton" id="castQR">'+icon('monitor')+'Show QR on TV</button></div></div>'+
      '<hr><div class="between rosterTitle"><b id="joined"></b><button class="textbutton" id="endRoom">Close room</button></div><div id="roster"></div>'+
      '<p class="fine">Each team gets numbers in join order. Only the face-off pair can buzz. Select the team that will play, then reveal a correct answer or give a strike to call the next teammate. Players can answer aloud or send you a guess.</p>'+
      '<div class="row actions"><button class="action gold" id="playNow">Back to board</button></div>','invites');
    $('copyInvite').onclick=copyInvite;
    $('castQR').onclick=()=>{
      if(!casting&&(!screenWindow||screenWindow.closed)){
        openPlayer();if(!screenWindow||screenWindow.closed)return;
      }
      casting=!casting;
      $('castQR').innerHTML=icon('monitor')+(casting?'Hide TV code':'Show QR on TV');refresh();
    };
    $('playNow').onclick=()=>modal.close();
    $('endRoom').onclick=()=>{
      casting=false;refresh();
      confirmAction('Close the phone room?','This disconnects all phones and removes the room. Your game and scores will stay on this board.','Close room',async()=>{
        const old=room;
        try{await api('end');if(room===old)disconnect('Phone room closed.')}
        catch(e){if(e.status===410)disconnect('Phone room closed.');else notify('Couldn’t close the room. Please try again.')}
      },invite);
    };
    drawRoster();
  }
  function drawRoster(){
    if(!$('roster'))return;
    $('joined').textContent=offline?'Reconnecting…':roster.length+' of 40 players';
    const active=turn().players.map(p=>p.id);
    const id=JSON.stringify([roster,active,game.teams,roundComplete()]);
    if($('roster').dataset.state===id)return;
    $('roster').dataset.state=id;
    $('roster').replaceChildren();
    if(!roster.length)$('roster').append(el('p','fine','Waiting for players to join…'));
    roster.forEach(person=>{
      const row=el('div','person');
      row.append(el('span','badge team'+person.team,game.teams[person.team].name),el('span','',label(person)));
      if(!roundComplete()&&active.includes(person.id))row.append(el('b','now',state()?'Up now':'Face-off'));
      const btn=el('button','iconbutton');
      btn.title='Remove '+person.name;
      btn.setAttribute('aria-label',btn.title);
      btn.innerHTML=icon('x');
      btn.onclick=async()=>{
        const session=room;
        btn.disabled=true;
        try{
          await api('kick',{pick:person.id});
          if(!room||room!==session)return;
          updateRoster(roster.filter(p=>p.id!==person.id));
          refresh();
        }catch{btn.disabled=false;btn.textContent='Retry'}
      };
      row.append(btn);$('roster').append(row);
    });
  }
  modal.addEventListener('close',()=>{if(casting){casting=false;refresh()}});
  $('phones').onclick=start;
  $('showInvite').onclick=invite;
  $('giveRed').onclick=()=>playTeam(0);
  $('giveBlue').onclick=()=>playTeam(1);
  $('skipTurn').onclick=changeTurn;
  $('turnOptions').onclick=options;
  $('buzzControl').onclick=()=>release(!buzz);
  window.addEventListener('online',sync);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
  try{room=JSON.parse(sessionStorage.getItem(phoneKey))}catch{}
  if(room){
    roster=Array.isArray(room.seats)?room.seats:[];
    // Preserve a pending face-off during the first sync after a host reload.
    // Only the winner's ID is cached. The service supplies any private guess.
    buzz=roster.find(p=>p.id===room.heldId)||null;
    delete room.heldId;
    recordSeats();
    dirty=true;lastBoard=localBoardKey();lastTurn=turnKey();lastClock=clockKey();
    rememberPair();
    if(window.alignPhoneSeat())save();
    sync();
  }
  refresh();
})();
