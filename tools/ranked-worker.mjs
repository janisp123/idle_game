// Fixed local entry point for the disposable Django integration. No network,
// filesystem paths, account identity or credentials are accepted in a request.
import {rankedBattle,rankedWar,standardRoster} from "./ranked-combat.mjs";
const chunks=[];let size=0;
try{
 for await(const chunk of process.stdin){
   size+=chunk.length;
   if(size>32768)throw Error("oversize");
   chunks.push(chunk);
 }
 const message=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 const keys=Object.keys(message).sort().join(",");
 if(keys==="classes,mode"&&message.mode==="lineup"){
   standardRoster(message.classes);
   process.stdout.write('{"valid":true}');
 }else if(keys==="first,mode,second,seed"&&["solo","clan"].includes(message.mode)){
   const fn=message.mode==="solo"?rankedBattle:rankedWar;
   const result=fn(message.first,message.second,message.seed);
   process.stdout.write(JSON.stringify({outcome:result.outcome}));
 }else throw Error("invalid request");
}catch{
 process.exitCode=2;
}
