const board=document.getElementById("board"),status=document.getElementById("status");
const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
let cells,btns,over,busy;
function start(){board.innerHTML="";cells=Array(9).fill("");btns=[];over=false;busy=false;status.textContent="Your turn";
 for(let i=0;i<9;i++){const b=document.createElement("button");b.className="cell";b.onclick=()=>human(i);board.appendChild(b);btns.push(b)}}
function mark(i,p){cells[i]=p;btns[i].textContent=p}
function check(p){if(lines.some(l=>l.every(x=>cells[x]===p))){status.textContent=p==="X"?"You win!":"The bot wins. Try again!";over=true;return true}
 if(cells.every(Boolean)){status.textContent="It's a draw.";over=true;return true}return false}
function human(i){if(over||busy||cells[i])return;mark(i,"X");if(check("X"))return;
 busy=true;status.textContent="Bot is thinking...";
 setTimeout(()=>{const free=cells.map((c,k)=>c?null:k).filter(k=>k!==null);
  mark(free[Math.floor(Math.random()*free.length)],"O");busy=false;
  if(!check("O"))status.textContent="Your turn"},600)}
document.getElementById("reset").onclick=start;start();
