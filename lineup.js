'use strict';
// Team numbers are stable. Only connected players take turns. Each team wraps
// independently so unequal team sizes never strand a round.
const Lineup=(()=>{
  const teamList=(roster,team)=>roster.filter(p=>p.team===team).sort((a,b)=>a.seat-b.seat);
  const opener=(list,round)=>list.length?list[(round-1)%list.length]:null;
  const atOrAfter=(list,seat)=>list.find(p=>p.seat>=seat)||list[0]||null;
  const after=(list,p)=>p?atOrAfter(list,p.seat+1):null;
  function turn(roster,round,state){
    if(!state)return {phase:'faceoff',players:[0,1].map(t=>opener(teamList(roster,t),round)).filter(Boolean),next:null};
    const members=teamList(roster,state.team);
    const active=atOrAfter(members,state.seat);
    return {phase:state.phase,players:active?[active]:[],next:state.phase==='board'&&members.length>1?after(members,active):null};
  }
  function play(roster,round,team){
    const members=teamList(roster,team);
    return {phase:'board',team,seat:after(members,opener(members,round))?.seat||1};
  }
  function advance(roster,round,state,steal=false){
    if(!state)return null;
    const team=steal?1-state.team:state.team;
    const members=teamList(roster,team);
    const next=steal?opener(members,round):after(members,atOrAfter(members,state.seat));
    return {...state,team,phase:steal?'steal':state.phase,seat:next?.seat||1};
  }
  return {turn,play,advance};
})();
