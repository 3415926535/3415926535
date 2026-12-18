const items=[["Beef patty",4],["Cheese",1],["Lettuce",.5],["Tomato",.5],["Pickles",.5],["Bacon",1.5],["Special sauce",.75]];
const menu=document.getElementById("menu"),total=document.getElementById("total"),msg=document.getElementById("msg");
items.forEach(([n,p],i)=>{const l=document.createElement("label");
 l.innerHTML='<span><input type="checkbox" data-p="'+p+'"> '+n+'</span><span>$'+p.toFixed(2)+'</span>';menu.appendChild(l)});
function calc(){let t=0;menu.querySelectorAll("input:checked").forEach(c=>t+=parseFloat(c.dataset.p));total.textContent="Total: $"+t.toFixed(2);return t}
menu.addEventListener("change",calc);calc();
document.getElementById("order").onclick=()=>{msg.textContent=calc()>0?"Order placed! Thank you.":"Pick at least one item."};
