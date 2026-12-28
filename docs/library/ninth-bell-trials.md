# The Ninth Bell • Reproducible party trials

29 December 2026 · cw · Companion to [the design study](ninth-bell.md)

These are intentionally small independent models. Run the two JavaScript blocks separately with Node 22 or later. No dependencies, network, player data or assets. All rates are proposed numbers. None of the outputs establishes production balance.

## Study A. Is an extra attacker always better?

Six other seats are fixed. Every caster starts full. No random outcomes. Compare the number of completed spells in a 30-second burst with an hour of continuous engagement. Then vary rest and regeneration. The same file measures expected physical damage and checks how many direct heals a close-hit drain can replace.

- Two casters with one recharger go from 15 casts behind at 30 seconds to 3 ahead at 120 seconds. At 3 MP/s regeneration and no rest the gain after an hour is 873 casts, about 32%. Raising passive regeneration by just one point reverses the order. The extra caster wins by 27. Make the MP arithmetic visible.
- For a 20% chance to deal 1.75 times damage, the expected multiplier is 1.15. Frequency or payoff alone yields 1.30. Together they reach 1.60. With both performers in reach, at 100% effect uptime, five bows and the two performers total 8.96 base attacks against 8.855 from seven bows with 10% more attack. At 80% joint uptime the same party falls to 8.456. This tiny margin is a useful stress test.
- At 45 incoming damage every two seconds for ten minutes, basic melee recovery cuts healer casts from 44 to 19. At 120 damage, 119 falls to 94. Relative value changes even though the same 25 casts are saved. The ranged control saves zero. Actual encounter testing also needs heal timing, incoming bursts, a healer MP budget and a ninth-slot cost for the chanter.

### Measured output

```text
Seconds | rest | regen | 3 casters | 2 + support | transfers
30 | 0 | 3 | 45 | 30 | 6
120 | 0 | 3 | 117 | 120 | 28
3600 | 0 | 3 | 2727 | 3600 | 898
3600 | 10 | 3 | 2721 | 2700 | 540
3600 | 30 | 3 | 2700 | 1800 | 360
3600 | 0 | 4 | 3627 | 3600 | 598
3600 | 0 | 5 | 4527 | 3600 | 298
28800 | 0 | 3 | 21627 | 28800 | 7198
Melee contact | joint uptime | seven bows | seven bows +10% | five + song + dance
0.000 | 0.600 | 8.050 | 8.855 | 7.100
0.000 | 0.800 | 8.050 | 8.855 | 7.550
0.000 | 1.000 | 8.050 | 8.855 | 8.000
0.500 | 0.600 | 8.050 | 8.855 | 7.526
0.500 | 0.800 | 8.050 | 8.855 | 8.003
0.500 | 1.000 | 8.050 | 8.855 | 8.480
1.000 | 0.600 | 8.050 | 8.855 | 7.952
1.000 | 0.800 | 8.050 | 8.855 | 8.456
1.000 | 1.000 | 8.050 | 8.855 | 8.960
PASS: identical 8h and 480 x 1min states for the two mana scenarios.
Damage per pulse | no chant | melee chant | ranged chant | drain wasted
15 | 14 | 0 | 14 | 3000
45 | 44 | 19 | 44 | 0
120 | 119 | 94 | 119 | 0
```

### Study A source

```js
// Pure balance experiment. No accounts, time sources, random numbers or live game imports.
// Six other slots are held equal and omitted from the mana comparison.
import assert from 'node:assert/strict';

function party(count) {
  return {second:0, mp:Array(count).fill(120), donor:120, hits:0, missed:0, transfers:0, spent:0};
}
function advance(p, seconds, {recharge=false,rest=0,regen=3}={}) {
  const end=p.second+seconds;
  while(p.second<end) {
    const t=p.second++;
    if(t) {
      p.mp=p.mp.map(m=>Math.min(120,m+regen));
      p.donor=Math.min(120,p.donor+7);
    }
    // A fighting window lasts 30 seconds. Between packs MP continues regenerating.
    if(t%(30+rest)>=30) continue;
    if(recharge && t%4===0 && p.donor>=28) {
      const i=p.mp.indexOf(Math.min(...p.mp));
      if(p.mp[i]<=96) {
        p.mp[i]+=24;
        p.donor-=28;
        p.transfers++;
      }
    }
    if(t%2===0) {
      for(let i=0;i<p.mp.length;i++) {
        if(p.mp[i]<12) {p.missed++; continue;}
        p.mp[i]-=12;
        p.spent+=12;
        p.hits++;
      }
    }
  }
  return p;
}
function compare(seconds,options={}) {
  const burst=advance(party(3),seconds,options);
  const supported=advance(party(2),seconds,{...options,recharge:true});
  return [burst.hits,supported.hits,supported.transfers];
}
console.log('Seconds | rest | regen | 3 casters | 2 + support | transfers');
for(const [seconds,rest,regen] of [[30,0,3],[120,0,3],[3600,0,3],[3600,10,3],[3600,30,3],[3600,0,4],[3600,0,5],[28800,0,3]]) {
  console.log([seconds,rest,regen,...compare(seconds,{rest,regen})].join(' | '));
}
for(const recharge of [true,false]) {
  const options={recharge};
  const once=advance(party(recharge?2:3),28800,options);
  const segments=party(recharge?2:3);
  for(let n=0;n<480;n++) advance(segments,60,options);
  assert.deepEqual(once,segments);
  assert.equal(once.spent,12*once.hits);
}
assert.ok(compare(30)[0]>compare(30)[1]);
assert.ok(compare(3600)[0]<compare(3600)[1]);
assert.ok(compare(3600,{rest:30})[0]>compare(3600,{rest:30})[1]);

// Two utility slots fixed. Performers have 30% base damage, only when in melee.
// Shared effect uptime means both effects are on together, or neither is on.
const expected=(chance,mult)=>1+chance*(mult-1);
const base=expected(.20,1.75);
const combined=expected(.40,2.50);
console.log('Melee contact | joint uptime | seven bows | seven bows +10% | five + song + dance');
for(const contact of [0,0.5,1]) for(const uptime of [0.6,0.8,1]) {
  const mixed=(5+2*.3*contact)*(base+(combined-base)*uptime);
  console.log([contact,uptime,7*base,7*base*1.1,mixed].map(x=>x.toFixed(3)).join(' | '));
}
console.log('PASS: identical 8h and 480 x 1min states for the two mana scenarios.');

// Does melee-only sustain actually save healer casts? One frontliner,
// fixed two-second incoming pulse, heal when below 65%, no death in this trace.
function wounds(eligible,drain,damage) {
  let hp=1000,heals=0,stolen=0,wasted=0;
  for(let n=0;n<300;n++) {
    hp-=damage;
    assert.ok(hp>0);
    const raw=eligible&&drain?25:0;
    const gain=Math.min(1000-hp,raw);
    hp+=gain; stolen+=gain; wasted+=raw-gain;
    if(hp<650) {heals++;hp+=300;}
  }
  return {heals,stolen,wasted};
}
console.log('Damage per pulse | no chant | melee chant | ranged chant | drain wasted');
for(const damage of [15,45,120]) {
  const close=wounds(true,true,damage);
  const remote=wounds(false,true,damage);
  const plain=wounds(true,false,damage);
  assert.deepEqual(remote,plain);
  console.log([damage,plain.heals,close.heals,remote.heals,close.wasted].join(' | '));
}
```

## Study B. Do zone matchups overcome a gear gap?

One fixed shield and one fixed healer leave seven flexible slots. A is an archer, R is an axe fighter, M is a mage, W is a recharger, S is a singer and D is a dancer. In these trials the healer contributes no damage. The tank contributes a modest fixed strike. Physical buffs have perfect uptime, bows have no special attacks, and the axe uses ordinary swings only. These are optimistic bounds for specialist teams.

Enumerate every unordered combination of the seven flexible roles across the six listed types, restricting S and D to one each. This gives 344 compositions per zone. The missing ninth profession, Warcaller, is represented only by Study A's sustain test because this experiment omits incoming damage. Each candidate gets 32 matched seeds. The 33,024 search runs are one simulated hour each. Seven named parties are also compared with +10% base attack and tested for eight-hour chunk equivalence on one seed per zone.

Health varies across a discrete range around the listed base. Every candidate sees the same sequence of enemy health values for the same seed. A successful volley commits all MP, including excess damage. Physical contact is an averaged coefficient here, without a movement engine. The wall-clock phase and slot affect physical rolls, so the results do not cover every slot permutation. Min and max describe observed runs, with no confidence interval implied.

| District | Highest median | Runner-up | Within 5% of best |
|---|---|---|---|
| Foundry | Five mages, two rechargers · 300 | Four mages, two rechargers, axe · 292 | 3 |
| Causeway | Five bows, singer and dancer · 259 | Seven bows · 256 | 5 |
| Ossuary | Five axes, singer and dancer · 313 | Four axes, bow, singer and dancer · 304 | 2 |

The first run gave melee no access to the Causeway. That produced **zero** kills for the entire axe party. The retained model uses 30% melee contact so the unfavoured party is slower but can still advance. This is a deliberate design revision, not an observed player preference.

Read the detailed rows as district, named build, minimum, median, maximum, median with 10% more attack. The final three lists show the search size, number within 5% and four leaders.

```text
Foundry battery 299 300 301 330
Foundry burst 227 227 227 244
Foundry swap 269 272 274 299
Foundry bows 144 145 146 158
Foundry crit 157 159 161 174
Foundry steel 184 187 189 204
Foundry mixed 175 178 180 194
Causeway battery 154 156 157 165
Causeway burst 143 145 147 158
Causeway swap 157 158 160 171
Causeway bows 255 256 257 265.5
Causeway crit 255 259 261 271
Causeway steel 147 148 149 158
Causeway mixed 198 200 201 212
Ossuary battery 197 199 201 215
Ossuary burst 154 156 158 169
Ossuary swap 177 178 179 193
Ossuary bows 242 244 246 268
Ossuary crit 264 268 272 293
Ossuary steel 308 313 319 342.5
Ossuary mixed 227 230 233 251
Foundry 344 3 [
  { team: 'MMMMMWW', median: 300 },
  { team: 'MMMMWWR', median: 292 },
  { team: 'MMMMWWA', median: 288 },
  { team: 'MMMMWWS', median: 278 }
]
Causeway 344 5 [
  { team: 'AAAAASD', median: 259 },
  { team: 'AAAAAAA', median: 256 },
  { team: 'AAAAAAS', median: 255 },
  { team: 'AAAAAAD', median: 254 }
]
Ossuary 344 2 [
  { team: 'RRRRRSD', median: 313 },
  { team: 'ARRRRSD', median: 304 },
  { team: 'AARRRSD', median: 295 },
  { team: 'RRRRRRS', median: 292 }
]
```

### Study B source

```js
// A throughput experiment, not a game client. One enemy at a time.
// Fixed tank and healer. Seven flexible seats. No enemy damage, AoE, or market.
import assert from 'node:assert/strict';
const zones={
  Foundry:{hp:4300,phys:42,magic:100,contact:100,delay:1},
  Causeway:{hp:2900,phys:100,magic:40,contact:30,delay:6},
  Ossuary:{hp:5000,phys:85,magic:70,contact:100,delay:1},
};
const builds={battery:'MMMMMWW',burst:'MMMMMMM',swap:'MMMMMMW',
              bows:'AAAAAAA',crit:'AAAAASD',steel:'RRRRRSD',mixed:'MMAARSD'};
function start(team,zone,seed,gear=100) {
  assert.equal(team.length,7);
  return {team,zone,seed,gear,t:0,mp:Array(7).fill(120),hp:0,next:0,kills:0,
          starved:0,overkill:0,damage:0,transfers:0};
}
// Independent deterministic streams for enemy HP and attack rolls.
function roll(seed,index,slot) {
  let n=Math.imul(seed+31,0x9e3779b1)^Math.imul(index+1,0x85ebca6b)^Math.imul(slot+3,0xc2b2ae35);
  n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)%100;
}
function step(s,seconds) {
  const z=zones[s.zone],end=s.t+seconds,team=s.team;
  const chance=team.includes('S')?40:20,crit=team.includes('D')?250:175;
  const casters=[...team].map((c,i)=>c==='M'?i:-1).filter(i=>i>=0);
  while(s.t<end) {
    const t=s.t++;
    if(t)for(let i=0;i<7;i++)s.mp[i]=Math.min(120,s.mp[i]+(team[i]==='W'?7:3));
    if(t<s.next)continue;
    if(s.hp<=0)s.hp=Math.floor(z.hp*(90+roll(s.seed,s.kills,10)%21)/100);
    if(t%4===0&&casters.length)for(let i=0;i<7;i++)if(team[i]==='W'&&s.mp[i]>=28) {
      const k=casters.reduce((a,b)=>s.mp[a]<=s.mp[b]?a:b);
      if(s.mp[k]<=96){s.mp[k]+=24;s.mp[i]-=28;s.transfers++;}
    }
    if(t%2)continue;
    // Simultaneous volley. All committed casts pay, including overkill.
    let damage=Math.floor(55*z.contact*z.phys*s.gear/1000000);
    for(let i=0;i<7;i++){
      const c=team[i];
      if(c==='W')continue;
      if(c==='M') {
        if(s.mp[i]<12){s.starved++;continue;}
        s.mp[i]-=12;
        damage+=Math.floor(170*z.magic*s.gear/10000);
      } else {
        const base=c==='A'?100:c==='R'?122:30;
        const contact=c==='A'?100:z.contact;
        const bonus=roll(s.seed,t,i)<chance?crit:100;
        damage+=Math.floor(base*z.phys*contact*bonus*s.gear/100000000);
      }
    }
    s.hp-=damage;s.damage+=damage;
    if(s.hp<=0){s.kills++;s.overkill-=s.hp;s.next=t+1+z.delay;}
  }
  return s;
}
for(const zone of Object.keys(zones)){
  for(const [name,team] of Object.entries(builds)){
    const vals=[];
    for(let i=1;i<=32;i++)vals.push(step(start(team,zone,i),3600).kills);
    vals.sort((a,b)=>a-b);
    const plus=Array.from({length:32},(_,i)=>step(start(team,zone,i+1,110),3600).kills).sort((a,b)=>a-b);
    const chunks=start(team,zone,1);
    for(let n=0;n<480;n++)step(chunks,60);
    assert.deepEqual(chunks,step(start(team,zone,1),28800));
    console.log(zone,name,vals[0],(vals[15]+vals[16])/2,vals[31],(plus[15]+plus[16])/2);
  }
}
// All unordered seven-flex-slot combinations with at most one singer and one dancer.
// Slot order canonicalized, no claim of exhaustive formation or timing coverage.
function rosters(){
  const all=[];
  for(const pair of ['', 'S', 'D', 'SD'])
  for(let m=0;m<=7-pair.length;m++)
  for(let w=0;w<=7-pair.length-m;w++)
  for(let a=0;a<=7-pair.length-m-w;a++)
    all.push('M'.repeat(m)+'W'.repeat(w)+'A'.repeat(a)+'R'.repeat(7-pair.length-m-w-a)+pair);
  return all;
}
for(const zone of Object.keys(zones)){
  const scores=rosters().map(team=>{
    const values=Array.from({length:32},(_,i)=>step(start(team,zone,i+1),3600).kills);
    values.sort((a,b)=>a-b);
    return {team,median:(values[15]+values[16])/2};
  }).sort((a,b)=>b.median-a.median);
  console.log(zone,scores.length,scores.filter(r=>r.median>=.95*scores[0].median).length,scores.slice(0,4));
}
```

## What would refute this plan?

Re-run the same encounters after adding incoming damage, timed performances and a real healing policy. If the identical lineup wins every route, the zones fail. If supports earn their slot only with perfect uptime, reduce the upkeep cliff. If a level or gear step outweighs every useful substitution, reduce numerical growth. If an extra recharger becomes the universal answer, increase rest opportunities or create a short high-value route. Do not select only encounters that support the design. Keep a fixed regression set and evaluate new enemy mixes on separate seeds.
