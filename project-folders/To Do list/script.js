const form=document.getElementById("form"),input=document.getElementById("input"),list=document.getElementById("list");
let tasks=JSON.parse(localStorage.getItem("todo-tasks")||"[]");
function save(){localStorage.setItem("todo-tasks",JSON.stringify(tasks))}
function render(){list.innerHTML="";tasks.forEach((t,i)=>{const li=document.createElement("li");if(t.done)li.className="done";
 const s=document.createElement("span");s.textContent=t.text;s.onclick=()=>{t.done=!t.done;save();render()};
 const d=document.createElement("button");d.className="ghost";d.textContent="x";d.onclick=()=>{tasks.splice(i,1);save();render()};
 li.append(s,d);list.appendChild(li)})}
form.onsubmit=e=>{e.preventDefault();const v=input.value.trim();if(!v)return;tasks.push({text:v,done:false});input.value="";save();render()};
render();
