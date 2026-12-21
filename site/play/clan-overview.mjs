const rankNumber=rank=>Number.isSafeInteger(rank)&&rank>=1;
export const rankedClanStyle=rank=>rankNumber(rank)&&rank<=10?"S":null;

export function renderClanOverview(view,result){
 const clan=result&&typeof result.name==="string"&&/^[A-Za-z0-9]{1,24}$/.test(result.name)&&
   Number.isSafeInteger(result.level)&&result.level>=1?result:null;
 view.summary.hidden=!clan;
 view.join.hidden=!!clan;
 view.name.textContent=clan?.name??"";
 view.level.textContent=clan?"Lv "+clan.level:"";
 if(clan?.activeBuilding==="barracks"&&Number.isSafeInteger(clan.barracksLevel)&&clan.barracksLevel>=0&&
   Number.isSafeInteger(clan.memberCapacity)&&clan.memberCapacity>0){
  view.level.textContent+=" · Barracks Lv "+clan.barracksLevel+" · "+clan.memberCapacity+" member slots";
 }
 const rank=rankNumber(clan?.rank)?clan.rank:null;
 view.rank.hidden=rank===null;
 view.rank.textContent=rank===null?"":"Clan Wars #"+rank;
 if(view.xp){
  const xp=clan?.worldBossXP,valid=Number.isSafeInteger(xp)&&xp>=0;
  view.xp.hidden=!valid;
  view.xp.textContent=valid?"World Boss XP: "+xp:"";
 }
 const grade=rankedClanStyle(rank);
 if(grade)view.name.dataset.gearGrade=grade;
 else delete view.name.dataset.gearGrade;
}

if(typeof window!=="undefined"&&window.parent!==window&&location.pathname==="/lab-game/index.html"&&
   new URLSearchParams(location.search).get("mode")!=="guest"){
 const el=id=>document.getElementById(id);
 const panel=el("alphaClanPanel"),view={summary:el("clanOverview"),name:el("clanOverviewName"),
   level:el("clanOverviewLevel"),rank:el("clanOverviewRank"),xp:el("clanOverviewWorldBossXP"),join:el("clanJoinIntro")};
 if(panel&&Object.values(view).every(Boolean)){
  let pending=false;
  async function refresh(){
   if(!panel.open||pending)return;
   pending=true;
   try{
    const reply=await fetch("/clans/mine/",{credentials:"same-origin",cache:"no-store",redirect:"error"});
    if(!reply.ok)throw Error("Clan summary unavailable");
    const {clan}=await reply.json();
    renderClanOverview(view,clan);
   }catch{renderClanOverview(view,null);}
   finally{pending=false;}
  }
  panel.addEventListener("toggle",refresh);
  void refresh();
 }
}
