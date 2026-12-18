const bank=[["FAITH","Trusting God without seeing"],["GARDEN","A place where flowers and vegetables grow"],["SUNSHINE","Bright light from the sky"],["PUZZLE","A game with pieces to put together"],["BOOKSHELF","Where books are kept"],["CODING","Writing instructions for a computer"],["MOUNTAIN","A very tall landform"],["LANTERN","A light you can carry"],["HARVEST","Gathering crops when they are ready"],["JOURNEY","A long trip"]];
const wordEl=document.getElementById("word"),keys=document.getElementById("keys"),msg=document.getElementById("msg"),hintEl=document.getElementById("hint");
const MAX=5;let secret,guessed,wrong;
function start(){const w=bank[Math.floor(Math.random()*bank.length)];secret=w[0];guessed=new Set();wrong=0;
 hintEl.textContent="Hint: "+w[1]+" ("+secret.length+" letters)";msg.textContent="";msg.className="";
 ["p1","p2","p3","p4","p5","sad","happy"].forEach(id=>document.getElementById(id).style.display="none");
 keys.innerHTML="";"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(l=>{const b=document.createElement("button");b.textContent=l;b.onclick=()=>guess(l,b);keys.appendChild(b)});draw()}
function draw(){wordEl.textContent=secret.split("").map(c=>guessed.has(c)?c:"_").join(" ")}
function guess(l,b){b.disabled=true;guessed.add(l);
 if(!secret.includes(l)){wrong++;document.getElementById("p"+wrong).style.display="";}
 draw();
 if(secret.split("").every(c=>guessed.has(c))){document.getElementById("happy").style.display="";msg.textContent="Good!";msg.className="good";end()}
 else if(wrong>=MAX){document.getElementById("sad").style.display="";msg.textContent="Do better! The word was "+secret+".";msg.className="bad";end()}}
function end(){keys.querySelectorAll("button").forEach(b=>b.disabled=true)}
document.getElementById("reset").onclick=start;start();
