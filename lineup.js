'use strict';
// Team numbers are stable. Only connected players take turns. Each team wraps
// independently so unequal team sizes never strand a round.
const Lineup=(()=>{
  const teamList=(roster,team)=>roster.filter(p=>p.team===team).sort((a,b)=>a.seat-b.seat);
  const atOrAfter=(list,seat)=>list.find(p=>p.seat>=seat)||list[0]||null;
  const after=(list,p)=>p?atOrAfter(list,p.seat+1):null;
  // Rotate over signup numbers, including gaps. The host remembers the highest
  // number it has seen even if the last player is temporarily offline.
  function scheduled(list,round,team,spans){
    const size=Math.max(spans?.[team]||0,list.at(-1)?.seat||0);
    return size?1+(round-1)%size:round;
  }
  function turn(roster,round,state,spans,pair=[]){
    if(!state){
      const players=[0,1].map(team=>{
        const members=teamList(roster,team);
        const called=pair.find(p=>p.team===team);
        return atOrAfter(members,called?.seat??scheduled(members,round,team,spans));
      }).filter(Boolean);
      return {phase:'faceoff',players,next:null};
    }
    const members=teamList(roster,state.team);
    const active=atOrAfter(members,state.seat);
    return {phase:state.phase,players:active?[active]:[],next:state.phase==='board'&&members.length>1?after(members,active):null};
  }
  function play(roster,round,team,spans,called){
    const members=teamList(roster,team);
    const opener=called??atOrAfter(members,scheduled(members,round,team,spans));
    return {phase:'board',team,seat:after(members,opener)?.seat||1};
  }
  function stealTurn(roster,round,team,spans){
    const members=teamList(roster,team);
    const seat=scheduled(members,round,team,spans);
    return {phase:'steal',team,seat:atOrAfter(members,seat)?.seat??seat};
  }
  function advance(roster,round,state,steal=false,spans){
    if(!state)return null;
    if(steal)return {...state,...stealTurn(roster,round,1-state.team,spans)};
    const members=teamList(roster,state.team);
    const next=after(members,atOrAfter(members,state.seat));
    return {...state,seat:next?.seat??state.seat};
  }
  return {turn,play,advance,stealTurn};
})();
