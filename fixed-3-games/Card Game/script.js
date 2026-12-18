const icons=["🍎","🌟","🐶","🚗","🎈","🍪","🌈","🎵"];
const board=document.getElementById("board"),info=document.getElementById("info");
let first=null,lock=true,moves=0,matched=0,timer=null;
function start(){clearInterval(timer);board.innerHTML="";moves=0;matched=0;first=null;lock=true;
 [...icons,...icons].sort(()=>Math.random()-.5).forEach(i=>{const t=document.createElement("button");t.className="tile show";t.textContent=i;t.onclick=()=>flip(t);board.appendChild(t)});
 let s=5;info.textContent="Memorize the cards! "+s;
 timer=setInterval(()=>{s--;if(s>0){info.textContent="Memorize the cards! "+s;return}
  clearInterval(timer);board.querySelectorAll(".tile").forEach(t=>t.classList.remove("show"));
  lock=false;info.textContent="Moves: 0"},1000)}
function flip(t){if(lock||t.classList.contains("show")||t.classList.contains("done"))return;
 t.classList.add("show");
 if(!first){first=t;return}
 moves++;info.textContent="Moves: "+moves;
 if(first.textContent===t.textContent){first.classList.replace("show","done");t.classList.replace("show","done");first=null;matched++;
  if(matched===icons.length)info.textContent="You won in "+moves+" moves!"}
 else{lock=true;const a=first;first=null;setTimeout(()=>{a.classList.remove("show");t.classList.remove("show");lock=false},800)}}
document.getElementById("reset").onclick=start;start();
