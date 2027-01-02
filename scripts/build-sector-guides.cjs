/* Run from the repository: node scripts/build-sector-guides.cjs
 * Regenerates crawlable HTML sector guides and the sector hub from catalogue data.
 * Does not change the catalogue, sitemap or search settings.
 */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const origin='https://www.rotafirma.com';
const source=fs.readFileSync(path.join(root,'index.html'),'utf8');
const records=JSON.parse(fs.readFileSync(path.join(root,'firms.json'),'utf8'));
const get=(start,end)=>{
 const from=source.indexOf(start);
 const to=source.indexOf(end,from+start.length);
 if(from<0||to<0)throw Error('Catalog rules changed; check sector and province rules.');
 return source.slice(from,to);
};
// Use the exact Turkish category, name and province rules already used by the app.
const rules=vm.runInNewContext([
 'const lang="tr";',
 get('function sectorKeyOf(f){','function sectorOf(f){'),
 get('function additionalSectorOf(f,language=lang){','function matchesSector(f,sector){'),
 get('function foldSearch(value){','function populateProvinces(){'),
 get('const DOTLESS_COMPANY_WORDS=','let selectedSearchFirm=null;'),
 '({sectorKeyOf,additionalSectorOf,provinceOf,companyDisplayName,foldSearch});'
].join('\n'),{URL},{timeout:1000});
const e=s=>String(s??'').replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
const outgoing=s=>{
 try{
 const u=new URL(String(s||'').trim());
 if(u.protocol==='https:'&&!u.username&&!u.password&&/^([a-z\d-]+\.)+[a-z\d-]+$/i.test(u.hostname)&&!u.hostname.endsWith('.local')&&u.hostname!=='www.rotafirma.com')return u;
 }catch{}
 return null;
};
const telephone=s=>{
 const value=String(s||'').trim(), number=value.replace(/[^+\d]/g,'');
 return /^[+]?\d{10,15}$/.test(number)&&!/[\/;,]/.test(value)?{value,href:'tel:'+number}:null;
};
const collator=new Intl.Collator('tr-TR',{sensitivity:'base',numeric:true});
const guides=[
 {
  slug:'endustriyel-mutfak',key:'industrialKitchen',name:'Endüstriyel Mutfak',
  title:'Endüstriyel Mutfak Ekipmanları Tedarikçileri',
  description:'Türkiye’deki endüstriyel mutfak firmalarını illere göre bulun. Pişirme, soğutma, paslanmaz ekipman ve mutfak projeleri için firmalara doğrudan ulaşın.',
  intro:'Otel, restoran, kafe ve toplu yemek mutfağı için ekipman firmalarını inceleyin. Üreticileri, ekipman tedarikçilerini ve proje firmalarını illere göre filtreleyip doğrudan görüşün.',
  examples:[
   ['Öztiryakiler','Pişirme, soğutma ve paslanmaz ekipman'],
   ['Termokrom','Paslanmaz imalat, mutfak projelendirme ve soğutma'],
   ['Atn Endüstriyel Mutfak','Endüstriyel ekipman ve ticari soğutma'],
   ['Nasyonel Endüstriyel Mutfak','Endüstriyel mutfak uygulamaları']
  ],
  steps:[
   ['İhtiyacı ölçün','Menüyü, en yoğun saatte çıkacak porsiyon sayısını ve mutfak planını paylaşın. Elektrik, gaz, su ve havalandırma koşullarını belirterek ekipman ölçülerini teyit edin.'],
   ['Teklifleri aynı kapsamda isteyin','Ekipman listesinde marka ve model ayrı yazılsın. Nakliye, montaj, devreye alma ve eğitim kalemlerini ekipman fiyatından ayrı isteyin.'],
   ['Servis ve teslimatı kontrol edin','Şehrinizde servis ve yedek parça durumunu, garanti kapsamını ve teslim takvimini firmadan yazılı olarak alın.']
  ]
 },
 {
  slug:'mobilya',key:'furniture',name:'Mobilya ve Dekorasyon',
  title:'Mobilya Üreticileri ve Tedarikçileri',
  description:'Türkiye’deki mobilya üreticilerini, tedarikçilerini ve atölyeleri illere göre inceleyin. Otel, restoran, ofis ve özel ölçü mobilya için doğrudan iletişim kurun.',
  intro:'Otel ve restoran mobilyasından ofis, ev ve özel ölçü işlerine kadar katalogdaki üreticileri, atölyeleri ve tedarikçileri bulun. Firmaları illere göre karşılaştırıp doğrudan iletişime geçin.',
  examples:[
   ['Caris Design','Otel, restoran ve kafe için sandalye, masa ve sedir'],
   ['Alite Koltuk','Koltuk ve oturma grupları'],
   ['Ellda Mobilya','Salon ve köşe takımları, baza ve yatak'],
   ['Bartın Mobilya Servisi','Mutfak mobilyası ve uygulama örnekleri']
  ],
  steps:[
   ['Ölçü ve adedi netleştirin','Mekân planını, ürün ölçülerini, adetleri ve kullanım yoğunluğunu gönderin. Özel ölçü, seri üretim ve hazır ürün tekliflerini ayrı isteyin.'],
   ['Malzeme ve numuneyi karşılaştırın','Ahşap veya pano türünü, kumaş kodunu, metal yüzeyi ve renkleri yazılı teyit edin. Büyük siparişte numune ya da ilk ürün onayı isteyin.'],
   ['Teslim kapsamını konuşun','Üretim süresi, paketleme, katlara taşıma ve montajın fiyata dahil olup olmadığını kontrol edin. Önceki benzer projelerden fotoğraf isteyin.']
  ]
 }
];
guides.push(...require('./sector-guide-topics.cjs'));
if(guides.length!==18||new Set(guides.map(x=>x.slug)).size!==guides.length||new Set(guides.map(x=>x.key)).size!==guides.length)throw Error('Unexpected sector count');
function guideDistrict(guide,f,province){
 if(guide.key==="carRental")return f.district;
 if(guide.key!=="furniture"||province!=="Bursa")return null;
 // Only use explicit districts or an exact district/province address ending.
 // A road, neighbourhood or industrial estate name alone is not conclusive.
 const explicit=String(f.district??'').trim().toLocaleLowerCase('tr-TR');
 if(explicit)return explicit==='inegöl'?'İnegöl':null;
 const address=String(f.location??'').trim().toLocaleLowerCase('tr-TR');
 return /(?:^|[^\p{L}\p{N}])inegöl\s*[,/]\s*bursa(?:\s*[,/]\s*türkiye)?$/u.test(address)?'İnegöl':null;
}
function firmList(guide){
 const seen=new Set(), firms=[];
 for(const f of records){
  const primary=rules.sectorKeyOf(f);
  if(primary!==guide.key&&rules.additionalSectorOf(f)!==guide.name)continue;
  const name=rules.companyDisplayName(f),province=rules.provinceOf(f),site=outgoing(f.website),phone=telephone(f.phone);
  if(!name||!province||!site)continue;
  const key=site.hostname.toLowerCase().replace(/^www\./,'')+'|'+rules.foldSearch(name);
  if(seen.has(key))continue;
  seen.add(key);
  firms.push({name,province,site,phone,district:guideDistrict(guide,f,province)});
 }
 return firms.sort((a,b)=>collator.compare(a.province,b.province)||collator.compare(a.name,b.name));
}
function make(guide,others){
 const searchLocation=guide.key==="carRental"||guide.key==="furniture";
 const url=origin+'/sektorler/'+guide.slug+'/';
 const firms=firmList(guide);
 if(firms.length<(guide.key==='carRental'?1:guide.key==='informationTechnology'?10:25))throw Error('Review source coverage for '+guide.slug);
 const provinces=[...new Set(firms.map(f=>f.province))];
 const selected=guide.examples.map(([name,text])=>{
  const f=firms.find(x=>rules.foldSearch(x.name)===rules.foldSearch(name));
  return f&&{...f,text};
 }).filter(Boolean);
 if(guide.examples.length&&selected.length<3)throw Error('Review the featured examples for '+guide.slug);
 const breadcrumbs={
  '@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
   {'@type':'ListItem',position:1,name:'RotaFirma Kataloğu',item:origin+'/'},
   {'@type':'ListItem',position:2,name:'Sektör Rehberleri',item:origin+'/sektorler/'},
   {'@type':'ListItem',position:3,name:guide.name,item:url}
  ]
 };
 const cards=selected.map(f=>`<article><p class="province">${e(f.province)}</p><h3><a href="${e(f.site.href)}" rel="noopener noreferrer">${e(f.name)}</a></h3><p>${e(f.text)}</p></article>`).join('\n');
 const list=firms.map(f=>`<li data-province="${e(f.province)}"><span class="company-name">${e(f.name)}</span><span class="company-province">${e(f.district?[f.district,f.province].join(" · "):f.province)}</span><div class="company-actions"><a href="${e(f.site.href)}" aria-label="${e(f.name)} web sitesi" rel="noopener noreferrer">Web sitesi <span aria-hidden="true">↗</span></a>${f.phone?`<a href="${e(f.phone.href)}" aria-label="${e(f.name)}: ${e(f.phone.value)}">Ara</a>`:''}</div></li>`).join('\n');
 const checklist=guide.steps.map(([title,body])=>`<li><h3>${e(title)}</h3><p>${e(body)}</p></li>`).join('\n');
 return {
  url, n:firms.length, provinces:provinces.length,
  html:`<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(guide.title)} | RotaFirma</title>
<meta name="description" content="${e(guide.description)}">
<meta name="theme-color" content="#102641">
<link rel="canonical" href="${e(url)}">
<link rel="icon" href="../../bridgeturkey-rota-192.png">
<link rel="stylesheet" href="../rehber.css">
<meta property="og:type" content="website">
<meta property="og:site_name" content="RotaFirma">
<meta property="og:title" content="${e(guide.title)} | RotaFirma">
<meta property="og:description" content="${e(guide.description)}">
<meta property="og:url" content="${e(url)}">
<meta property="og:locale" content="tr_TR">
<script type="application/ld+json">${JSON.stringify(breadcrumbs).replace(/</g,'\\u003c')}</script>
</head>
<body>
<a class="skip" href="#firmalar">Firma listesine geç</a>
<header class="site-head"><div class="wrap head-inner"><a class="brand" href="../../"><img src="../../rota-full.webp" width="34" height="40" alt=""><strong>Rota<span>Firma</span></strong></a><a class="back" href="../../">Kataloğa dön</a></div></header>
<main class="wrap">
<nav class="crumb" aria-label="Sayfa konumu"><a href="../../">Katalog</a><span aria-hidden="true">/</span><a href="../">Sektör Rehberleri</a><span aria-hidden="true">/</span><span aria-current="page">${e(guide.name)}</span></nav>
<section class="hero" aria-labelledby="heading">
 <div><p class="eyebrow">Sektör Rehberi</p><h1 id="heading">${e(guide.title)}</h1><p class="intro">${e(guide.intro)}</p><div class="hero-actions"><a class="primary" href="#firmalar">Firmaları incele</a><a class="secondary" href="../../?sektor=${e(guide.slug)}#firms-section">Katalogda filtreli aç</a></div></div>
 <div class="coverage"><span><b>${firms.length}</b> firma</span><span><b>${provinces.length}</b> il</span><small>RotaFirma katalog kayıtları</small></div>
</section>
${cards?`<section class="guide-examples" aria-labelledby="ornekler">
 <div class="section-head"><h2 id="ornekler">Katalogdan firma örnekleri</h2><p>Farklı ürün ve hizmetlere bakmak için başlangıç noktaları; sponsorlu sıralama değildir.</p></div>
 <div class="examples-grid">${cards}</div>
</section>`:''}
<section id="firmalar" class="firm-section" aria-labelledby="firmalar-baslik">
 <div class="section-head"><h2 id="firmalar-baslik">${searchLocation ? "Firmaları il ve ilçeye göre bulun" : "Firmaları illere göre bulun"}</h2><p>Liste il ve firma adına göre alfabetik. Firmanın kendi sitesinden ürünleri ve iletişim bilgilerini doğrulayabilirsiniz.</p></div>
 <div id="guide-controls" class="guide-controls" hidden>
  <label>${searchLocation ? "Firma, il veya ilçe ara" : "Firma veya il ara"}<input id="guide-search" type="search" placeholder="${searchLocation ? "Firma adı, il ya da ilçe…" : "Firma adı ya da il…"}" autocomplete="off"></label>
  <label>İl<select id="guide-province"><option value="">Tüm iller</option>${provinces.map(p=>`<option>${e(p)}</option>`).join('')}</select></label>
 </div>
 <p id="guide-status" class="result-count" role="status">${firms.length} firma</p>
 <p id="guide-empty" hidden>Eşleşen firma bulunamadı. İl veya arama sözcüğünü değiştirin.</p>
 <ul id="guide-companies" class="company-list" aria-label="${e(guide.name)} firmaları"${searchLocation ? " data-search-location" : ""}>${list}</ul>
</section>
<section class="checklist" aria-labelledby="teklif">
 <div class="section-head"><h2 id="teklif">Teklif almadan önce</h2><p>Firmalardan karşılaştırılabilir teklifler almak için üç adım.</p></div>
 <ol>${checklist}</ol>
</section>
</main>
<footer><div class="wrap footer-inner"><p>RotaFirma, Türkiye’deki firmaları alıcılarla buluşturan bir firma rehberidir. Satış ya da teklif koşullarını doğrudan ilgili firmayla görüşün.</p><nav aria-label="Diğer bağlantılar"><a href="../../">Tüm firma kataloğu</a><a href="../">Tüm sektör rehberleri</a>${others.map(g=>`<a href="../${e(g.slug)}/">${e(g.name)} rehberi</a>`).join('')}</nav></div></footer>
<script defer src="../rehber.js${searchLocation ? "?v=ilce-1" : ""}"></script>
</body>
</html>
`
 };
}
const neighbors={
 'endustriyel-mutfak':['mobilya','gida-icecek','aydinlatma-elektrik'],
 mobilya:['mimarlik-muhendislik','tente-dis-mekan','aydinlatma-elektrik'],
 'bilisim-teknoloji':['elektronik-ev-aletleri','reklam-tabela','makine-sanayi'],
 'aydinlatma-elektrik':['elektronik-ev-aletleri','insaat-yapi','mimarlik-muhendislik'],
 'elektronik-ev-aletleri':['aydinlatma-elektrik','makine-sanayi','plastik-ev-gerecleri'],
 'gida-icecek':['endustriyel-mutfak','lojistik-gumrukleme','plastik-ev-gerecleri'],
 'insaat-yapi':['kapi','mimarlik-muhendislik','aydinlatma-elektrik'],
 kapi:['insaat-yapi','mobilya','mimarlik-muhendislik'],
 'lojistik-gumrukleme':['otomotiv-ulasim','makine-sanayi','gida-icecek'],
 'makine-sanayi':['aydinlatma-elektrik','plastik-ev-gerecleri','lojistik-gumrukleme'],
 'mimarlik-muhendislik':['insaat-yapi','mobilya','tente-dis-mekan'],
 'arac-kiralama':['otomotiv-ulasim','lojistik-gumrukleme','makine-sanayi'],
 'otomotiv-ulasim':['lojistik-gumrukleme','makine-sanayi','elektronik-ev-aletleri'],
 'plastik-ev-gerecleri':['makine-sanayi','gida-icecek','lojistik-gumrukleme'],
 'reklam-tabela':['aydinlatma-elektrik','mimarlik-muhendislik','tekstil-giyim'],
 'saglik-medikal':['lojistik-gumrukleme','elektronik-ev-aletleri','tekstil-giyim'],
 'tekstil-giyim':['makine-sanayi','reklam-tabela','mobilya'],
 'tente-dis-mekan':['mimarlik-muhendislik','insaat-yapi','mobilya']
};
const totals=[];
for(const guide of guides){
 const related=neighbors[guide.slug].map(slug=>guides.find(g=>g.slug===slug));
 const result=make(guide,related);
 const dest=path.join(root,'sektorler',guide.slug,'index.html');
 fs.mkdirSync(path.dirname(dest),{recursive:true});
 fs.writeFileSync(dest,result.html);
 const entry={slug:guide.slug,key:guide.key,name:guide.name,desc:guide.short||guide.description,url:result.url,firms:result.n,provinces:result.provinces};
 totals.push(entry);
 console.log(JSON.stringify(entry));
}
totals.sort((a,b)=>collator.compare(a.name,b.name));
const dir=origin+'/sektorler/';
const hubSchema={'@context':'https://schema.org','@type':'CollectionPage',name:'Türkiye Sektör Rehberleri',url:dir,inLanguage:'tr'};
const profileDirectory=fs.existsSync(path.join(root,'firmalar','index.html'))||fs.existsSync(path.join(root,'firm-profiles.json'));
const hub=`<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Türkiye Sektör Rehberleri | RotaFirma</title>
<meta name="description" content="Türkiye'deki üreticileri, tedarikçileri ve hizmet firmalarını ${totals.length} sektör rehberinde keşfedin. Firmaları illere göre bulun ve doğrudan ulaşın.">
<meta name="theme-color" content="#102641">
<link rel="canonical" href="${dir}">
<link rel="icon" href="../bridgeturkey-rota-192.png">
<link rel="stylesheet" href="./rehber.css">
<meta property="og:type" content="website">
<meta property="og:site_name" content="RotaFirma">
<meta property="og:title" content="Türkiye Sektör Rehberleri | RotaFirma">
<meta property="og:description" content="${totals.length} sektörde üretici, tedarikçi ve hizmet firmalarını illere göre keşfedin.">
<meta property="og:url" content="${dir}">
<meta property="og:locale" content="tr_TR">
<script type="application/ld+json">${JSON.stringify(hubSchema)}</script>
</head>
<body>
<a class="skip" href="#sektorler">Sektör listesine geç</a>
<header class="site-head"><div class="wrap head-inner"><a class="brand" href="../"><img src="../rota-full.webp" width="34" height="40" alt=""><strong>Rota<span>Firma</span></strong></a><a class="back" href="../">Kataloğa dön</a></div></header>
<main class="wrap">
<nav class="crumb" aria-label="Sayfa konumu"><a href="../">Katalog</a><span aria-hidden="true">/</span><span aria-current="page">Sektör Rehberleri</span></nav>
<section class="hero" aria-labelledby="heading">
 <div><p class="eyebrow">RotaFirma Kataloğu</p><h1 id="heading">Türkiye Sektör Rehberleri</h1><p class="intro">Bir sektör seçin; üreticileri, tedarikçileri ve hizmet firmalarını illere göre inceleyin. Her rehberde firmaların bağlantıları ve teklif almadan önce sorabileceğiniz sektöre özel sorular var.</p><div class="hero-actions"><a class="primary" href="#sektorler">Sektörleri incele</a><a class="secondary" href="../">Tüm firma kataloğu</a>${profileDirectory?`<a class="secondary" href="/firmalar/">Firma isimleri rehberi</a>`:''}</div></div>
 <div class="coverage"><span><b>${totals.length}</b> sektör</span><small>RotaFirma katalog kayıtları</small></div>
</section>
<section id="sektorler" class="firm-section" aria-labelledby="sektor-baslik">
 <div class="section-head"><h2 id="sektor-baslik">Tüm sektörler</h2><p>Rehberler alfabetik sıralıdır. Firma ve il sayısı rehberde yer alan kayıtları gösterir.</p></div>
 <ul class="sector-index">${totals.map(g=>`<li><a href="./${e(g.slug)}/"><h3>${e(g.name)} <span aria-hidden="true">›</span></h3><p>${e(g.desc)}</p><small>${g.firms} firma · ${g.provinces} il</small></a></li>`).join('\n')}</ul>
</section>
</main>
<footer><div class="wrap footer-inner"><p>RotaFirma, Türkiye’deki firmaları alıcılarla buluşturan bir firma rehberidir. Firma ve ürün bilgilerini ilgili işletmeden doğrulayın.</p><nav aria-label="Diğer bağlantılar"><a href="../">Tüm firma kataloğu</a></nav></div></footer>
</body>
</html>
`;
fs.writeFileSync(path.join(root,'sektorler','index.html'),hub);
