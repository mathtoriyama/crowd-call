import {createRoot} from 'react-dom/client';

import {useCallback,useEffect,useRef,useState,FormEvent} from 'react';
import {Check,LogOut,Radio,Send,Zap,Smartphone,X,WifiOff,Timer,Pause} from 'lucide-react';
type Player={id:string;name:string;team:number};
type Clock={endsAt:number;remainingMs:number};
type Board={number:number;teams:{name:string;score:number}[];points:number;strikes:number;award:number;champion:number;paused:boolean;timer?:Clock|null;tiles:([string,number,boolean]|null)[]};
type Game={code:string;board:Board;epoch:string;buzz:Player&{guess?:string}|null;me:Player};
type Seat={token:string;code:string};
const session='crowd.call.guest.v1';
const roomEndpoint=window.CROWD_CALL_SERVICE+'/api/room';
let clockOffset=0,bestDelay=Infinity;
const cleanCode=(value:string)=>value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,7);
async function request<T=Game>(action:string,fields:object):Promise<T>{
  const sent=Date.now();
  const response=await fetch(roomEndpoint,{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,...fields}),cache:'no-store',signal:AbortSignal.timeout(9500)});
  const result=await response.json() as T & {error?:string;serverNow?:number;receivedAt?:number};
  if(!response.ok)throw Object.assign(new Error(result.error),{status:response.status});
  // Estimate server time from the quickest round trip, excluding processing time.
  if(result.serverNow && result.receivedAt){
    const received=Date.now();
    const delay=Math.max(0,received-sent-(result.serverNow-result.receivedAt));
    const offset=Math.round((result.receivedAt-sent+result.serverNow-received)/2);
    if(delay<bestDelay || Math.abs(offset-clockOffset)>delay+250){
      clockOffset=offset;bestDelay=delay;
    }
  }
  return result;
}
function Countdown({timer}:{timer:Clock}){
  const [,redraw]=useState(0);
  const paused=!timer.endsAt;
  const left=paused?timer.remainingMs:Math.max(0,timer.endsAt-Date.now()-clockOffset);
  const seconds=Math.ceil(left/1000);
  useEffect(()=>{
    if(!left||paused)return;
    const tick=()=>redraw(n=>n+1);
    const id=setTimeout(tick,(left-1)%1000+1);
    document.addEventListener('visibilitychange',tick);
    return()=>{clearTimeout(id);document.removeEventListener('visibilitychange',tick)};
  },[left,paused]);
  const time=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  return <div className={'clock'+(!paused&&seconds<=5?' urgent':'')}>
    {paused?<Pause aria-hidden size={18} fill="currentColor"/>:<Timer size={22} aria-hidden/>}
    <strong role="timer" aria-label="Time remaining">{seconds?time:'Time’s up!'}</strong>
    {paused&&<span>Paused</span>}
    <span className="announcement" role="status">{paused?'Timer paused':seconds?'Timer running':'Time’s up!'}</span>
  </div>;
}
function Logo(){return <div className="logo" aria-label="Crowd Call!"><img src="./mic.svg" width="53" height="53" alt=""/>Crowd <span>Call!</span></div>}
function Mascot({team}:{team:number}){return <div className={'mascot m'+team} aria-hidden/>}
const defaultNames=['Red Foxes','Blue Sharks'];
export default function Play(){
  const [names,setNames]=useState(defaultNames),[code,setCode]=useState(''),[name,setName]=useState(''),[team,setTeam]=useState(-1);
  const [game,setGame]=useState<Game|null>(null),[notice,setNotice]=useState(''),[guess,setGuess]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[offline,setOffline]=useState(false),[confirmLeave,setConfirmLeave]=useState(false);
  const infoId=useRef(0), active=useRef<Seat|null>(null),generation=useRef(0),waiting=useRef(false),sending=useRef(false),lastEpoch=useRef('');
  const abandon=useCallback((message:string)=>{
    generation.current++;active.current=null;lastEpoch.current='';
    try{sessionStorage.removeItem(session)}catch{}
    setNotice(message);setGame(null);setGuess('');setOffline(false);setConfirmLeave(false);setReady(true);
  },[]);
  const update=useCallback((incoming:Game)=>{
    if(lastEpoch.current!==incoming.epoch){setGuess('');setNotice('');lastEpoch.current=incoming.epoch}
    setReady(true);setGame(incoming);setOffline(false);
  },[]);
  const poll=useCallback(async()=>{
    if(!active.current||waiting.current||sending.current||document.hidden)return;
    const version=generation.current;
    waiting.current=true;
    try{
      const result=await request('poll',active.current);
      if(version===generation.current)update(result);
    }catch(e){
      if(version!==generation.current)return;
      const err=e as Error&{status?:number};
      if(err.status===410||err.status===401)abandon(err.message);
      else {setOffline(true);setReady(true)}
    }finally{waiting.current=false}
  },[update,abandon]);
  useEffect(()=>{
    function loadLink(){
      const linkCode=cleanCode(location.hash.slice(1));
      let seat:Seat|null=null;
      try{seat=JSON.parse(sessionStorage.getItem(session)||'null')}catch{}
      if(linkCode)setCode(linkCode);
      if(seat?.token&&(!linkCode||linkCode===seat.code)){
        active.current=seat;setCode(seat.code);poll();
      }else{abandon('');setReady(true)}
    }
    loadLink();
    const timer=setInterval(poll,1450);
    document.addEventListener('visibilitychange',poll);window.addEventListener('online',poll);
    window.addEventListener('hashchange',loadLink);
    return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',poll);window.removeEventListener('online',poll);window.removeEventListener('hashchange',loadLink)};
  },[poll,abandon]);
  useEffect(()=>{
    const id=++infoId.current;
    if(game||code.length!==7){if(code.length!==7)setNames(defaultNames);return}
    const timer=setTimeout(()=>request<{teams:string[]}>('info',{code}).then(data=>{if(infoId.current===id)setNames(data.teams)}).catch(()=>{if(infoId.current===id)setNames(defaultNames)}),240);
    return()=>clearTimeout(timer);
  },[code,!!game]);
  async function act(action:'join'|'buzz'|'guess'|'leave',e?:FormEvent){
    e?.preventDefault();if(sending.current)return;
    if(action==='join'&&(team===-1||!name.trim()||code.length!==7)){setNotice('Enter the seven-character code, a nickname and a team.');return}
    const seat=action==='join'?{code,token:crypto.randomUUID()}:active.current;
    if(!seat)return;
    sending.current=true;setBusy(true);setNotice('');
    const version=++generation.current;
    try{
      const result=await request(action,{...seat,...(action==='join'?{name,team}:{epoch:game?.epoch}),...(action==='guess'?{text:guess}:{})});
      if(version!==generation.current)return;
      if(action==='leave'){abandon('You left the room.');return}
      if(action==='join'){
        active.current=seat;
        try{sessionStorage.setItem(session,JSON.stringify(seat));window.history.replaceState(null,'','#'+code)}catch{}
      }
      update(result);
    }catch(e){
      const err=e as Error&{status?:number};
      if(action==='leave')abandon('You left the room.');
      else if(err.status===410||err.status===401)abandon(err.message);
      else setNotice(err.status?err.message:'Couldn’t connect. Check your internet and try again.');
    }finally{sending.current=false;setBusy(false)}
  }
  if(!ready)return <main className="join"><Logo/><p role="status">Connecting…</p></main>;
  if(!game)return <main className="join">
    <Logo/>
    <form className="entry" onSubmit={e=>act('join',e)}>
      <div className="topline"><Smartphone size={19}/> Player lobby</div>
      <h1>Join a game</h1>
      <label htmlFor="code">Room code</label>
      <input id="code" autoComplete="off" spellCheck={false} autoCapitalize="characters" maxLength={10} placeholder="7 characters" value={code} onChange={e=>{setCode(cleanCode(e.target.value));setNotice('')}} required/>
      <label htmlFor="name">Nickname</label>
      <input id="name" value={name} placeholder="Your game name" autoComplete="off" maxLength={18} onChange={e=>{setName(e.target.value);setNotice('')}} required/>
      <fieldset><legend>Choose a team</legend><div className="picks">
        {names.map((n,i)=><button type="button" className={'pick c'+i} aria-pressed={team===i} onClick={()=>{setTeam(i);setNotice('')}} key={i}>
          <Mascot team={i}/><strong>{n}</strong>{team===i&&<Check className="check" size={23} strokeWidth={3}/>}
        </button>)}
      </div></fieldset>
      {notice&&<p className="notice" role="status">{notice}</p>}
      {offline&&<p className="notice" role="status">Reconnecting to your game…</p>}
      <button className="gold" disabled={busy} type="submit"><Zap size={21} fill="currentColor"/>{busy?'Joining…':'Join game'}</button>
    </form>
    <p className="hint">Get the code or QR link from your host.</p>
    {!code&&<a className="hostLink" href="./host.html">Host a game</a>}
  </main>;
  const {board:b,me,buzz}=game;
  const mine=buzz?.id===me.id, done=b.award!==-1||!b.tiles.includes(null);
  return <main className="play">
    <header><Logo/><button className="leave" onClick={()=>setConfirmLeave(true)}><LogOut size={17}/>Leave</button></header>
    {confirmLeave&&<div className="exit" role="dialog" aria-label="Leave game"><p>Leave this game?</p><button onClick={()=>setConfirmLeave(false)}>Stay</button><button onClick={()=>act('leave')} disabled={busy}>Leave room</button></div>}
    <section className="scores">{b.teams.map((t,i)=><div className={'team c'+i+(i===me.team?' mine':'')} key={i}>
      <Mascot team={i}/><div><strong>{t.name}</strong>{me.team===i&&<small>Your team</small>}</div><b>{t.score}</b></div>)}</section>
    <div className="roundLine"><h1 className="round">Round {String(b.number).padStart(2,'0')}</h1>
      {b.timer&&<Countdown timer={b.timer}/>}
    </div>
    <section className="board" aria-label="Live board">{b.tiles.map((t,i)=><div key={i} className={t?(t[2]?'found':'missed'):'hidden'}>
      {t?<><span>{t[0]}</span><b>{t[1]}</b></>:i+1}
    </div>)}</section>
    <section className="stats"><span>Round points <b>{b.points}</b></span><span>{b.strikes===3&&!done?'Steal!':'Strikes'}<span aria-label={b.strikes+' strikes'}>{[0,1,2].map(i=><X key={i} className={i<b.strikes?'hit':''} strokeWidth={4.8} size={23}/>)}</span></span></section>
    <section className="console" aria-live="polite">
      {offline?<p><WifiOff size={22}/> Reconnecting…</p>:done?<p>{b.award>=0?b.teams[b.award].name+(b.champion===b.award?' win the game!':' take the round!'):'All answers revealed.'}</p>
      :b.paused?<p>The host paused the buzzer.</p>
      :mine?<><p className="turn"><Zap size={20} fill="currentColor"/> You’re up!</p>
        {buzz?.guess?<p className="sent">Sent to host · {buzz.guess}</p>:<form className="guess" onSubmit={e=>act('guess',e)}>
          <label htmlFor="guess">Answer aloud or send a guess</label>
          <div><input id="guess" value={guess} onChange={e=>setGuess(e.target.value)} placeholder="Your answer" maxLength={80} autoComplete="off" required/><button type="submit" className="gold" disabled={busy||!guess.trim()} aria-label="Send guess"><Send size={20}/>Send</button></div></form>}</>
      :buzz?<><p className="turn">{buzz.name} buzzed in!</p><p className="sub">Wait for the host to clear the buzzer.</p></>
      :<button type="button" className="gold buzz" onClick={()=>act('buzz')} disabled={busy}><Zap fill="currentColor" strokeWidth={2.5} size={30}/>{busy?'Buzzing…':'Buzz in!'}</button>}
      {notice&&<p className="notice">{notice}</p>}
    </section>
    <footer><Radio size={16}/><span>{me.name}</span><i/>Room {game.code}</footer>
  </main>;
}

createRoot(document.getElementById('root')!).render(<Play/>);
