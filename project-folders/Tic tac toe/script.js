const board=document.getElementById("board"),status=document.getElementById("status");
const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
let cells,turn,over;
function start(){board.innerHTML="";cells=Array(9).fill("");turn="X";over=false;status.textContent="X's turn";
 for(let i=0;i<9;i++){const b=document.createElement("button");b.className="cell";b.onclick=()=>play(i,b);board.appendChild(b)}}
function play(i,b){if(over||cells[i])return;cells[i]=turn;b.textContent=turn;
 if(lines.some(l=>l.every(x=>cells[x]===turn))){status.textContent=turn+" wins!";over=true;return}
 if(cells.every(Boolean)){status.textContent="It's a draw.";over=true;return}
 turn=turn==="X"?"O":"X";status.textContent=turn+"'s turn"}
document.getElementById("reset").onclick=start;start();
