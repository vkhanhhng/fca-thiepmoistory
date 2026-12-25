{
const cv=document.getElementById('cv'),x=cv.getContext('2d'),v=document.getElementById('vid');
const nm=document.getElementById('nm'),hon=document.getElementById('hon'),note=document.getElementById('note'),prog=document.getElementById('prog');
const W=1080,H=1920,VD=375/24,TOTAL=17.3;
const VS=0,VG=1.8; // plain ground + logo first, then the edited footage at its own length // skip the first 2 s of footage (globe too small); footage starts at 1.8 s of the film
const RATE=1; // footage at its own speed: globe zoom, bars clip, final reveal, joined and interpolated to 30 fps
const VEND=VG+(VD-VS)/RATE;
const TXT=11.0; // film time the text starts (footage: Khanh_v8, then the globe-spin loop)
const SHIFT=190; // the edited footage already ends on the KV framing // move the final frame down so the text never sits on the globe or ribbon
let playing=false,start=0,raf=0,done=()=>{};

const ease=t=>t<=0?0:t>=1?1:1-Math.pow(1-t,3);
const inout=t=>t<=0?0:t>=1?1:t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const ph=(t,a,d=.7)=>ease((t-a)/d);

// text layers exported from the Figma KV (outlined), with their place on the 1080x1920 frame
const L={kinhmoi:[395.9,195.7,285.6,25.5],thamdu:[341.8,577.2,394.6,25.5],title:[97.7,629.7,886.4,47.9],rule:[251.7,715.6,575.4,1.9],info:[256,748.7,568.6,133.9]}; // new Figma layout (Thư mời story)
const img={};
const cardImg=new Image();
const loaded=Promise.all([...Object.keys(L).map(k=>new Promise(r=>{const i=new Image();i.onload=i.onerror=r;i.src='n_'+k+'.svg';img[k]=i}))]);
const markP=MARK.map(d=>new Path2D(d)),wordP=WORD.map(d=>new Path2D(d));

const fontsReady=Promise.all(['400 60px "SVN-Apparat"'].map(f=>document.fonts.load(f,'Nguyễn Đức Ông Bà'))).catch(()=>{});
const ribbonReady=new Promise(r=>{if(window.RIB)r();else{window.addEventListener('ribbon-ready',r,{once:true});setTimeout(r,3000)}});
const ready=Promise.all([fontsReady,loaded,ribbonReady]);

// logo: 390x126 units; rays appear one by one, then the wordmark
function logo(cx,cy,scale,t0,t,alpha=1,col='#84796D'){
  if(t<t0||alpha<=0)return;
  x.save();x.globalAlpha=alpha;x.translate(cx-195*scale,cy-63*scale);x.scale(scale,scale);x.fillStyle=col;
  const n=markP.length,rp=(t-t0)/.7;
  for(let i=0;i<n;i++){const a=Math.min(1,Math.max(0,rp*n*1.3-i*1.3)/3);if(a<=0)continue;x.globalAlpha=alpha*a;x.fill(markP[i])}
  const wa=ph(t,t0+.45,.5);
  if(wa>0){x.globalAlpha=alpha*wa;x.translate((1-wa)*14,0);wordP.forEach(p=>x.fill(p))}
  x.restore();
}
function layer(k,a,dy=0,dx=0){
  if(a<=0)return;const [lx,ly,lw,lh]=L[k];
  x.save();x.globalAlpha=a;x.drawImage(img[k],lx+dx,ly+dy,lw,lh);x.restore();
}
// title with a light sweep across the letters
const off=document.createElement('canvas');off.width=887;off.height=48;const ox=off.getContext('2d');
function title(a,dy,t,s0){
  if(a<=0)return;const [lx,ly,lw,lh]=L.title;
  ox.clearRect(0,0,lw,lh);ox.globalCompositeOperation='source-over';ox.drawImage(img.title,0,0,lw,lh);
  const p=(t-s0)/1.3;
  if(p>0&&p<1){const sx=-200+(lw+400)*p;const g=ox.createLinearGradient(sx-110,0,sx+110,0);
    g.addColorStop(0,'rgba(255,250,236,0)');g.addColorStop(.5,'rgba(255,251,240,.95)');g.addColorStop(1,'rgba(255,250,236,0)');
    ox.globalCompositeOperation='source-atop';ox.fillStyle=g;ox.fillRect(0,0,lw,lh)}
  x.save();x.globalAlpha=a;x.drawImage(off,lx,ly+dy);x.restore();
}
function rule(y,half,p){
  if(p<=0)return;const g=x.createLinearGradient(540-half,0,540+half,0);
  g.addColorStop(0,'rgba(134,102,59,0)');g.addColorStop(.5,'rgba(134,102,59,.9)');g.addColorStop(1,'rgba(134,102,59,0)');
  x.fillStyle=g;x.fillRect(540-half*p,y,half*2*p,2);
}
function guest(){const n=(nm.value.trim()||'Tên khách mời').toLocaleUpperCase('vi');return (hon.value?hon.value+' ':'')+n}
let NS=0;
function name(a,dy,t,s0){
  if(a<=0)return;const s=guest();
  // Figma: SVN-Apparat Medium 23.66 px, tracking 6%, #84796D (Medium approximated with a hairline stroke on Regular)
  // long entries ("Ms. X - Chức danh ...") run onto a second line instead of shrinking: break at " - " if there is one, else at the word nearest the middle
  let size=23.66;const setF=()=>{x.font=`400 ${size}px "SVN-Apparat",sans-serif`;try{x.letterSpacing=(size*.06).toFixed(2)+'px'}catch(e){}};setF();
  const MAXW=880;let lines=[s];
  if(x.measureText(s).width>MAXW){
    const k=s.indexOf(' - ');
    if(k>0)lines=[s.slice(0,k).trim(),s.slice(k+3).trim()];
    else{const wd=s.split(' ');let best=null;
      for(let i=1;i<wd.length;i++){const l1=wd.slice(0,i).join(' '),l2=wd.slice(i).join(' '),m=Math.max(x.measureText(l1).width,x.measureText(l2).width);if(!best||m<best[0])best=[m,[l1,l2]]}
      if(best)lines=best[1]}
  }
  while(Math.max(...lines.map(l=>x.measureText(l).width))>MAXW&&size>14){size-=.5;setF()}
  const lh=size*1.3,y0=513+dy;
  x.save();x.globalAlpha=a;x.textAlign='center';x.fillStyle='#84796D';x.strokeStyle='#84796D';x.lineWidth=.55;x.lineJoin='round';
  lines.forEach((l,i)=>{x.fillText(l,539.7,y0+i*lh);x.strokeText(l,539.7,y0+i*lh)});
  const p=(t-s0)/1.1;
  if(p>0&&p<1){const w=Math.max(...lines.map(l=>x.measureText(l).width));const sx=540-w/2-120+(w+240)*p;const h=x.createLinearGradient(sx-70,0,sx+70,0);
    h.addColorStop(0,'rgba(255,250,236,0)');h.addColorStop(.5,'rgba(255,251,240,.9)');h.addColorStop(1,'rgba(255,250,236,0)');
    x.globalCompositeOperation='source-atop';x.fillStyle=h;lines.forEach((l,i)=>x.fillText(l,539.7,y0+i*lh))}
  try{x.letterSpacing='0px'}catch(e){}
  x.restore();
}
// guest photo inside the gold ring (cover-fit, clipped to the circle)
let photo=null;
const RC={x:539.7,y:365.4,r:119}; // photo frame a little bigger than the Figma 106 px (client request)
function ring(a,t){
  if(a<=0)return;const s=.85+.15*a;
  x.save();x.globalAlpha=a;x.translate(RC.x,RC.y);x.scale(s,s);
  x.save();x.beginPath();x.arc(0,0,RC.r-1,0,Math.PI*2);x.clip();
  if(photo){const iw=photo.naturalWidth,ih=photo.naturalHeight,k=Math.max(2*RC.r/iw,2*RC.r/ih);x.drawImage(photo,-iw*k/2,-ih*k/2,iw*k,ih*k)}
  else{x.fillStyle='#d9d9d9';x.fillRect(-RC.r,-RC.r,2*RC.r,2*RC.r)}
  x.restore();
  x.save();x.shadowColor='rgba(90,70,40,.18)';x.shadowBlur=14;x.lineWidth=6.5;x.strokeStyle='#ffffff';x.beginPath();x.arc(0,0,RC.r-3.2,0,Math.PI*2);x.stroke();x.restore();
  // a soft light that keeps travelling round the ring
  const ang=t*2.4-Math.PI/2,span=.9,rr=RC.r-3.2;
  x.save();x.lineCap='round';
  for(let k=0;k<12;k++){const f=k/11,a0=ang-span*f;x.globalAlpha=a*(1-f)*.55;x.lineWidth=5.6+6*(1-f);x.strokeStyle='rgba(246,206,140,1)';x.shadowColor='rgba(236,190,120,.9)';x.shadowBlur=18*(1-f);x.beginPath();x.arc(0,0,rr,a0-span/11,a0);x.stroke()}
  x.globalAlpha=a*.9;x.fillStyle='rgba(255,252,240,1)';x.shadowBlur=24;x.beginPath();x.arc(Math.cos(ang)*rr,Math.sin(ang)*rr,4.5,0,Math.PI*2);x.fill();
  x.restore();
  x.restore();
}

function kvGrad(){const g=x.createLinearGradient(0,0,W*.35,H);g.addColorStop(0,'#cfd5ec');g.addColorStop(.45,'#eceef4');g.addColorStop(1,'#fbfaf8');return g}
function background(t){
  if(v.readyState<2){x.fillStyle='#eef0f6';x.fillRect(0,0,W,H);return}
  const d=SHIFT*inout((t-(TXT-1.4))/2.8); // slow, gentle settle // ease the final scene down a little so the info block clears the ribbon
  if(d>0){x.drawImage(v,0,0,1080,6,0,0,W,d+6)} // stretch the soft top gradient into the space above
  x.drawImage(v,0,d,W,H);
}
// category cards: five strips of the Figma frame flip in, hold, then flip away to the bars scene
const STRIPS=[[0,753],[753,1117],[1117,1478],[1478,1738],[1738,1920]];
// category cards (about 1.5 s): the bands open out from the centre, then the frame parts at the centre and each band
// leaves the same way it came, middle first, sliding out towards the edges
const GAP=VG+85/24; // the flash-to-white cut from the globe to the bars in the edit
const C0=GAP-.42,CIN=.28,CST=.06,OPEN=CIN+CST*2,CHOLD=GAP+.04,OIN=.34,OST=.06,CEND=CHOLD+OIN+OST*2;
const ORDER=[2,1,3,0,4];
function cards(t){
  if(t<C0||t>CEND||!cardImg.complete)return;
  const M=H/2;
  for(const i of ORDER){
    const d=Math.abs(i-2);
    if(t<CHOLD){
      const e=inout((t-C0-d*CST)/CIN);if(e<=0)continue;
      const [y0,y1]=STRIPS[i],a=M+(y0-M)*e,b=M+(y1-M)*e;
      if(b-a>=1)x.drawImage(cardImg,0,y0,W,y1-y0,0,a,W,b-a);
    }else{
      const p=inout((t-CHOLD-d*OST)/OIN); // 0 = in place, 1 = gone
      if(p>=1)continue;
      // each band is cut at the centre line; the part above moves up and squeezes to the top edge, the part below to the bottom
      for(const [lo,hi,edge] of [[0,M,0],[M,H,H]]){
        const y0=Math.max(STRIPS[i][0],lo),y1=Math.min(STRIPS[i][1],hi);if(y1<=y0)continue;
        const g=y=>edge+(y-edge)*(1-p)+(edge?1:-1)*0; // pull towards the edge
        const a=edge+(y0-edge)*(1-p),b=edge+(y1-edge)*(1-p);
        const top=Math.min(a,b),h=Math.abs(b-a);if(h<1)continue;
        x.drawImage(cardImg,0,y0,W,y1-y0,0,top,W,h);
      }
    }
  }
}
// a diagonal light sweep across the globe, ribbon and bars of the final frame (overlay: brightens the metal, leaves the white ground)
function sweep(t,s0,d=1.3){
  const p=(t-s0)/d;if(p<=0||p>=1)return;
  const e=inout(p),cx=-500+2100*e,cy=1900-1500*e; // travels from bottom-left to top-right
  const ang=-Math.PI/4,dx=Math.cos(ang)*260,dy=Math.sin(ang)*260;
  const g=x.createLinearGradient(cx-dy,cy+dx,cx+dy,cy-dx);
  g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.45,'rgba(255,250,235,.55)');g.addColorStop(.5,'rgba(255,255,250,.9)');g.addColorStop(.55,'rgba(255,250,235,.55)');g.addColorStop(1,'rgba(255,255,255,0)');
  x.save();x.globalCompositeOperation='overlay';x.globalAlpha=Math.sin(Math.PI*p);x.fillStyle=g;x.fillRect(0,560,W,H-560);x.restore();
}
// 3D champagne ribbon sweeps diagonally across the lens; the cut to the bars scene happens while it covers the frame
// 3D ribbon whips across the macro shot of Southeast Asia (clip 5.0-6.2 s) at an even speed
const R0=VG+5.0,R1=VG+6.2;
function ribbonWipe(t){
  if(t<R0||t>R1||!window.RIB)return;
  x.drawImage(window.RIB.render((t-R0)/(R1-R0)),0,0,W,H);
}
function frame(t){
  background(t);ribbonWipe(t); // before the footage starts this is its own first frame, so the ground carries straight into it
  const T=TXT; // text comes in as the camera settles on the final scene
  const a1=ph(t,T+.2,.6);layer('kinhmoi',a1,(1-a1)*14);
  ring(ph(t,T+.45,.7),t);
  const a2=ph(t,T+.8,.6);name(a2,(1-a2)*12,t,T+1.1);
  const a3=ph(t,T+1.05,.6);layer('thamdu',a3,(1-a3)*14);
  const a4=ph(t,T+1.25,.7);title(a4,(1-a4)*16,t,T+1.6);
  const r=ph(t,T+1.5,.8);if(r>0){const [lx,ly,lw,lh]=L.rule,cw=lw*r;x.save();x.beginPath();x.rect(lx+(lw-cw)/2,ly-2,cw,lh+4);x.clip();x.drawImage(img.rule,lx,ly,lw,lh);x.restore()}
  const a5=ph(t,T+1.7,.6);layer('info',a5,(1-a5)*14);
  // the FC logo draws itself in the centre, then rises to its place at the top and stays there to the end
  const up=(u=>u<=0?0:u>=1?1:.5-.5*Math.cos(Math.PI*u))((t-1.6)/2.2); // slow, even rise matched to the footage pace
  logo(540,940+(95.5-940)*up,1.05+(.585-1.05)*up,.3,t*.8,1,'#5B3612');
}

// music from Khanh_v8, laid in from the moment the footage starts (VG), short fade at the end
let actx=null,musicBuf=null,musicSrc=null;
const musicBytes=fetch('music.mp4').then(r=>r.arrayBuffer()).catch(()=>null);
async function music(){
  if(!actx)actx=new (window.AudioContext||window.webkitAudioContext)({sampleRate:48000});
  if(actx.state==='suspended')try{await actx.resume()}catch(e){}
  if(!musicBuf){const b=await musicBytes;if(b)try{musicBuf=await actx.decodeAudioData(b.slice(0))}catch(e){}}
  return musicBuf;
}
function stopMusic(){if(musicSrc){try{musicSrc.stop()}catch(e){}musicSrc=null}}
function startMusic(dest){
  stopMusic();if(!musicBuf||!actx)return;
  const g=actx.createGain(),src=actx.createBufferSource();src.buffer=musicBuf;src.connect(g);g.connect(dest||actx.destination);
  const t0=actx.currentTime+VG,end=actx.currentTime+TOTAL;
  g.gain.setValueAtTime(1,end-.5);g.gain.linearRampToValueAtTime(0,end);
  src.start(t0,0,Math.max(0,TOTAL-VG));musicSrc=src;
}
function loop(){
  const t=(performance.now()-start)/1000;
  if(t>=VG-.15&&v.paused&&!v.ended){v.playbackRate=RATE;v.play().catch(()=>{})}
  frame(t);prog.style.width=Math.min(100,t/TOTAL*100)+'%';
  if(t<TOTAL&&playing)raf=requestAnimationFrame(loop);else{playing=false;stopMusic();done()}
}
async function run(dest){
  cancelAnimationFrame(raf);stopMusic();const mp=music();await ready;await mp;
  v.pause();v.currentTime=VS;
  await new Promise(r=>v.addEventListener('seeked',r,{once:true}));
  try{await v.play();v.pause();v.currentTime=VS;await new Promise(r=>v.addEventListener('seeked',r,{once:true}))}
  catch(e){note.textContent='Trình duyệt chặn phát video, bấm lại một lần nữa.';return false}
  playing=true;start=performance.now();startMusic(dest);loop();return true;
}
const STILL=TXT+4.2; // preview shows the info card when idle
function still(){if(!playing)frame(STILL)}
v.addEventListener('loadeddata',()=>{v.currentTime=VD-.02});
v.addEventListener('seeked',()=>{if(!playing)ready.then(still)});
ready.then(still);
nm.addEventListener('input',still);
document.getElementById('ph').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0];if(!f)return;const im=new Image();im.onload=()=>{photo=im;still()};im.src=URL.createObjectURL(f)});hon.addEventListener('change',still);

const playBtn=document.getElementById('play'),expBtn=document.getElementById('exp');
playBtn.addEventListener('click',()=>{note.textContent='Đang phát xem trước…';done=()=>{note.textContent='Xong. Sửa tên rồi bấm Tải video khi ưng.';v.currentTime=VD-.02};run()});

function pickType(){
  const c=['video/mp4;codecs=avc1.640028,mp4a.40.2','video/mp4;codecs=avc1.640028','video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp9','video/webm'];
  return c.find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m))||'';
}
async function exportFrames(){
  // frame-by-frame render: every one of the 450 frames is drawn and encoded, so nothing can be dropped
  const FPS=24,N=Math.round(TOTAL*FPS),codec='avc1.640028';
  const cfg={codec,width:W,height:H,bitrate:12e6,framerate:FPS};
  if(!(window.VideoEncoder&&window.Mp4Muxer&&(await VideoEncoder.isConfigSupported(cfg)).supported))return null;
  const buf=await music();let acfg=null;
  if(buf&&window.AudioEncoder){
    for(const ac of [{codec:'mp4a.40.2',m:'aac'},{codec:'opus',m:'opus'}]){
      const c={codec:ac.codec,sampleRate:48000,numberOfChannels:2,bitrate:192000};
      try{if((await AudioEncoder.isConfigSupported(c)).supported){acfg={c,m:ac.m};break}}catch(e){}
    }
  }
  const muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width:W,height:H},
    ...(acfg?{audio:{codec:acfg.m,numberOfChannels:2,sampleRate:48000}}:{}),fastStart:'in-memory',firstTimestampBehavior:'offset'});
  let err=null;const enc=new VideoEncoder({output:(c,m)=>muxer.addVideoChunk(c,m),error:e=>err=e});
  enc.configure(cfg);
  if(acfg){
    // whole soundtrack: silence for the logo intro, then the clip music, 0.5 s fade at the end
    const SR=48000,N2=Math.round(TOTAL*SR),off=Math.round(VG*SR),pcm=new Float32Array(N2*2);
    for(let ch=0;ch<2;ch++){const d=buf.getChannelData(Math.min(ch,buf.numberOfChannels-1));
      for(let i=0;i<N2-off&&i<d.length;i++){const k=off+i,fade=Math.min(1,(N2-k)/(SR*.5));pcm[ch*N2+k]=d[i]*fade}}
    const aenc=new AudioEncoder({output:(c,m)=>muxer.addAudioChunk(c,m),error:e=>err=e});aenc.configure(acfg.c);
    const F=1024;
    for(let i=0;i<N2;i+=F){const n=Math.min(F,N2-i),blk=new Float32Array(n*2);blk.set(pcm.subarray(i,i+n),0);blk.set(pcm.subarray(N2+i,N2+i+n),n);
      const ad=new AudioData({format:'f32-planar',sampleRate:SR,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(i*1e6/SR),data:blk});aenc.encode(ad);ad.close()}
    await aenc.flush();aenc.close();
  }
  await ready;v.pause();playing=false;cancelAnimationFrame(raf);
  const seek=s=>new Promise(r=>{if(Math.abs(v.currentTime-s)<1e-4)return r();v.addEventListener('seeked',r,{once:true});v.currentTime=s});
  let lastSeek=-1;
  for(let i=0;i<N;i++){
    if(err)throw err;
    const t=i/FPS;
    const vt=Math.min(Math.max(t-VG,0),VD-.5/FPS)+.5/FPS; // middle of the matching footage frame
    if(t>=VG-.05&&vt!==lastSeek){await seek(vt);lastSeek=vt}
    frame(t);
    const f=new VideoFrame(cv,{timestamp:Math.round(i*1e6/FPS),duration:Math.round(1e6/FPS)});
    enc.encode(f,{keyFrame:i%(FPS*2)===0});f.close();
    while(enc.encodeQueueSize>4)await new Promise(r=>setTimeout(r,5));
    if(i%5===0){prog.style.width=(i/N*100)+'%';note.textContent=`Đang dựng khung hình ${i}/${N}…`;await new Promise(r=>setTimeout(r,0))}
  }
  await enc.flush();muxer.finalize();enc.close();
  prog.style.width='100%';
  return new Blob([muxer.target.buffer],{type:'video/mp4'});
}
async function exportRealtime(){
  const type=pickType();if(!type)return null;
  note.textContent='Đang xuất video (17 giây), giữ tab này mở…';
  await music();const stream=cv.captureStream(30);let dest=null;
  if(actx&&musicBuf){dest=actx.createMediaStreamDestination();dest.stream.getAudioTracks().forEach(tr=>stream.addTrack(tr))}
  const chunks=[],rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:14e6});
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  const stopped=new Promise(r=>rec.onstop=r);
  done=()=>{setTimeout(()=>rec.state!=='inactive'&&rec.stop(),300)};
  rec.start(250);if(!(await run(dest)))rec.stop();await stopped;
  return new Blob(chunks,{type:type.split(';')[0]});
}
expBtn.addEventListener('click',async()=>{
  expBtn.disabled=playBtn.disabled=true;note.textContent='Đang chuẩn bị xuất…';
  let blob=null;
  try{blob=await exportFrames()}catch(e){blob=null}
  if(!blob)blob=await exportRealtime();
  v.currentTime=VD-.02;
  if(!blob){note.textContent='Trình duyệt này không xuất được video. Hãy dùng Chrome hoặc Safari bản mới.';expBtn.disabled=playBtn.disabled=false;return}
  const ext=blob.type.includes('mp4')?'mp4':'webm';
  const safe=guest().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60).replace(/-$/,'')||'khach-moi';
  const filename=`Thiep-moi-FChoice-2026-${safe}.${ext}`;
  let saved=false;
  try{const dl=window.claude?await window.claude.use('downloads'):null;if(dl){await dl.save({filename,data:blob});saved=true}}catch(e){}
  if(!saved){ // normal website (e.g. Vercel): plain browser download
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
  }
  note.textContent=`Đã tạo ${filename}.`;
  expBtn.disabled=playBtn.disabled=false;
});
}
