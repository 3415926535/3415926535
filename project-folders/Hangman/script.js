const words=["FAITH","GARDEN","SUNSHINE","PUZZLE","BOOKSHELF","CODING","MOUNTAIN","LANTERN","HARVEST","JOURNEY"];
const wordEl=document.getElementById("word"),keys=document.getElementById("keys"),msg=document.getElementById("msg"),triesEl=document.getElementById("tries");
let secret,guessed,left;
function start(){secret=words[Math.floor(Math.random()*words.length)];guessed=new Set();left=6;msg.textContent="";keys.innerHTML="";
 "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(l=>{const b=document.createElement("button");b.textContent=l;b.onclick=()=>guess(l,b);keys.appendChild(b)});draw()}
function draw(){wordEl.textContent=secret.split("").map(c=>guessed.has(c)?c:"_").join(" ");triesEl.textContent="Tries left: "+left}
function guess(l,b){b.disabled=true;guessed.add(l);if(!secret.includes(l))left--;draw();
 if(secret.split("").every(c=>guessed.has(c))){msg.textContent="You got it!";end()}
 else if(left<=0){msg.textContent="Out of tries. The word was "+secret+".";end()}}
function end(){keys.querySelectorAll("button").forEach(b=>b.disabled=true)}
document.getElementById("reset").onclick=start;start();
