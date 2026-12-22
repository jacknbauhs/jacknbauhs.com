// Builds "AT Pixel Letters": clearer E, G, B and C on the pixel grid the headings already use.
// usage: node make_pixel_letters.cjs out.ttf ascent descent
const fs=require('fs');const [out,asc,desc]=[process.argv[2],+process.argv[3],+process.argv[4]];
const X=[61,149,188,301,414,453,542],Y=[638,552,501,416,381,331,246,211,125,74,-11];
// each row is one band between Y values, top to bottom; each character is one band between X values
const G={B:['#####.','######','##..##','##..##','#####.','#####.','##..##','##..##','######','#####.'],
C:['.####.','######','##..##','......','......','......','......','##..##','######','.####.'],
E:['######','######','##....','##....','#####.','#####.','##....','##....','######','######'],
G:['.####.','######','##....','##....','##....','##.###','##.###','##..##','######','.####.']};
G.C=G.C.map((r,i)=>i>2&&i<7?'##....':r);
function contours(rows){const on=(r,c)=>r>=0&&c>=0&&r<rows.length&&c<X.length-1&&rows[r][c]=='#',e=new Map(),add=(a,b)=>{const k=a.join();(e.get(k)||e.set(k,[]).get(k)).push(b)};
 rows.forEach((_,r)=>{for(let c=0;c<X.length-1;c++)if(on(r,c)){if(!on(r-1,c))add([c,r],[c+1,r]);if(!on(r,c+1))add([c+1,r],[c+1,r+1]);if(!on(r+1,c))add([c+1,r+1],[c,r+1]);if(!on(r,c-1))add([c,r+1],[c,r])}});
 const res=[];while(e.size){const k=[...e.keys()][0];let p=k.split(',').map(Number);const s=p.join(),pts=[];do{pts.push(p);const l=e.get(p.join()),n=l.pop();if(!l.length)e.delete(p.join());p=n}while(p.join()!=s);
 res.push(pts.filter((q,i)=>{const a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length];return !((a[0]==q[0]&&q[0]==b[0])||(a[1]==q[1]&&q[1]==b[1]))}).map(([c,r])=>[X[c],Y[r]]))}return res}
const u16=v=>{const b=Buffer.alloc(2);b.writeUInt16BE(v&65535);return b},u32=v=>{const b=Buffer.alloc(4);b.writeUInt32BE(v>>>0);return b},W=(...a)=>Buffer.concat(a.map(u16));
let mp=0,mc=0;const glyph=cs=>{if(!cs.length)return Buffer.alloc(0);const pts=cs.flat();mp=Math.max(mp,pts.length);mc=Math.max(mc,cs.length);const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);let n=-1,px=0,py=0;const dx=[],dy=[];for(const [x,y] of pts){dx.push(x-px);dy.push(y-py);px=x;py=y}
 let b=Buffer.concat([W(cs.length,Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)),W(...cs.map(c=>n+=c.length)),W(0),Buffer.alloc(pts.length,1),W(...dx),W(...dy)]);while(b.length%4)b=Buffer.concat([b,Buffer.alloc(1)]);return b};
const L=['B','C','E','G'],gl=[Buffer.alloc(0),...L.map(k=>glyph(contours(G[k])))],off=[0];gl.forEach(g=>off.push(off.at(-1)+g.length));const n=gl.length;
const segs=[...L.map((k,i)=>[k.charCodeAt(0),i+1]),[65535,0]],sc=segs.length;const sub=Buffer.concat([W(4,16+sc*8,0,sc*2,8,2,sc*2-8),W(...segs.map(s=>s[0])),W(0),W(...segs.map(s=>s[0])),W(...segs.map(s=>s[0]==65535?1:s[1]-s[0])),W(...segs.map(()=>0))]);
const nm=[[1,'AT Pixel Letters'],[2,'Bold'],[4,'AT Pixel Letters Bold'],[6,'ATPixelLetters-Bold']];let o=0;const st=[],rec=[];for(const [id,s] of nm){const b=Buffer.from(s,'utf16le').swap16();rec.push(W(3,1,0x409,id,b.length,o));o+=b.length;st.push(b)}
const T={'OS/2':Buffer.concat([W(4,603,700,5,0,650,600,0,75,650,600,0,350,50,300,0),Buffer.alloc(10),u32(1),u32(0),u32(0),u32(0),Buffer.from('ATIM'),W(0x20,66,71,asc,-desc,0,asc,desc),u32(1),u32(0),W(450,638,0,32,1)]),
cmap:Buffer.concat([W(0,1,3,1),u32(12),sub]),glyf:Buffer.concat(gl),head:Buffer.concat([u32(0x10000),u32(0x10000),u32(0),u32(0x5F0F3CF5),W(3,1000),Buffer.alloc(16),W(61,-11,542,638,1,8,2,1,0)]),
hhea:Buffer.concat([u32(0x10000),W(asc,-desc,0,603,61,61,542,1,0,0,0,0,0,0,0,n)]),hmtx:W(...gl.flatMap((_,i)=>[603,i?61:0])),loca:Buffer.concat(off.map(u32)),
maxp:Buffer.concat([u32(0x10000),W(n,0,0,0,0,2,0,0,0,0,0,0,0,0)]),name:Buffer.concat([W(0,nm.length,6+12*nm.length),...rec,...st]),post:Buffer.concat([u32(0x30000),u32(0),W(-75,50),u32(1),u32(0),u32(0),u32(0),u32(0)])};
T.maxp.writeUInt16BE(mp,6);T.maxp.writeUInt16BE(mc,8);
const pad=b=>Buffer.concat([b,Buffer.alloc((4-b.length%4)%4)]),sum=b=>{b=pad(b);let s=0;for(let i=0;i<b.length;i+=4)s=(s+b.readUInt32BE(i))>>>0;return s};
const tags=Object.keys(T).sort(),nt=tags.length,p2=2**Math.floor(Math.log2(nt));let at=12+16*nt;const dir=[],body=[];for(const t of tags){dir.push(Buffer.concat([Buffer.from(t),u32(sum(T[t])),u32(at),u32(T[t].length)]));const b=pad(T[t]);body.push(b);at+=b.length}
const f=Buffer.concat([u32(0x10000),W(nt,p2*16,Math.log2(p2),nt*16-p2*16),...dir,...body]);f.writeUInt32BE((0xB1B0AFBA-sum(f))>>>0,f.indexOf(T.head)+8);fs.writeFileSync(out,f);console.log(out,f.length,'bytes');
