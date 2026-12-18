const slides=[
 {color:"#6b2d2d",text:"One",caption:"First picture"},
 {color:"#2d4a3a",text:"Two",caption:"Second picture"},
 {color:"#3a2d5c",text:"Three",caption:"Third picture"},
 {color:"#8a6a2d",text:"Four",caption:"Fourth picture"}
];
// For real photos use: {image:"photo1.jpg",caption:"My photo"}
const slide=document.getElementById("slide"),cap=document.getElementById("cap");
let n=0;
function show(){const s=slides[n];
 if(s.image){slide.style.backgroundImage="url('"+s.image+"')";slide.textContent=""}
 else{slide.style.backgroundImage="none";slide.style.background=s.color;slide.textContent=s.text}
 cap.textContent=s.caption+" ("+(n+1)+" of "+slides.length+")"}
document.getElementById("next").onclick=()=>{n=(n+1)%slides.length;show()};
document.getElementById("prev").onclick=()=>{n=(n-1+slides.length)%slides.length;show()};
document.addEventListener("keydown",e=>{if(e.key==="ArrowRight")document.getElementById("next").click();if(e.key==="ArrowLeft")document.getElementById("prev").click()});
show();
