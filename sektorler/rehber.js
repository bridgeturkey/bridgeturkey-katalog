'use strict';
const roster=document.getElementById('guide-companies');
if(roster){
 const q=document.getElementById('guide-search');
 const province=document.getElementById('guide-province');
 const empty=document.getElementById('guide-empty');
 const status=document.getElementById('guide-status');
 const tidy=s=>s.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').trim();
 const searchLocation=roster.hasAttribute('data-search-location');
 const rows=Array.from(roster.children, row=>{
  const location=searchLocation ? row.querySelector('.company-province')?.textContent || '' : '';
  return {row,p:row.dataset.province,text:tidy(row.querySelector('.company-name').textContent+' '+row.dataset.province+' '+location)};
 });
 function apply(){
  const terms=tidy(q.value).split(/\s+/).filter(Boolean);
  const selection=province.value;
  let n=0;
  for(const entry of rows){
   const show=(!selection||entry.p===selection)&&terms.every(term=>entry.text.includes(term));
   entry.row.hidden=!show;
   if(show)n+=1;
  }
  status.textContent=n+' firma';
  empty.hidden=!!n;
 }
 q.addEventListener('input',apply);
 province.addEventListener('change',apply);
 document.getElementById('guide-controls').hidden=false;
 apply();
}
