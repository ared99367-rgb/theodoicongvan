function readHeader(points){
 const side=(start,end,min=0,max=.245)=>{
  const rows=[]
  for(const p of points.filter(p=>p.x>=start&&p.x<end&&p.y>=min&&p.y<max).sort((a,b)=>a.y-b.y)){
   let row=rows.find(r=>Math.abs(r.y-p.y)<.006)
   if(!row)rows.push(row={y:p.y,words:[]})
   row.words.push(p)
  }
  return rows.map(r=>r.words.sort((a,b)=>a.x-b.x).map(p=>p.s).join(' ')).join('\n')
 }
 return {left:side(0,.5),right:side(.45,1),bottom:side(.5,1,.33,.985)}
}
function signer(bottom){
 const lines=bottom.normalize('NFC').split('\n').map(s=>s.trim().replace(/\s+/g,' '))
 const role=/GIÁM ĐỐC|CHỦ TỊCH|TRƯỞNG|CHÁNH VĂN PHÒNG|ĐÃ KÝ|KÝ THAY|KT\.|TL\.|TM\./i
 const pos=lines.findLastIndex(s=>role.test(s))
 return lines.slice(pos<0?-5:pos+1).reverse().find(s=>
  (/^\p{Lu}\p{Ll}+(?:[ -]\p{Lu}\p{Ll}+){1,5}$/u.test(s)||(pos>=0&&/^\p{Lu}{2,}(?: \p{Lu}{2,}){1,4}$/u.test(s)))&&!role.test(s)&&! /^(Sở|Phòng|Tỉnh|Thành Phố|Quảng Trị|Việt Nam|Công Ty|Ủy Ban|Trung Tâm|Nơi Nhận|Văn Phòng)( |$)/i.test(s)
 )||''
}
// Some e-signature tools place the issue number, day and month in visible PDF
// widget appearances. They are absent from the page's ordinary text layer.
async function addIssueDigits(page,items,ops){
 const annotations=await page.getAnnotations()
 const widgets=new Set(annotations.filter(a=>a.subtype==='Widget'&&!a.hidden).map(a=>a.id))
 if(!widgets.size)return
 const {fnArray,argsArray}=await page.getOperatorList()
 let rect,offset,digits
 for(let n=0;n<fnArray.length;n++){
  const op=fnArray[n],args=argsArray[n]
  if(op===ops.beginAnnotation){
   rect=widgets.has(args[0])?args[1]:null;digits='';offset=null
  }else if(rect&&op===ops.setTextMatrix&&!digits)offset=args[0]
  else if(rect&&op===ops.showText)digits+=args[0].map(g=>g?.unicode||'').join('')
  else if(rect&&op===ops.endAnnotation){
   const s=digits.trim(),x=rect[0]+(offset?.[4]??0),y=rect[1]+(offset?.[5]??5)
   rect=null
   if(!/^\d{1,9}$/.test(s)||y<page.view[1]+.75*(page.view[3]-page.view[1]))continue
   const line=items.filter(t=>t.str?.trim()&&Math.abs(t.transform[5]-y)<6)
   if(!line.some(t=>/Số|ngày|tháng|năm/i.test(t.str))||line.some(t=>t.str.includes(s)&&Math.abs(t.transform[4]-x)<8))continue
   items.push({str:s,transform:[1,0,0,1,x,line[0].transform[5]],width:6.5*s.length})
  }
 }
}
function readRecipients(text){
 const block=text.match(/Kính\s+gửi\s*[:：]?\s*([\s\S]{1,1700})/i)?.[1]
 if(!block)return ''
 const parts=[]
 for(const line of block.split(/\r?\n/).map(s=>s.trim())){
  if(!line||/^(?:Ngày\s+\d|Căn cứ|Thực hiện|Theo |Để |Phúc đáp|Trả lời|Về việc|Xét |Nhận được|Ngày\s*\d|[0-9]+[.)] )/i.test(line))break
  const bullet=/^[-–•]/.test(line)
  if(parts.length&&!bullet&&!/[,;:]$/.test(parts.at(-1))&&!/^[\p{Ll}]/u.test(line))break
  if(bullet||!parts.length||parts.at(-1).endsWith(';'))parts.push(line.replace(/^[-–•]\s*/,''))
  else parts[parts.length-1]+=' '+line
  if(line.endsWith('.'))break
 }
 return parts.join('\n').replace(/[;.]\s*$/,'').trim()
}
function routing(text,header){
 const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d')
 const top=text.split(/Kính gửi|Căn cứ|Thực hiện|V\s*\/\s*v/i)[0].split('\n').slice(0,10).join('\n')
 const block=(header?.left??top.replace(/CỘNG H[ÒO]A.*|Độc lập.*/gi,'')).normalize('NFC')
 const left=block.split(/S[ốo]\s*(?:[:：]|(?=\d))|Kính gửi|V\s*\/\s*v|Căn cứ/i)[0]
 const name=fold(left.replace(/CỘNG(?: HÒA.*)?$/gim,'')).replace(/[^a-z]/g,'')
 const home='Sở Nông nghiệp và Môi trường'
 const recipients=readRecipients(text)
 const addressed=/nongnghiepvamoitruong|s[o]?nnmt/.test(fold(recipients).replace(/[^a-z]/g,''))
 const own=/sonongnghiepvamoitruong|sonongnghiepmoitruong|sonnmt/.test(name)
 const book=own?1:(name.length>=4||addressed?0:null)
 const right=fold(header?.right??top).split(/kinh gui|can cu|thuc hien|v\s*\/\s*v/)[0]
 const date=vnDate(right.match(/(?:ngay\s*:?\s*|^|,\s*)(\d{1,2}\s*(?:thang|[./-])\s*\d{1,2}\s*(?:nam|[./-])\s*\d{4})/m)?.[1]?.replace('thang','tháng').replace('nam','năm'))
 const lines=left.replace(/CỘNG(?: HÒA.*)?$/gim,'').split('\n').map(l=>l.replace(/^[\s_–-]+|[\s_–-]+$/g,'')).filter(l=>/\p{L}/u.test(l))
 const start=lines.findLastIndex(l=>/^(SỞ|SỞ|BỘ|UBND|ỦY BAN|UỶ BAN|THANH TRA|CỤC|CHI CỤC|BAN |TRUNG TÂM|CÔNG TY|VĂN PHÒNG|HĐND)/iu.test(l))
 const agency=own?'SỞ NÔNG NGHIỆP VÀ MÔI TRƯỜNG':lines.slice(Math.max(start,0)).join(' ').split(/(?:\s+PHÒNG\s+|,\s*ngày\s+)/i)[0].trim()
 const number=block.match(/(?:^|\s)S[ốo]\s*[:：]?\s*(\d+[A-Za-z]?(?:[ \t]*\/[ \t]*[\p{L}\d]+(?:[ \t]*[-–.][ \t]*[\p{L}\d]+)*)?)/iu)?.[1]?.replace(/\s/g,'')||''
 const destination=book===0&&addressed?home:recipients
 const receivedNo=text.slice(0,1100).match(/(?:^|\n)\s*Số\s+(?:công văn\s+)?đến\s*[:：]\s*(\d+)\b/i)?.[1]||''
 const reference=text.match(/(?:trả lời|phúc đáp|theo đề nghị tại)\s+(?:công văn|văn bản)\s+số\s+(\d+\s*\/\s*[\p{L}\d]+(?:[-.][\p{L}\d]+)*)/iu)?.[1]?.replace(/\s/g,'')||''
 return {book,date,agency,number,destination,recipients,addressed,receivedNo,reference}
}
const scriptLocal=src=>new Promise((ok,bad)=>{let s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=bad;document.head.append(s)})
async function readIncoming(file,progress,alive){
function capture(points,first){
 const region=readHeader(points)
 if(first)header=region
 const candidate=signer(region.bottom)
 const strong=/GIÁM ĐỐC|CHỦ TỊCH|TRƯỞNG|KT\.|TM\./i.test(region.bottom)
 if(header&&candidate&&(!header.signer||(!header.signedRole&&strong))){
  header.signer=candidate;header.signedRole=strong
 }
}
let header,worker,pdf,ocrUsed=false
async function ocr(img,first=true){
ocrUsed=true;progress('Đang nhận dạng chữ tiếng Việt…')
if(!window.Tesseract)await scriptLocal('tesseract.min.js')
let url=x=>new URL(x,location.href).href
if(!worker)worker=await Promise.race([Tesseract.createWorker('vie',1,{workerPath:url('worker.min.js'),workerBlobURL:false,corePath:url('tesseract-core-lstm.wasm.js'),langPath:url('.').slice(0,-1),gzip:false,logger:m=>{if(m.status==='recognizing text')progress('Nhận dạng chữ '+Math.round(m.progress*100)+'%')}}),new Promise((_,fail)=>setTimeout(fail,35000))])
const result=(await worker.recognize(img,{}, {text:true,tsv:true})).data
{
 const rows=(result.tsv||'').split('\n').map(l=>l.split('\t')),page=rows.find(r=>r[0]==='1')
 capture(rows.filter(r=>r[0]==='5'&&r[11]?.trim()).map(r=>({x:+r[6]/+page?.[8],y:+r[7]/+page?.[9],s:r[11]})),first)
}
return result.text
}
let text='',note=''
try{
if(/\.txt$/i.test(file.name))text=await file.text()
else if(/\.docx$/i.test(file.name)){
if(!window.JSZip)await scriptLocal('jszip.min.js')
let zip=await JSZip.loadAsync(file),doc=new DOMParser().parseFromString(await zip.file('word/document.xml').async('string'),'application/xml')
text=Array.from(doc.getElementsByTagNameNS('*','p'),p=>Array.from(p.getElementsByTagNameNS('*','t'),t=>t.textContent).join('')).join('\n')
}else if(/\.pdf$/i.test(file.name)){
let lib=await import('./pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',location.href).href
pdf=await lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise
let scans=0
for(let i=1;i<=Math.min(pdf.numPages,30)&&alive();i++){
progress('Đọc trang '+i+' / '+pdf.numPages)
let p=await pdf.getPage(i),items=(await p.getTextContent()).items,lines=[]
if(i===1)await addIssueDigits(p,items,lib.OPS).catch(()=>{})
for(let t of items){if(!t.str?.trim())continue;let x=t.transform[4],y=t.transform[5],l=lines.find(l=>Math.abs(l.y-y)<3);if(!l){l={y,a:[]};lines.push(l)}l.a.push({x,end:x+t.width,s:t.str})}
let part=lines.sort((a,b)=>b.y-a.y).map(l=>l.a.sort((a,b)=>a.x-b.x).map((t,j,a)=>(j&&t.x-a[j-1].end>30?'\n':j&&t.x-a[j-1].end>1?' ':'')+t.s).join('')).join('\n')
if(part.trim().length<55&&p.getViewport({scale:1}).width>0){
if(++scans>5){note='Chỉ nhận dạng 5 trang ảnh đầu tiên.';continue}
let v=p.getViewport({scale:1}),viewport=p.getViewport({scale:Math.min(3,2100/Math.max(v.width,v.height))}),canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height
await p.render({canvasContext:canvas.getContext('2d'),viewport}).promise;part=await ocr(canvas,i===1)}
else {
 const view=p.getViewport({scale:1})
 capture(items.filter(t=>t.str?.trim()).map(t=>{
 const [x,y]=view.convertToViewportPoint(t.transform[4],t.transform[5])
 return {x:x/view.width,y:y/view.height,s:t.str}
 }),i===1)
}
text+=part+'\n';p.cleanup()
}
if(pdf.numPages>30)note+=' Chỉ đọc 30 trang đầu.'
}else if(/\.(png|jpe?g|webp)$/i.test(file.name))text=await ocr(file)
else note='Định dạng chưa hỗ trợ. Hãy dùng PDF, DOCX, ảnh hoặc TXT.'
}catch{note='Không đọc được toàn bộ tệp. Hãy kiểm tra tệp hoặc nhập tay.'}
finally{worker?.terminate();pdf?.destroy()}
return {reader:13,header,text:text.normalize('NFC'),note:note||(!text.trim()?'Không tìm thấy chữ. Hãy nhập tay.':ocrUsed?'Đã dùng OCR. Kiểm tra kỹ số và ngày.':'Kiểm tra thông tin trước khi lưu.')}
}
function vnDate(s){
let m=s?.match(/(\d{1,2})\s*(?:tháng|[./-])\s*(\d{1,2})\s*(?:năm|[./-])\s*(\d{4})/i)
if(!m)return ''
let [,d,b,y]=m,t=new Date(+y,b-1,+d)
return t.getDate()==+d&&t.getMonth()==b-1&&t.getFullYear()==+y?[d.padStart(2,'0'),b.padStart(2,'0'),y].join('/'):''
}
function parseIncoming(text){
let s=text.replace(/[ \t ]+/g,' ').replace(/ *\r?\n */g,'\n').trim(),head=s.slice(0,1250)
let num=head.match(/(?:^|\s)Số\s*[:：]?\s*(\d+[A-Za-z]?\s*\/\s*[\p{L}\d]+(?:\s*[-–.]\s*[\p{L}\d]+)*)/iu)?.[1]?.replace(/\s/g,'')||''
let org=head.split(/Số\s*[:：]|V\s*\/\s*v|Kính gửi/i)[0].split('\n').map(l=>l.split(/CỘNG H[ÒO]A|Độc lập|,?\s*ngày \d/i)[0].trim()).filter(l=>/^(SỞ |BỘ |UBND|ỦY BAN|UỶ BAN|VĂN PHÒNG|PHÒNG |CỤC |BAN |THANH TRA|TRUNG TÂM|CÔNG TY|HĐND|CHI CỤC|CHÍNH PHỦ|TỈNH ỦY)/i.test(l)).pop()||''
let kind=head.match(/^(QUYẾT ĐỊNH|THÔNG BÁO|GIẤY MỜI|TỜ TRÌNH|BÁO CÁO|KẾ HOẠCH|CÔNG VĂN|CHỈ THỊ|CÔNG ĐIỆN)\s*$/im)?.[1]||''
let subj=s.match(/(?:^|\n)(?:V\s*\/\s*v|Về việc|Trích yếu)\s*[:.]?\s*([^\n]*(?:\n(?!Kính gửi|Căn cứ|Thực hiện|Theo |Số:|Nơi nhận|Đề nghị|[\p{L} ]+, ngày)[^\n]+){0,3})/iu)?.[1]||''
if(!subj&&kind)subj=s.split(kind)[1]?.trim().split('\n')[0]||''
subj=subj.split(/Kính gửi|[\p{L} ]+, ngày \d/iu)[0].trim()
let val=re=>s.match(re)?.[1]?.trim()||''
let due=Array.from(s.matchAll(/(?:thời hạn(?: hoàn thành| xử lý)?|hạn (?:trả lời|xử lý|hoàn thành|gửi)|chậm nhất|trước|muộn nhất)\s*[:：]?\s*(?:là |vào |đến |trong )?(?:ngày\s+)?(\d{1,2}\s*(?:tháng|[./-])\s*\d{1,2}\s*(?:năm|[./-])\s*\d{4})/gi),m=>vnDate(m[1])).filter(Boolean)
let date=vnDate(head.match(/ngày\s+\d{1,2}\s+tháng\s+\d{1,2}\s+năm\s+\d{4}/i)?.[0]||head.match(/(?:ngày (?:ban hành|văn bản|VB)|, ngày)\s*:?\s*[^\n]+/i)?.[0])
return ['',val(/^(?:người chủ trì(?: xử lý)?|người xử lý|chuyên viên xử lý)\s*:\s*(.+)$/im),val(/^Đơn vị ban hành\s*:\s*(.+)$/im)||org,kind||(/V\s*\/\s*v/i.test(head)?'Công văn':''),num,date,subj,vnDate(val(/^Ngày giao(?: XL| xử lý)?\s*:\s*(.+)$/im)),val(/^Lãnh đạo giao\s*:\s*(.+)$/im),new Set(due).size===1?due[0]:'',val(/^Kết quả thực hiện\s*:\s*(.+)$/im),val(/^Tình trạng\s*:\s*(.+)$/im),val(/^Ghi chú\s*:\s*(.+)$/im)]
}
const jobs=[],strip=document.createElement('div')
strip.style.cssText='margin:12px 4% 0;padding:10px 14px;background:var(--blue-soft);color:var(--ink);border-radius:12px;align-items:center;gap:10px;flex-wrap:wrap;font-size:13px'
$('#main').before(strip)
strip.innerHTML='<span style="flex:1 1 170px;overflow-wrap:anywhere"></span><button class="btn btn-sm" id="manageJobs">Hàng đợi</button><button class="btn btn-primary" type="button"></button>'
strip.style.display='none'
let running=false
function showJobs(){
 strip.style.display=jobs.length?'flex':'none'
 const ready=jobs.filter(j=>j.result), current=jobs.find(j=>!j.result)
 strip.firstChild.textContent=[current&&('Còn '+(jobs.length-ready.length)+' tệp · '+(current.status||'Đang lưu hàng đợi…')+' '+current.file.name),ready.length&&('Đã đọc xong '+ready.length+' tệp'),jobs.some(j=>j.temp)&&'Chưa lưu được hàng đợi. Hãy giữ tab này mở.'].filter(Boolean).join(' · ')
 const b=strip.lastChild
 b.hidden=!ready.length;b.style.display=b.hidden?'none':'inline-flex'
 b.textContent='Kiểm tra ('+ready.length+')'
 b.onclick=()=>reviewJob(ready[0])
}
async function processJobs(){
 if(running)return
 running=true
 try{
  for(let j;j=jobs.find(x=>!x.result);){
   await j.saved
   if(j.cancelled)continue
   const progress=m=>{j.status=m;showJobs()}
   progress('Đang đọc')
   const result=await readIncoming(j.file,progress,()=>!j.cancelled).catch(()=>({text:'',note:'Lỗi đọc tệp. Vui lòng nhập thủ công.'}))
   if(j.cancelled)continue
   j.temp=!await putFile(j.key,{file:j.file,result}).catch(()=>false)
   if(j.cancelled){removeFile(j.key);continue}
   j.result=result
   showJobs()
  }
 }finally{running=false}
}
const restored=(async()=>{
 const db=await dbPromise
 if(!db)return
 const keys=await new Promise((ok,fail)=>{
  const req=db.transaction('files').objectStore('files').getAllKeys(IDBKeyRange.bound('pending:','pending:\uffff'))
  req.onsuccess=()=>ok(req.result);req.onerror=fail
 })
 for(const key of keys){
  const item=await getFile(key)
  if(item?.file)jobs.push({key,...item,result:item.result?.reader===13?item.result:null})
 }
})().catch(()=>toast('Không thể khôi phục hàng đợi.')).then(()=>{showJobs();processJobs()})
async function scanInbox(files){
 await restored
 for(const file of files){
  if(jobs.some(j=>j.file.name===file.name&&j.file.size===file.size&&j.file.lastModified===file.lastModified)){toast('Tệp đã có trong hàng đợi.');continue}
  const j={file,key:'pending:'+Date.now()+'-'+String(jobs.length).padStart(6,'0')+'-'+Math.random()}
  jobs.push(j)
  j.saved=putFile(j.key,{file}).catch(()=>false).then(ok=>{j.temp=!ok;showJobs()})
 }
 showJobs();processJobs()
}
function scanFields(result){
const job={result},{text}=result
const route=routing(text,job.result.header),base=parseIncoming(text)
base[0]=String(entries[0].length+1);base[5]=route.date;base[4]=route.number
const signed=job.result.header?.signer||(!job.result.header?signer(text):'')
if(route.agency)base[2]=route.agency
base[6]=base[6].replace(/\s+/g,' ')
base.push(route.destination,signed,route.receivedNo)
const drafts=[base,[base[1],route.reference,base[4],base[5],[base[3],base[6]].filter(Boolean).join(' – '),signed,route.recipients,'',base[12]]]
return {route,drafts,signed,base}
}
function reviewJob(job,prefill){
const f=job.file,{text,note}=job.result,files=jobs
const {route,drafts,signed,base}=scanFields(job.result)
const indices=[ [1,4,5,6,12,13,14],[0,2,3,4,8,6,5] ]
if(prefill){
 const {book,manual}=prefill
 manual.forEach((v,i)=>{
  if(!v)return
  drafts[book][i]=v
  const pos=indices[book].indexOf(i)
  if(pos>=0)drafts[1-book][indices[1-book][pos]]=v
 })
}
const hint=(route.book===0&&!route.addressed?'Chưa tìm thấy Sở Nông nghiệp và Môi trường trong phần Kính gửi. Kiểm tra nơi nhận và bảng lưu. ':'')+(!signed?"Chưa đọc rõ người ký. ":"")+(route.book===null?'Chưa rõ cơ quan. Hãy chọn bảng lưu. ':!job.result.header?'Phân loại theo phần đầu văn bản. ':'')+(!route.date?'Chưa xác định ngày văn bản. ':'')
function draw(k){
const reason=k===route.book?(k?'Sở Nông nghiệp và Môi trường ban hành.':route.addressed?'Sở Nông nghiệp và Môi trường có tên trong phần Kính gửi.':''):''
const row=drafts[k],longFields=k?[4,6,8]:[6,10,12,13]
modal('<div class="drawer-head"><div><h2>Kiểm tra văn bản</h2><small>'+esc(f.name)+' · Còn '+(files.length-1)+' tệp</small></div>'+closeBtn+'</div><div class="drawer-body"><div class="field"><label for="route">Bảng lưu công văn</label><select id="route"><option value="0">Công văn đến</option><option value="1">Công văn đi</option></select></div><div class="callout">'+esc(reason)+' '+esc(hint)+' '+esc(note)+' '+(base[9]&&/trước\s+ngày/i.test(text)?'Văn bản yêu cầu gửi trước ngày '+esc(base[9])+'. Hãy kiểm tra hạn xử lý.':'')+' Mục chưa rõ để trống.</div><details style="margin:16px 0"><summary>Đối chiếu văn bản đã đọc</summary><strong>Kính gửi</strong><div style="white-space:pre-wrap">'+esc(route.recipients||'Chưa đọc được')+'</div><pre style="white-space:pre-wrap;max-height:260px;overflow:auto;font:inherit">'+esc(text)+'</pre></details><div class="form-grid">'+books[k][1].map((l,i)=>field(l,'in'+i,row[i],longFields.includes(i)?'textarea':'text',longFields.includes(i))).join('')+'</div><p id="scanError" role="alert" style="color:var(--red)"></p></div><div class="drawer-foot">'+('<button class="btn btn-danger" id="skipFile">Xóa khỏi hàng đợi</button>')+'<button class="btn btn-primary" id="saveInbox">Lưu vào '+labels[k]+'</button></div>',true)
const select=$('#route')
select.value=String(k)
$('#f-in'+(k?0:1)).placeholder='Nhập theo phân công xử lý'
$('#f-in'+(k?1:15)).placeholder=k?'Số văn bản được trả lời, nếu có':'Nhập khi có số đến của văn thư'
select.onchange=()=>{
 drafts[k]=row.map((_,i)=>$('#f-in'+i).value)
 indices[k].forEach((n,i)=>{if(row[n]!==drafts[k][n])drafts[1-k][indices[1-k][i]]=drafts[k][n]})
 draw(+select.value)
}
const next=(saved=true)=>{jobs.splice(jobs.indexOf(job),1);removeFile(job.key);showJobs();closeModal();if(saved){bk=k;go('kpi')}}
if($('#skipFile'))$('#skipFile').onclick=()=>{if(confirm('Bỏ tệp này khỏi hàng đợi?'))next(false)}
$('#saveInbox').onclick=async function(){
let r=row.map((_,i)=>$('#f-in'+i).value.trim()),msg=$('#scanError')
function warn(t){msg.textContent=t;msg.scrollIntoView({block:'nearest'})}
const num=k?2:4,dt=k?3:5,title=k?4:6
if(r[dt]&&!vnDate(r[dt]))return warn('Kiểm tra ngày văn bản (dd/mm/yyyy).')
if(r[dt])r[dt]=vnDate(r[dt])
if(!r[title]&&!r[num])return warn('Cần nhập trích yếu hoặc số văn bản.')
if(r[num]&&entries[k].some(x=>x[num]===r[num]&&x[dt]===r[dt]&&(k||x[2]===r[2])))return warn('Đã có công văn cùng số, ngày và đơn vị ban hành. Hãy kiểm tra bảng KPI.')
this.disabled=true;select.disabled=true
let id=(k?'out-':'in-')+Date.now(),key=id+'-0',stored=await putFile(key,f).catch(()=>false)
if(!msg.isConnected){if(stored)removeFile(key);return}
let iso=v=>vnDate(v).split('/').reverse().join('-')
let rec=k?{id,title:r[4]||r[2],number:r[2],agency:r[6],deadline:"",received:localDate(),summary:r[4],category:"Khác",status:"Hoàn thành",completed:iso(r[3]),draft:"",files:[{key:stored?key:"",name:f.name,size:f.size}]}:{id,title:r[6]||r[4],number:r[4],agency:r[2],deadline:iso(r[9]),received:localDate(),summary:r[6],category:'Khác',status:/^(đã )?hoàn thành$/i.test(r[11])?'Hoàn thành':/^đang xử lý$/i.test(r[11])?'Đang xử lý':'Chưa xử lý',completed:'',draft:'',files:[{key:stored?key:'',name:f.name,size:f.size}]}
if(stored&&/\.pdf$/i.test(f.name))r.push({key,name:f.name})
let revised=entries.map((list,i)=>i===k?[...list,r]:list)
try{localStorage.setItem('so.kpi.2',JSON.stringify(revised));localStorage.setItem('smartoffice.records.v1',JSON.stringify([rec,...data]))}catch{this.disabled=false;select.disabled=false;try{localStorage.setItem('so.kpi.2',JSON.stringify(entries))}catch{}return warn('Bộ nhớ trình duyệt không đủ. Hãy kiểm tra trước khi lưu lại.')}
entries=revised;data.unshift(rec);next();toast(stored?'Đã lưu công văn và tệp gốc.':'Đã lưu thông tin, không lưu được tệp gốc.')
}
}

draw(route.book??prefill?.book??0)
}
$('#manageJobs').onclick=function listJobs(){
 const snapshot=jobs.slice()
 modal('<div class="dialog-head"><h2>Hàng đợi quét</h2>'+closeBtn+'</div><div class="dialog-body">'+snapshot.map((j,i)=>'<div class="file-row"><div class="file-name" style="overflow-wrap:anywhere">'+esc(j.file.name)+'</div>'+btn('Xóa','trash','btn-sm btn-danger','data-drop-job="'+i+'"')+'</div>').join('')+'</div>')
 document.querySelectorAll('[data-drop-job]').forEach(b=>b.onclick=()=>{
  const j=snapshot[+b.dataset.dropJob],i=jobs.indexOf(j)
  if(i<0||!confirm('Xóa “'+j.file.name+'” khỏi hàng đợi?'))return
  j.cancelled=true;jobs.splice(i,1);removeFile(j.key);showJobs()
  if(jobs.length)listJobs();else closeModal()
 })
}
