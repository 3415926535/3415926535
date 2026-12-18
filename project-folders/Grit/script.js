const doc=document.getElementById("doc"),count=document.getElementById("count"),msg=document.getElementById("msg");
doc.value=localStorage.getItem("grit-doc")||"";
function update(){const w=doc.value.trim().split(/\s+/).filter(Boolean).length;count.textContent=w+" word"+(w===1?"":"s")}
doc.addEventListener("input",update);update();
document.getElementById("save").onclick=()=>{localStorage.setItem("grit-doc",doc.value);msg.textContent="Saved!";setTimeout(()=>msg.textContent="",1500)};
document.getElementById("clear").onclick=()=>{if(confirm("Clear everything?")){doc.value="";localStorage.removeItem("grit-doc");update()}};
