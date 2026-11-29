(function(){
  var Q=typeof module!=='undefined'?require('./quote-state.js'):window.DHB_QUOTE;
  var OZ=31.1034768, K21=0.875, EVERY=5*60*1000, FC_REVIEWED="2026-11-11";
  var HBASE="https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@";
  var SERIES=null, M=null, HISTORY=null, liveSources=null, historyBusy=false;

  function $(i){return document.getElementById(i)||document.createElement('div')}
  function num(v){
    v=String(v==null?"":v).replace(/[٠-٩]/g,function(d){return "٠١٢٣٤٥٦٧٨٩".indexOf(d)}).replace(/٫/g,".").replace(/[٬,\s]/g,"");
    var n=parseFloat(v); return isFinite(n)?n:NaN;
  }
  function fmt(n,d){return Number.isFinite(n)?n.toLocaleString("en-US",{maximumFractionDigits:d||0,minimumFractionDigits:d||0}):"—"}
  function sg(v,d){if(!Number.isFinite(v))return "—";return (v>=0?"+":"−")+fmt(Math.abs(v),d==null?1:d)+"%"}
  function store(k,v){try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v);}catch(e){return null}}
  function tag(el,cls,txt){el.className="tag "+cls; el.textContent=txt}
  function iso(d){return d.toISOString().slice(0,10)}
  function addDays(d,n){var x=new Date(d.getTime()); x.setUTCDate(x.getUTCDate()+n); return x}
  function days(a,b){return Math.round((Date.parse(b)-Date.parse(a))/864e5)}
  function nextWeekday(a,b){var d=addDays(new Date(a+'T00:00:00Z'),1);while(d.getUTCDay()===0||d.getUTCDay()===6)d=addDays(d,1);return iso(d)===b;}
  function cairoDay(now=Date.now()){return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));}
  function freshQuote(q,age,now){const t=Date.parse(q&&q.sourceTime);return q&&q.status==='available'&&Number.isFinite(q.sell)&&q.sell>0&&Number.isFinite(t)&&now-t<=age&&t-now<=120000;}
  function todayPoint(s,now=Date.now()){
    const g=s&&s.gold,b=Q.reference(s,now),today=cairoDay(now);
    if(!freshQuote(g,300000,now)||cairoDay(Date.parse(g.sourceTime))!==today)return null;
    return {d:today,usd:g.sell,egp:b?g.sell*b.sell:null,fxDate:b?.quoteDate,fxSource:b?'CBE daily reference':null,sourceTime:g.sourceTime,provisional:true};
  }
  function withToday(history,s,now=Date.now()){
    const today=cairoDay(now),points=history.filter(p=>!p.provisional&&p.d<today).map(p=>({...p})),point=todayPoint(s,now);
    if(point)points.push(point);return points;
  }
  function readingLabels(history,s,now=Date.now()){
    const point=todayPoint(s,now),today=cairoDay(now),base=history&&history.filter(p=>!p.provisional&&p.d<today).at(-1);
    const time=point?new Date(point.sourceTime).toLocaleString('ar-EG-u-nu-latn',{timeZone:'Africa/Cairo',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',second:'2-digit'}):null;
    const day=d=>new Date(d+'T12:00:00Z').toLocaleDateString('ar-EG-u-nu-latn',{timeZone:'Africa/Cairo',day:'numeric',month:'long'});
    return {point,base,
      history:base?'اليومية حتى '+day(base.d):'القراءات اليومية',
      today:point?'مستوى اليوم • '+day(point.d):'قراءة اليوم غير متاحة',
      state:point?'قراءة خلال اليوم • '+time+' بتوقيت القاهرة • ليست إغلاقًا نهائيًا':'قراءة اليوم غير متاحة حاليًا؛ لن نضع تاريخ اليوم على سعر قديم.',
      basis:(base?'آخر مرجع يومي: '+fmt(base.usd,2)+' دولار ('+day(base.d)+'). ':'السجل اليومي غير متاح حاليًا. ')+(point?'آخر قراءة اليوم: '+fmt(point.usd,2)+' دولار، '+time+' بتوقيت القاهرة. الخط الأصفر المتقطع مستوى سعر واحد، وليس سجل حركة خلال اليوم.':'قراءة اليوم غير متاحة حاليًا؛ لا توجد نقطة حديثة على الرسم.')};
  }
  function k21(oz,usd){return oz*usd/OZ*K21}
  async function getJSON(u){var r=await fetch(u,{cache:"no-store"}); if(!r.ok) throw new Error(r.status); return r.json()}

  /* ===== البيانات اليومية ===== */
  async function dayPoint(date){
    var k="gd_"+date, c=store(k);
    if(c){ if(c==="x") return null; try{return JSON.parse(c)}catch(e){} }
    try{
      var r=await fetch(HBASE+date+"/v1/currencies/xau.json");
      if(r.status===404){ if(days(date,iso(new Date()))>3) store(k,"x"); return null; }
      if(!r.ok) return null;
      var j=await r.json(), p={d:date,usd:num(j.xau.usd),egp:num(j.xau.egp)};
      if(p.usd>0&&p.egp>0){store(k,JSON.stringify(p)); return p}
    }catch(e){}
    return null;
  }
  async function loadSeries(){
    var raw=await getJSON((window.DHB_DATA||'data/')+'history.json?t='+Date.now());
    var seen=new Set(),out=(raw.points||[]).filter(function(p){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(p.d)||!Number.isFinite(p.usd)||!Number.isFinite(p.egp)||p.usd<=0||p.egp<=0||p.d>=cairoDay()||seen.has(p.d))return false;
      seen.add(p.d);return true;
    });
    if($("historyQuality"))$("historyQuality").textContent='آخر قراءة: '+(raw.profile?.lastReferenceDate||'غير متاحة')+' • '+(raw.profile?.availableWeekdays||0)+' قراءة من '+(raw.profile?.expectedWeekdays||0)+' يوم عمل متوقع. '+(raw.profile?.missingWeekdays?.length?'توجد أيام ناقصة؛ التفاصيل في ملف البيانات.':'لا توجد أيام أسبوع ناقصة ضمن نافذة الجمع.')+' استبعاد السبت والأحد لا يثبت مطابقة تقويم التداول.';
    out.sort(function(a,b){return a.d<b.d?-1:1});
    // أيام التداول بس: من غير السبت والأحد، ومن غير قيم مكررة حرفيًا (عطلات)
    var tr=[];
    out.forEach(function(p){
      var wd=new Date(p.d+"T00:00:00Z").getUTCDay(); if(wd===0||wd===6) return;
      // Do not delete a trading date merely because its price equals the previous date.
      tr.push(p);
    });
    return tr;
  }

  function metrics(S){
    var last=S[S.length-1], today=last.d;
    var recent=S.filter(function(p){return days(p.d,today)<=372}); var lastN=function(n){return recent.slice(Math.max(0,recent.length-n))};
    var mean=function(a,n){return a.length===n?a.reduce(function(s,p){return s+p.usd},0)/a.length:null};
    var y=S.filter(function(p){return days(p.d,today)<=365});
    var hi=y[0],lo=y[0]; y.forEach(function(p){if(p.usd>hi.usd)hi=p; if(p.usd<lo.usd)lo=p});
    var peak=y[0].usd, mdd=0, pk=y[0], tr=y[0], curPk=y[0];
    y.forEach(function(p){ if(p.usd>peak){peak=p.usd; curPk=p} var dd=(peak-p.usd)/peak; if(dd>mdd){mdd=dd; pk=curPk; tr=p} });
    var r60=recent.filter(p=>!p.provisional).slice(-61), rets=[];
    for(var i=1;i<r60.length;i++) if(nextWeekday(r60[i-1].d,r60[i].d))rets.push(Math.log(r60[i].usd/r60[i-1].usd));
    var mu=rets.reduce(function(s,v){return s+v},0)/rets.length;
    var sd=rets.length===60?Math.sqrt(rets.reduce(function(s,v){return s+(v-mu)*(v-mu)},0)/(rets.length-1)):null;
    var a50=lastN(50), a200=lastN(200);
    return {last:last, sma50:mean(a50,50), n50:a50.length, sma200:mean(a200,200), n200:a200.length,
      hi:hi, lo:lo, mdd:mdd, mddPk:pk, mddTr:tr, sdD:sd, volA:sd===null?null:sd*Math.sqrt(252), year:y};
  }
  function asOf(S,target){var best=null; S.forEach(function(p){ if(p.d<=target) best=p }); return best&&days(best.d,target)<=6?best:null}

  /* ===== العرض ===== */
  function cell(v,c){var td=document.createElement("td"); td.textContent=v; if(c) td.className=c; return td}

  function drawMarket(){
    var S=SERIES, m=M, L=m.last, f=function(p){return Number.isFinite(p.egp)&&p.egp>0?p.egp/OZ*K21:NaN};
    var tb=$("perBody"); tb.textContent="";
    [["أسبوع",7],["شهر",30],["3 شهور",91],["6 شهور",182],["سنة",365],["سنتين",730]].forEach(function(x){
      var p=asOf(S,iso(addDays(new Date(L.d+"T00:00:00Z"),-x[1]))); if(!p) return;
      var tr=document.createElement("tr"), a=(L.usd/p.usd-1)*100, b=(f(L)/f(p)-1)*100;
      tr.appendChild(cell(x[0]+" ("+Q.day(p.d)+")"));
      tr.appendChild(cell(fmt(p.usd)+" $")); tr.appendChild(cell(sg(a),a>=0?"up":"dn"));
      tr.appendChild(cell(fmt(f(p))+" ج")); tr.appendChild(cell(sg(b),b>=0?"up":"dn"));
      tb.appendChild(tr);
    });
    $("perNote").textContent="المقارنة تنتهي بآخر قراءة متاحة ("+Q.day(L.d)+"): الأونصة "+fmt(L.usd)+" دولار، وعيار 21 بالقيمة العالمية "+fmt(f(L))+" جنيه. عمود عيار 21 بيشمل أثر تغير الدولار. التاريخي من سلسلة يومية؛ قراءة اليوم فقط بمرجع المركزي "+(L.fxDate||'غير متاح')+"، مش سلسلة تاريخية للمركزي.";

    $("iA50").textContent=m.sma50===null?'غير متاح — أقل من 50 قراءة':fmt(m.sma50)+" دولار ("+(L.usd>m.sma50?"السعر فوقه":"السعر تحته")+")";
    $("iA200").textContent=m.sma200===null?'غير متاح — أقل من 200 قراءة':fmt(m.sma200)+" دولار ("+(L.usd>m.sma200?"السعر فوقه":"السعر تحته")+")";
    $("iHL").textContent="من "+fmt(m.lo.usd)+" لـ "+fmt(m.hi.usd)+" دولار";
    var nowP=L.usd; $("iDD").textContent="−"+fmt(Math.max(0,(m.hi.usd-nowP)/m.hi.usd*100),1)+"% عن قمة "+fmt(m.hi.usd)+" دولار يوم "+Q.day(m.hi.d);
    $("iMDD").textContent="−"+fmt(m.mdd*100,1)+"% (من "+Q.day(m.mddPk.d)+" لـ "+Q.day(m.mddTr.d)+")";
    $("iVol").textContent=m.volA===null?'غير متاح — عوائد يومية ناقصة':fmt(m.volA*100,1)+"% سنويًا";
    drawChart();
  }

  function rollMean(arr,i,n){ if(i+1<n || days(arr[i-n+1].d,arr[i].d)>n*2) return null; var s=0; for(var k=i-n+1;k<=i;k++) s+=arr[k].usd; return s/n }
  function drawChart(){
    var S=SERIES, y=M.year, start=S.indexOf(y[0]);
    var pts=y.map(function(p,i){var gi=start+i; return {v:p.provisional?null:p.usd, m200:rollMean(S,gi,200), m50:rollMean(S,gi,50)}});
    var all=y.map(p=>p.usd); pts.forEach(function(p){if(p.v!==null)all.push(p.v); if(p.m200) all.push(p.m200); if(p.m50) all.push(p.m50)});
    var W=660,H=300,Lm=96,R=12,T=20,B=44, mn=Math.min.apply(null,all), mx=Math.max.apply(null,all), pad=(mx-mn)*0.06; mn-=pad; mx+=pad;
    if(mx===mn){mn-=1;mx+=1;}
    var X=function(i){return Lm+(W-Lm-R)*days(y[0].d,y[i].d)/Math.max(1,days(y[0].d,M.last.d))}, Y=function(v){return T+(H-T-B)*(1-(v-mn)/(mx-mn))};
    var NS="http://www.w3.org/2000/svg", svg=document.createElementNS(NS,"svg");
    svg.setAttribute("viewBox","0 0 "+W+" "+H); svg.setAttribute("role","img");
    svg.setAttribute("aria-label","سعر الأونصة اليومي خلال 12 شهر من "+fmt(y[0].usd)+" إلى "+fmt(M.last.usd)+" دولار، وأعلى سعر مرجعي يومي "+fmt(M.hi.usd));
    var cs=getComputedStyle($("chart").closest('.chart')), C=function(n){return cs.getPropertyValue(n).trim()};
    function line(x1,y1,x2,y2,st){var l=document.createElementNS(NS,"line"); l.setAttribute("x1",x1); l.setAttribute("x2",x2); l.setAttribute("y1",y1); l.setAttribute("y2",y2); l.setAttribute("stroke",st); svg.appendChild(l)}
    function text(x,y,t,anc){var e=document.createElementNS(NS,"text"); e.setAttribute("x",x); e.setAttribute("y",y); e.setAttribute("text-anchor",anc); e.setAttribute("font-size","22"); e.setAttribute("fill",C("--ink")); e.textContent=t; svg.appendChild(e)}
    for(var g=0;g<=3;g++){var v=mn+(mx-mn)*g/3; line(Lm,Y(v),W-R,Y(v),C("--line")); text(Lm-8,Y(v)+8,fmt(v),"end")}
    function path(key,color,w,dash){
      var d="",on=false; pts.forEach(function(p,i){var v=p[key]; if(v==null){on=false;return} d+=(on?"L":"M")+X(i).toFixed(1)+" "+Y(v).toFixed(1)+" "; on=true});
      if(!d) return; var e=document.createElementNS(NS,"path"); e.setAttribute("d",d); e.setAttribute("fill","none"); e.setAttribute("stroke",color); e.setAttribute("stroke-width",w); if(dash) e.setAttribute("stroke-dasharray",dash); e.setAttribute("stroke-linejoin","round"); svg.appendChild(e);
    }
    path("m200",C("--teal"),2,"7 5"); path("m50",C("--bad"),2,"2 4"); path("v",C("--gold"),2.5);
    if(M.last.provisional){
      var i=y.length-1, level=document.createElementNS(NS,'line');
      level.setAttribute('data-series','today-level');level.setAttribute('x1',Lm);level.setAttribute('x2',W-R);
      level.setAttribute('y1',Y(y[i].usd));level.setAttribute('y2',Y(y[i].usd));
      level.setAttribute('stroke',C('--gold'));level.setAttribute('stroke-width','1.5');
      level.setAttribute('stroke-dasharray','6 4');level.setAttribute('vector-effect','non-scaling-stroke');svg.appendChild(level);
      var dot=document.createElementNS(NS,'circle');dot.setAttribute('data-series','today-point');
      dot.setAttribute('cx',X(i));dot.setAttribute('cy',Y(y[i].usd));dot.setAttribute('r','5');dot.setAttribute('fill',C('--gold'));
      dot.setAttribute('stroke',C('--ink'));dot.setAttribute('stroke-width','1.5');dot.setAttribute('vector-effect','non-scaling-stroke');svg.appendChild(dot);
      var label=document.createElementNS(NS,'text');label.setAttribute('data-series','today-label');
      label.setAttribute('x',W-R-8);label.setAttribute('y',Math.max(T+14,Y(y[i].usd)-12));label.setAttribute('text-anchor','end');
      label.setAttribute('font-size','20');label.setAttribute('font-weight','700');label.setAttribute('fill',C('--gold'));
      label.setAttribute('direction','ltr');label.textContent=fmt(y[i].usd,2)+' $';svg.appendChild(label);
    }
    text(X(0),H-8,Q.day(y[0].d),"start"); text(X(pts.length-1),H-8,Q.day(M.last.d),"end");
    var box=$("chart"); box.textContent=""; box.appendChild(svg);
  }

  function drawRanges(){
    var usd=num($("usd").value); if(!(usd>0)) usd=M.last.egp/M.last.usd;
    var oz=num($("oz").value); if(!(oz>0)) oz=M.last.usd;
    if(!(usd>0)){ $("rngBox").textContent="تحويل السيناريو للجنيه غير متاح دون سعر صرف صالح.";return;}
    var sm=M.sdD===null?null:M.sdD*Math.sqrt(21);
    var a1=oz*Math.exp(-sm), b1=oz*Math.exp(sm), a2=oz*Math.exp(-2*sm), b2=oz*Math.exp(2*sm);
    var stress=oz*(1-M.mdd);
    var box=$("rngBox"); box.textContent="";
    function item(title,lines,src){
      var li=document.createElement("li"), h=document.createElement("h3"); h.textContent=title; li.appendChild(h);
      lines.forEach(function(t,i){var d=document.createElement("div"); if(i===0) d.className="v"; d.textContent=t; li.appendChild(d)});
      var s=document.createElement("span"); s.className="ev"; s.textContent=src; li.appendChild(s); box.appendChild(li);
    }
    var basis='الأونصة المستخدمة '+fmt(oz)+' دولار، والدولار '+fmt(usd,2)+' جنيه. '+(num($("oz").value)>0&&num($("usd").value)>0?'مرجع بيع متوسط سوق المركزي بتاريخ '+(Q.day(Q.reference(liveSources)?.quoteDate)||'غير متاح')+'؛ ليس سعر صرف لحظيًا. الأونصة والذهب بأوقاتهما.':'مرجع يومي '+M.last.d+'، وسعر صرف ضمني من نفس السلسلة؛ ليس سعر البنك الحالي.')+' السعر المحوّل ليس سعر منتج محلي نهائي.';
    if(sm!==null)item("1) سيناريو تذبذب لشهر — ليس توقعًا مضمونًا",
      ["القيمة العالمية المحوّلة لجرام 21 بين "+fmt(k21(a1,usd))+" و"+fmt(k21(b1,usd))+" جنيه (الأونصة "+fmt(a1)+"–"+fmt(b1)+" $)",
       "نطاق ±انحراف معياري للعوائد اللوغاريتمية، بصفر انجراف وثبات الدولار والتذبذب؛ ليس احتمالًا مُعايرًا لنتيجة السوق. نطاق ±انحرافين: "+fmt(k21(a2,usd))+"–"+fmt(k21(b2,usd))+" جنيه."],basis);
    else item('1) سيناريو التذبذب غير متاح',['يلزم 60 عائدًا يوميًا دون فجوات طويلة. لم يُستبدل النقص بقيمة صفرية.'],basis);
    item("2) فهم المخاطر",
      ["النتيجة تتأثر بحركة السعر وفرق البيع والشراء والرسوم."],"قراءة للمخاطر وليست توصية شراء");
    item("3) اختبار ضغط: لو تكرر أسوأ هبوط في السنة",
      ["عيار 21 ممكن يوصل حوالي "+fmt(k21(stress,usd))+" جنيه (الأونصة "+fmt(stress)+" $، −"+fmt(M.mdd*100,1)+"%)",
       "إعادة تطبيق نسبة الهبوط المرصودة في السلسلة المرجعية بين "+Q.day(M.mddPk.d)+" و"+Q.day(M.mddTr.d)+". قد تكون الخسارة الفعلية أكبر، والمطابقة التاريخية المستقلة لم تكتمل."],basis);
  }

  /* ===== القرار ===== */
  function render(){
    var oz=num($("oz").value), usd=num($("usd").value), loc=num($("loc").value), bud=num($("bud").value);
    var sig=$("signal"), plan=$("plan"); sig.className="signal"; plan.textContent="";
    var f21=(oz>0&&usd>0)?k21(oz,usd):NaN, pr=NaN;
    $("f21").textContent=f21>0?fmt(f21)+" جنيه":"—";
    if(loc>0&&f21>0){ var d=loc-f21; pr=d/f21*100; $("diff").textContent=(d>=0?"أغلى بـ":"أرخص بـ")+fmt(Math.abs(d))+" ج ("+fmt(Math.abs(pr),1)+"%)"; }
    else $("diff").textContent="—";
    $("gramsLegacy").textContent=(bud>0&&loc>0)?fmt(bud/loc,2)+" جرام":"—";

    // فحص 1
    var r1=null;
    if(pr===pr){ r1=pr<=2?"good":pr<=4?"warn":"bad"; tag($("t1"),r1,pr<0?'خصم':pr<=2?'علاوة حتى 2%':pr<=4?'علاوة 2–4%':'علاوة فوق 4%');
      $("c1").textContent=(pr<0?"السعر المحلي أقل من القيمة العالمية المحوّلة بـ":"السعر المحلي أعلى من القيمة العالمية المحوّلة بـ")+fmt(Math.abs(pr),1)+"%. هذه مقارنة للجرام قبل رسوم المنتج؛ حدود 2% و4% وصفية ولا تثبت أن العرض مناسب للشراء.";
    } else { tag($("t1"),"none","انتظار أسعار صالحة"); $("c1").textContent='المقارنة تُستكمل تلقائيًا عند اكتمال الأسعار.'; }

    // فحص 2
    var up=null;
    if(M&&M.sma50!==null&&M.sma200!==null){ var L=M.last.usd, a=L>M.sma50, b=L>M.sma200; up=a&&b;
      var r2=up?"good":"warn"; tag($("t2"),r2,up?"طالع":(!a&&!b?"نازل":"متذبذب"));
      $("c2").textContent=(up?"السعر ("+fmt(L)+") فوق متوسط 50 يوم ("+fmt(M.sma50)+") وفوق متوسط 200 يوم ("+fmt(M.sma200)+"). الاتجاه طالع على المدى القريب والطويل."
        :(!a&&!b)?"السعر ("+fmt(L)+") تحت متوسط 50 يوم ("+fmt(M.sma50)+") وتحت متوسط 200 يوم ("+fmt(M.sma200)+"). السوق في موجة نزول، ومحدش يعرف القاع فين."
        :b?"الاتجاه الطويل طالع (فوق متوسط 200 يوم "+fmt(M.sma200)+")، لكن القريب نازل (تحت متوسط 50 يوم "+fmt(M.sma50)+")."
          :"الاتجاه القريب بدأ يطلع (فوق متوسط 50 يوم "+fmt(M.sma50)+")، لكن الطويل لسه نازل (تحت متوسط 200 يوم "+fmt(M.sma200)+"). الاتجاه لسه مأكدش إنه قلب.");
    } else { tag($("t2"),"none","بيتحسب"); $("c2").textContent="بحمّل البيانات اليومية عشان أحسب المتوسطات."; }

    // فحص 3
    var cu=null;
    tag($("t3"),"warn","السعر قابل للتراجع");
    $("c3").textContent="المؤشرات تصف حركة السعر ولا تضمن اتجاهه المقبل. المصنعية وفرق البيع والشراء يؤثران في نتيجة البيع الفعلية.";

    // القرار
    var H=$("sigHead"), T=$("sigText");
    function step(t){var li=document.createElement("li"); li.textContent=t; plan.appendChild(li)}
    var part=function(n){return (bud>0)?" ("+fmt(bud/n)+" جنيه"+(loc>0?" ≈ "+fmt(bud/n/loc,2)+" جرام":"")+")":""};
    if(!(oz>0&&usd>0)){ sig.classList.add("info"); H.textContent="المقارنة المحلية غير متاحة حاليًا"; T.textContent="الأسعار غير متاحة حاليًا. الرسم يعرض قراءات يومية مرجعية."; return; }
    sig.classList.add("info"); H.textContent="قراءة وصفية للمؤشرات — بدون قرار شراء آلي";
    T.textContent="تابع الاتجاه والتذبذب معًا؛ المؤشرات وصف للحركة وليست توصية شراء."; return;
  }


  if(typeof module !== 'undefined') {module.exports={metrics:metrics,asOf:asOf,rollMean:rollMean,nextWeekday:nextWeekday,todayPoint:todayPoint,withToday:withToday,cairoDay:cairoDay,readingLabels:readingLabels};return;}
  window.addEventListener('gold-board-updated',function(event){
    var s=event.detail.sources, g=s.gold, b=Q.reference(s), a=s.isagha;liveSources=s;
    $("oz").value=Q.assess(g).usable?g.sell:'';
    $("usd").value=b?b.sell:'';
    $("loc").value=Q.assess(a).usable?a['21'].sell:'';
    $("bud").value=($('budget').value||'');
    applyAnalysis();
  });

  function applyAnalysis(){
    var labels=readingLabels(HISTORY,liveSources),point=labels.point,base=labels.base;
    const fx=Q.reference(liveSources);$('analysisFxBasis').textContent=fx?'التحويل الحالي للجنيه: مرجع بيع متوسط سوق المركزي '+Q.day(fx.quoteDate)+'، مش سعر صرف لحظي. التاريخي من سلسلة صرف يومية منفصلة.':'التحويل الحالي للجنيه غير متاح؛ لا نستخدم بنكًا بديلاً تلقائيًا. التاريخي من سلسلة صرف يومية منفصلة.';
    $('analysisDate').textContent='تحليل اليوم • '+new Date().toLocaleDateString('ar-EG-u-nu-latn',{timeZone:'Africa/Cairo',weekday:'long',day:'numeric',month:'long',year:'numeric'});
    $('analysisNow').textContent=point?fmt(point.usd,2)+' $':'—';
    $('analysisDayState').textContent=labels.state;
    $('historyLegend').textContent=labels.history;
    $('todayLegend').textContent=labels.today;
    $('analysisChartBasis').textContent=labels.basis;
    var delta=point&&base?(point.usd/base.usd-1)*100:null;
    $('analysisMove').textContent=delta===null?'—':sg(delta,2);
    $('analysisMoveLabel').textContent=base?'عن '+Q.day(base.d):'انتظار السجل اليومي';
    {const a=liveSources&&liveSources.isagha,ok=a&&Q.assess(a).usable&&a['21']&&a['21'].sell>0;$('analysis21').textContent=ok?Math.round(a['21'].sell).toLocaleString('en-US'):'—';}
    $('analysisBasis').textContent=point?'النقطة والخط الأصفر المتقطع يحددان مستوى آخر قراءة خلال اليوم، لا مسار حركة اليوم. التحويل الحالي للجنيه بمرجع المركزي '+(point.fxDate?Q.day(point.fxDate):'غير المتاح')+'، بينما التاريخي من سلسلة أسعار الصرف اليومية، وليس سجلًا للمركزي. المتوسطات الدولارية مبدئية؛ التذبذب من القراءات اليومية السابقة فقط.':'الرسم التاريخي يظل متاحًا للفهم، ولا يُقدّم كسعر اليوم.';
    if(!HISTORY){render();return;}
    SERIES=withToday(HISTORY,liveSources);
    if(!SERIES.length){$('chart').textContent='القراءات غير متاحة حاليًا.';render();return;}
    M=metrics(SERIES);drawMarket();drawRanges();render();
  }
  async function refreshHistory(){
    if(historyBusy||document.hidden)return;historyBusy=true;
    try{HISTORY=await loadSeries();applyAnalysis();}catch(_){if(!HISTORY)$('chart').textContent='تعذر تحميل الرسم التاريخي. قراءة اليوم مستقلة وتظهر عند توفرها.';}finally{historyBusy=false;}
  }
  applyAnalysis();refreshHistory();setInterval(refreshHistory,EVERY);setInterval(applyAnalysis,60000);
})();
