const books=[["CV ĐẾN", ["STT", "NGƯỜI CHỦ TRÌ XỬ LÝ", "ĐƠN VỊ BAN HÀNH", "LOẠI VĂN BẢN", "SỐ VÀ KÝ HIỆU", "NGÀY VĂN BẢN", "TRÍCH YẾU NỘI DUNG NHIỆM VỤ", "NGÀY GIAO XL", "LÃNH ĐẠO GIAO", "THỜI HẠN HOÀN THÀNH", "KẾT QUẢ THỰC HIỆN", "TÌNH TRẠNG", "GHI CHÚ"]], ["CV ĐI", ["Người chủ trì", "Số Công văn đến", "Số và ký hiệu", "Ngày tháng năm của văn bản", "Tên loại và trích yếu nội dung", "Người ký", "Nơi nhận văn bản", "Đơn vị hoặc người nhận bản lưu", "Ghi chú"]]];
let bk=0,entries=[[],[]];
try{const saved=JSON.parse(localStorage.getItem('so.kpi.2')),old=JSON.parse(localStorage.getItem('so.kpi.9'));if(saved?.length===2)entries=saved;else if(old?.length===9)entries=[old[2],old[1]]}catch{}
books[0][1].push('NƠI NHẬN VĂN BẢN','NGƯỜI KÝ','SỐ ĐẾN (VĂN THƯ)')
for(const row of entries[0]){
 if(row.length===13||row[13]?.key)row.splice(13,0,'','')
 if(row.length===15||row[15]?.key)row.splice(15,0,'')
}
const labels=['Công văn đến','Công văn đi'];
function kpi(){
let cols=books[bk][1];
return pageHead('Bảng KPI','Phòng Đo đạc, Bản đồ và Viễn thám',btn('Quét công văn','upload','','data-upload')+btn('Xuất Excel 2 bảng','download','','data-registers')+btn('Thêm dòng','plus','btn-primary','data-entry="-1"'))+
'<div class="books">'+labels.map((l,i)=>'<button class="'+(bk===i?'chosen':'')+'" data-book="'+i+'">'+esc(l)+'<small>'+entries[i].length+'</small></button>').join('')+'</div><section class="card"><div class="section-heading"><h2>'+labels[bk]+'</h2><div class="search-box">'+icon('search')+'<input id="bookSearch" placeholder="Tìm trong bảng"></div></div><div class="table-wrap"><table class="ledger"><thead><tr>'+cols.map((c,i)=>'<th>'+esc(c)+'</th>'+(i===(bk?4:6)?'<th>Bản gốc</th>':'')).join('')+'<th class="erase-cell">Thao tác</th></tr></thead><tbody>'+entries[bk].map((row,j)=>'<tr data-entry="'+j+'">'+cols.map((_,i)=>'<td>'+esc(row[i])+'</td>'+(i===(bk?4:6)?pdfCell(row,j):'')).join('')+'<td class="erase-cell">'+eraseButton(j)+'</td></tr>').join('')+'</tbody></table></div>'+(entries[bk].length?'':'<div class="empty">Chưa có dữ liệu. '+btn('Thêm dòng đầu tiên','plus','btn-ghost','data-entry="-1"')+'</div>')+'</section>'
}
document.addEventListener('input',e=>{if(e.target.id==='bookSearch')document.querySelectorAll('.ledger tbody tr').forEach(tr=>tr.hidden=!tr.textContent.toLowerCase().includes(e.target.value.toLowerCase()))})
document.addEventListener('click',async e=>{
let erase=e.target.closest('[data-erase-row]');if(erase){confirmEraseRow(+erase.dataset.eraseRow);return}
let pdf=e.target.closest('[data-pdf]');
if(pdf){let j=+pdf.dataset.pdf,r=entries[bk][j],ref=attachment(r);if(ref)previewPdf(r,ref);else attachPdf(j);return}
let el=e.target.closest('[data-book],[data-entry],[data-commit],[data-registers]');if(!el)return;
let d=el.dataset,cols=books[bk][1],rows=entries[bk];
if('book'in d){bk=+d.book;render();enterScreen()}
if('entry'in d){
let j=+d.entry;
modal('<div class="drawer-head"><h2>'+labels[bk]+'</h2>'+closeBtn+'</div><div class="drawer-body form-grid"><label class="field span-all">Chọn PDF để tự điền thông tin<input type="file" id="rowPDF" accept=".pdf"></label><div class="span-all"><button type="button" class="btn btn-sm" id="readRow">Quét lại PDF</button> <span role="status" id="rowMessage"></span></div>'+cols.map((c,i)=>field(c,'k'+i,rows[j]?.[i]??(i===0&&['TT','STT'].includes(c)?rows.length+1:''),/trích yếu|nội dung|ghi chú|hành vi/i.test(c)?'textarea':'text',/trích yếu|nội dung|ghi chú|hành vi/i.test(c))).join('')+'</div><div class="drawer-foot">'+(j>=0?eraseButton(j):'')+btn('Lưu dòng','check','btn-primary','data-commit="'+j+'"')+'</div>',true)
enableRowScan(j,rows[j]&&attachment(rows[j]),false)}
if('commit'in d){
let row=cols.map((_,i)=>$('#f-k'+i).value.trim());if(!row.slice(['TT','STT'].includes(cols[0])?1:0).some(Boolean))return toast('Cần nhập nội dung công việc.');
let f=$('#rowPDF').files[0],ref=rows[+d.commit]&&attachment(rows[+d.commit]);
if(f){el.disabled=true;ref=await storePdf(f);el.disabled=false;if(!ref||!el.isConnected)return}
if(ref)row.push(ref);else if(rows[+d.commit]?.[cols.length]?.detached)row.push({detached:true});
let next=entries.map(a=>a.slice());next[bk][+d.commit<0?rows.length:+d.commit]=row;
try{localStorage.setItem('so.kpi.2',JSON.stringify(next))}catch{return toast('Không thể lưu. Hãy kiểm tra bộ nhớ trình duyệt.')}
entries=next;closeModal();toast('Đã lưu dòng KPI.')}
if('registers'in d)exportRegisters()
})
function exportRegisters(){
const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships',main=ns+'spreadsheetml/2006/main',typ='application/vnd.openxmlformats-officedocument.spreadsheetml.',files={};
let sheets='',relations='',types='';
books.forEach(([name,c],i)=>{
let n=i+1,part='worksheets/sheet'+n+'.xml';
sheets+='<sheet name="'+xml(name)+'" sheetId="'+n+'" r:id="rId'+n+'"/>';
relations+='<Relationship Id="rId'+n+'" Type="'+rel+'/worksheet" Target="'+part+'"/>';
types+='<Override PartName="/xl/'+part+'" ContentType="'+typ+'worksheet+xml"/>';
let headers=[c],merge='';
files['xl/'+part]=declaration+'<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="'+headers.length+'" topLeftCell="A'+(headers.length+1)+'" state="frozen"/></sheetView></sheetViews><cols>'+c.map((l,k)=>'<col min="'+(k+1)+'" max="'+(k+1)+'" width="'+Math.max(14,Math.min(55,l.length+9))+'" customWidth="1"/>').join('')+'</cols><sheetData>'+headers.concat(entries[i]).map((row,j)=>'<row r="'+(j+1)+'">'+row.slice(0,c.length).map((v,k)=>'<c r="'+String.fromCharCode(65+k)+(j+1)+'" t="inlineStr"><is><t>'+xml(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData>'+merge+'</worksheet>'
});
const wrap=x=>declaration+'<Relationships xmlns="'+ns+'package/2006/relationships">'+x+'</Relationships>';
files['_rels/.rels']=wrap('<Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/>');
files['xl/_rels/workbook.xml.rels']=wrap(relations);
files['xl/workbook.xml']=declaration+'<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets>'+sheets+'</sheets></workbook>';
files['[Content_Types].xml']=declaration+'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+typ+'sheet.main+xml"/>'+types+'</Types>';
download(zip(files,typ+'sheet'),'KPI_'+localDate()+'.xlsx')
}
function attachment(row){
 const explicit=row[books[bk][1].length]
 if(explicit?.detached)return null
 if(explicit?.key)return explicit
 if(bk||!row[4])return null
 const match=data.filter(t=>t.number===row[4]&&t.agency===row[2]&&t.summary===row[6])
 if(match.length===1)return match[0].files?.find(f=>f.key&&/\.pdf$/i.test(f.name))
}
function pdfCell(row,j){
 const ref=attachment(row)
 return '<td class="pdfcell">'+btn(ref?'Xem PDF':'Gắn PDF',ref?'file':'upload','btn-sm '+(ref?'viewpdf':''),'data-pdf="'+j+'"')+'</td>'
}
async function storePdf(f){
 if(!(await f.slice(0,1024).text()).includes('%PDF-')){alert('Tệp không phải PDF hợp lệ.');return}
 const key='pdf-'+crypto.randomUUID()
 if(!await putFile(key,f).catch(()=>false)){alert('Không thể lưu tệp trên trình duyệt.');return}
 return {key,name:f.name}
}
function attachPdf(j){
 const book=bk,row=entries[book][j],pick=document.createElement('input')
 pick.type='file';pick.accept='.pdf'
 pick.onchange=async()=>{
 const f=pick.files[0];if(!f)return
 let ref=await storePdf(f);if(!ref)return
 if(entries[book][j]!==row)return
 let copy=entries.map(a=>a.slice());copy[book][j]=[...row.slice(0,books[book][1].length),ref]
 try{localStorage.setItem('so.kpi.2',JSON.stringify(copy))}catch{return toast('Không lưu được liên kết PDF.')}
 entries=copy;render();toast('Đã gắn PDF vào công văn.')
 if(book===bk&&!$('dialog')&&$('.ledger')){
  const trigger=document.querySelector('tr[data-entry="'+j+'"]')
  trigger?.click()
  $('#readRow')?.click()
 }
 }
 pick.click()
}
async function previewPdf(row,ref){
 const book=bk,j=entries[bk].indexOf(row)
 modal('<div class="drawer-head"><div><h2>'+esc(row[bk?2:4]||labels[bk])+'</h2><small>'+esc(ref.name)+'</small></div>'+closeBtn+'</div><div class="pdfgrid"><aside><h3>Trích yếu</h3><p>'+esc(row[bk?4:6]||'Chưa có trích yếu')+'</p><button class="btn btn-sm" id="saveOriginal" disabled>Tải PDF gốc</button><button class="btn btn-danger btn-sm" id="detachOriginal">Xóa PDF</button></aside><div id="pdfPages">Đang mở PDF…</div></div><div class="drawer-foot"><button id="prevPdf" class="btn btn-sm" disabled>Trang trước</button><span id="pagePdf"></span><button id="nextPdf" class="btn btn-sm" disabled>Trang sau</button><button id="zoomPdf" class="btn btn-sm">Phóng to</button></div>',true)
 const panel=$('dialog'),area=$('#pdfPages'),saveBtn=$('#saveOriginal')
 panel.classList.add('wide')
 $('#detachOriginal').onclick=()=>{
  if(entries[book][j]!==row||!confirm('Xóa PDF khỏi dòng này? Giữ lại thông tin công văn và bản dùng chung trong hồ sơ.'))return
  const next=entries.map(a=>a.slice())
  next[book][j]=[...row.slice(0,books[book][1].length),{detached:true}]
  try{localStorage.setItem('so.kpi.2',JSON.stringify(next))}catch{toast('Không thể lưu thay đổi.');return}
  entries=next;clearUnusedFile(ref.key);closeModal();toast('Đã xóa PDF khỏi dòng.')
 }
 let pdf,num=1,zoom=false
 panel.addEventListener('close',()=>pdf?.destroy(),{once:true})
 try{
 const blob=await getFile(ref.key)
 if(!area.isConnected)return
 if(!blob){area.innerHTML='Không tìm thấy tệp trên trình duyệt này. <button class="btn" id="relink">Gắn lại PDF</button>';$('#relink').onclick=()=>{closeModal();attachPdf(j)};return}
 saveBtn.disabled=false;saveBtn.onclick=()=>download(blob,ref.name)
 const lib=await import('./pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',location.href).href
 pdf=await lib.getDocument({data:await blob.arrayBuffer(),isEvalSupported:false}).promise
 if(!area.isConnected){pdf.destroy();return}
 const prev=$('#prevPdf'),next=$('#nextPdf'),z=$('#zoomPdf'),counter=$('#pagePdf')
 async function paint(){
 prev.disabled=next.disabled=z.disabled=true
 try{
 const p=await pdf.getPage(num),v=p.getViewport({scale:1}),canvas=document.createElement('canvas'),viewport=p.getViewport({scale:Math.min(2400/Math.max(v.width,v.height),1800/v.width)})
 canvas.width=viewport.width;canvas.height=viewport.height;canvas.style.width=zoom?'180%':'100%'
 await p.render({canvasContext:canvas.getContext('2d'),viewport}).promise
 area.replaceChildren(canvas);area.scrollTo(0,0);counter.textContent=num+' / '+pdf.numPages;p.cleanup()
 }catch{area.textContent='Không hiển thị được trang này. Hãy tải PDF gốc.'}
 prev.disabled=num<=1;next.disabled=num>=pdf.numPages;z.disabled=false
 }
 prev.onclick=()=>{num--;paint()};next.onclick=()=>{num++;paint()};z.onclick=()=>{zoom=!zoom;z.textContent=zoom?'Thu nhỏ':'Phóng to';if(area.firstChild?.style)area.firstChild.style.width=zoom?'180%':'100%'}
 await paint()
 }catch{area.textContent='Không mở được bản xem trước. Hãy kiểm tra tệp gốc.'}
}

function enableRowScan(index,ref,auto){
 const book=bk,input=$('#rowPDF'),message=$('#rowMessage'),again=$('#readRow'),save=$('[data-commit]')
 const fields=books[book][1].map((_,i)=>$('#f-k'+i))
 const showHints=(inputs,k)=>{
  const hints=k?{0:'Nhập theo phân công xử lý',1:'Số văn bản được trả lời, nếu có',2:'Số và ký hiệu ở góc trên trái',3:'Ngày ban hành',5:'Họ tên dưới chữ ký'}:{1:'Nhập theo phân công xử lý',15:'Nhập khi có số đến của văn thư'}
  for(const [i,h] of Object.entries(hints))inputs[i].placeholder=h
 }
 showHints(fields,book)
 again.hidden=!ref
 const scan=async()=>{
  const selected=input.files[0]
  if(!selected&&!ref)return
  input.disabled=save.disabled=again.disabled=true
  message.textContent='Đang đọc PDF…'
  try{
   const blob=selected||await getFile(ref.key)
   if(!blob||!(await blob.slice(0,1024).text()).includes('%PDF-'))throw Error()
   const f=selected||new File([blob],ref.name,{type:'application/pdf'})
   const result=await readIncoming(f,m=>message.textContent=m,()=>input.isConnected)
   if(!input.isConnected)return
   const {drafts,route}=scanFields(result)
   const manual=fields.map(el=>el.value.trim())
   if(index<0){
    await restored
    if(!input.isConnected)return
    let job=jobs.find(j=>j.file.name===f.name&&j.file.size===f.size&&j.file.lastModified===f.lastModified)
    if(!job){
     job={file:f,result,key:'pending:'+Date.now()+'-'+crypto.randomUUID()}
     jobs.push(job)
     job.temp=!await putFile(job.key,{file:f,result}).catch(()=>false)
    }else if(!job.result){
     message.textContent='Tệp đang được quét ở hàng đợi. Mở Kiểm tra khi hoàn tất.'
     return
    }
    showJobs()
    if(input.isConnected)reviewJob(job,{book,manual})
    return
   }
   let count=0
   fields.forEach((el,i)=>{
    if(!el.value.trim()&&drafts[book][i]&&(book||i!==0)){el.value=drafts[book][i];count++}
   })
   message.textContent=(route.book!=null&&route.book!==book?'PDF có dấu hiệu thuộc bảng '+labels[route.book]+'. Hãy kiểm tra trước khi lưu. ':'')+
    (count?'Đã điền '+count+' ô trống. ':'Không có ô mới để điền. ')+result.note
  }catch{message.textContent='Không đọc được PDF. Vui lòng chọn lại tệp gốc.'}
  finally{input.disabled=save.disabled=again.disabled=false;again.hidden=!(ref||input.files.length)}
 }
 input.onchange=scan
 again.onclick=scan
 if(auto)scan()
}
function eraseButton(j){
 return btn('Xóa','trash','btn-sm btn-danger','data-erase-row="'+j+'" aria-label="Xóa dòng '+(j+1)+'"')
}
function confirmEraseRow(j){
 const book=bk,row=entries[book][j]
 if(!row)return
 const key=row[books[book][1].length]?.key
 const number=row[book?2:4],subject=row[book?4:6]
 const description=[number,subject].filter(Boolean).join(' · ')||'Dòng '+(j+1)
 const next=entries.map(a=>a.slice())
 next[book].splice(j,1)
 if(!book)next[0]=next[0].map((r,i)=>[String(i+1),...r.slice(1)])
 const orphan=key&&!data.some(t=>t.files?.some(f=>f.key===key))&&!next.some((a,i)=>a.some(r=>r[books[i][1].length]?.key===key))
 const query=$('#bookSearch')?.value
 modal('<div class="dialog-head"><h2>Xóa dòng công văn?</h2>'+closeBtn+'</div><div class="dialog-body"><strong>'+labels[book]+'</strong><p style="overflow-wrap:anywhere">'+esc(description)+'</p><p>Dòng này sẽ bị xóa khỏi bảng KPI và các lần xuất Excel sau. '+(orphan?'Bản PDF chỉ gắn với dòng này cũng sẽ bị xóa. ':'')+'Hồ sơ trong mục Quản lý hồ sơ vẫn được giữ lại.</p><p id="eraseError" role="alert"></p></div><div class="dialog-foot">'+btn('Hủy','close','','data-close')+btn('Xóa dòng','trash','btn-danger','id="eraseConfirm"')+'</div>')
 $('#eraseConfirm').onclick=()=>{
  if(entries[book][j]!==row)return closeModal()
  try{localStorage.setItem('so.kpi.2',JSON.stringify(next))}
  catch{$('#eraseError').textContent='Không lưu được thay đổi. Dòng vẫn được giữ lại.';return}
  entries=next
  if(orphan)removeFile(key).catch(()=>toast('Không xóa được bản PDF trên thiết bị.'))
  closeModal()
  const search=$('#bookSearch')
  if(search&&query){search.value=query;search.dispatchEvent(new Event('input',{bubbles:true}))}
  toast('Đã xóa dòng khỏi bảng '+labels[book]+'.')
 }
}
