const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function motion(el,frames,duration=240,delay=0){
 if(!el?.animate||reduced.matches)return;
 return el.animate(frames,{duration,delay,easing:'cubic-bezier(.2,.78,.24,1)',fill:'backwards'});
}
function reveal(root,dy=9,delay=0){
 motion(root,[{opacity:0,transform:'translateY('+dy+'px)'},{opacity:1,transform:'none'}],260,delay)
}
function enterScreen(){
 document.querySelectorAll('#main>:not(.stats),.stats>.stat').forEach((n,i)=>reveal(n,10,Math.min(i*23,115)))
}
function glide(from,to){
 if(!from||!to)return;
 let old=from.getBoundingClientRect(),next=to.getBoundingClientRect();
 if(!old.width||!next.width||Math.abs(old.y-next.y)>450)return;
 const ghost=document.createElement('div');
 Object.assign(ghost.style,{position:'fixed',pointerEvents:'none',zIndex:45,left:next.x+'px',top:next.y+'px',width:next.width+'px',height:next.height+'px',borderRadius:'9px',background:'#628aff'});
 if(reduced.matches)return;
 document.body.append(ghost);
 let a=motion(ghost,[{opacity:.35,transform:'translate('+(old.x-next.x)+'px,'+(old.y-next.y)+'px) scaleX('+old.width/next.width+')'},{opacity:0,transform:'none'}],280);
 if(a)a.onfinish=()=>ghost.remove();else ghost.remove()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const selector=b.matches('[data-nav]')?'.nav-item.active':b.matches('[data-filter]')?'.tabs .active':b.matches('[data-mode]')?'.segmented .selected':b.matches('[data-detail-tab]')?'.detail-tabs .active':null;
 if(selector)glide(document.querySelector(selector),b);
},true);
function panelFrames(drawer){
 return [{opacity:drawer?1:0,transform:drawer?(innerWidth<661?'translateY(12%)':'translateX(100%)'):'translateY(16px) scale(.97)'},{opacity:1,transform:'none'}]
}
function panelIn(drawer,same){
 if(same){reveal($('.drawer-body'),5);return}
 motion($('.overlay'),[{opacity:0},{opacity:1}],185);
 motion($('.drawer,.dialog'),panelFrames(drawer),drawer?305:235)
}
function exitPanel(){
 const layer=$('.overlay');if(!layer)return;
 layer.style.pointerEvents='none';
 motion($('.drawer,.dialog'),panelFrames(!!$('.drawer')).reverse(),185);
 const a=motion(layer,[{opacity:1},{opacity:0}],175);
 if(a)a.onfinish=()=>layer.remove();else layer.remove()
}
