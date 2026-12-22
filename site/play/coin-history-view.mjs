import {describePurchase} from "./coin-history.mjs";

export function createCoinHistoryView(acknowledge){
 const button=document.getElementById("coinHistoryButton");
 const dialog=document.getElementById("coinHistoryDialog");
 const list=document.getElementById("coinHistoryList");
 const status=document.getElementById("coinHistoryStatus");
 let displayed=null;
 function line(tag,content){
  const n=document.createElement(tag);n.textContent=content;return n;
 }
 function rows(){
  const items=displayed?.items??[];
  list.replaceChildren(...items.map(receipt=>{
   const {name,owner,change,price}=describePurchase(receipt);
   const row=document.createElement("li");
   row.append(line("strong",name),line("b",price),line("small",owner+" · "+change));
   return row;
  }));
  document.getElementById("coinHistoryEmpty").hidden=items.length>0;
 }
 button.addEventListener("click",()=>{
  rows();
  dialog.showModal();
  list.scrollTop=0;
  if(displayed?.unread)acknowledge(displayed);
 });
 dialog.addEventListener("close",()=>button.focus({preventScroll:true}));
 return log=>{
  if(log===displayed)return;
  const changed=log?.items!==displayed?.items;
  displayed=log;
  button.dataset.unread=String(Boolean(log?.unread));
  button.dataset.count=log?.unread>99?"99+":String(log?.unread??0);
  const recent=log?.unread?log.unread+(log.unread===1?" new purchase. ":" new purchases. "):"";
  button.setAttribute("aria-label",recent+"View last 10 coin purchases");
  if(changed&&log?.unread){
   const {name,owner,price}=describePurchase(log.items[0]);
   status.textContent=recent+owner+" · "+name+" · "+price;
  }else if(!log?.unread)status.textContent="";
  if(dialog.open&&changed)rows();
 };
}
