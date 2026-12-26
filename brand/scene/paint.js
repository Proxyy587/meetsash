// Painted cumulus: puffs on puffs into a depth and normal picture, one sun, then brush strokes.
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const cv=document.createElement("canvas");const gl=cv.getContext("webgl2",{premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});
gl.getExtension("EXT_color_buffer_float");gl.getExtension("OES_texture_float_linear");
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,"#version 300 es\nprecision highp float;\n"+s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
const prog=(v,f)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p};
const NOISE=`float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;
const FULL=`const vec2 q[3]=vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3));void main(){gl_Position=vec4(q[gl_VertexID],0,1);}`;
const splat=prog(`layout(location=0) in vec4 s;layout(location=1) in vec4 b;uniform vec2 R;out vec2 o;flat out vec4 S;flat out vec4 B;
void main(){vec2 c=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.);o=c;S=s;B=b;vec2 p=(s.xy+c*s.w)/R*2.-1.;gl_Position=vec4(p.x,-p.y,0,1);}`,
`in vec2 o;flat in vec4 S;flat in vec4 B;layout(location=0) out vec4 a;layout(location=1) out vec4 c;
void main(){float d=dot(o,o);if(d>1.)discard;float z=sqrt(1.-d);vec3 n=vec3(o,z);vec3 p=S.xyz+n*S.w;gl_FragDepth=clamp(.5-p.z/6000.,0.,1.);a=vec4(n,p.z);c=vec4(normalize(p-B.xyz),1.);}`);
const shade=prog(FULL,`uniform sampler2D A,C;uniform vec2 R;uniform vec3 L;uniform float warp,base,fade,k,lift;uniform vec3 c0,c1,c2,c3,c4;out vec4 o;${NOISE}
vec4 A_(vec2 p){return texture(A,vec2(p.x,R.y-p.y)/R);}vec4 C_(vec2 p){return texture(C,vec2(p.x,R.y-p.y)/R);}
void main(){vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);
 vec2 w=vec2(fbm(p*.011)-.5,fbm(p*.011+31.)-.5)*warp*2.+vec2(fbm(p*.045+7.)-.5,fbm(p*.045+91.)-.5)*warp*.8;vec2 u=p+w;
 vec4 a=A_(u),c=C_(u);if(c.a<.5){o=vec4(0);return;}
 // Some places stay crisp and others melt together, the way a painter leaves edges out.
 float soft=smoothstep(.36,.66,fbm(p*.0062+11.));float rr=mix(5.,46.,soft)*k;vec3 ns=a.xyz,nb=c.xyz;float zs=a.a,ws=1.;for(int i=0;i<28;i++){float t=float(i)*2.399,r=sqrt((float(i)+.5)/28.);vec2 q=u+vec2(cos(t),sin(t))*r*rr;vec4 c2_=C_(q);if(c2_.a>.5){vec4 a2=A_(q);float w2=exp(-r*r*1.4)/(1.+abs(a2.a-a.a)/(60.*k));ns+=a2.xyz*w2;nb+=c2_.xyz*w2;zs+=a2.a*w2;ws+=w2;}}ns=normalize(ns);nb=normalize(nb);zs/=ws;
 // How far this point stands out from what is around it: hollows go dark, bulges catch light.
 float ao=0.,ao2=0.;for(int i=0;i<40;i++){float t=float(i)*2.399,r=sqrt((float(i)+.5)/40.);vec2 d=vec2(cos(t),sin(t))*r;vec4 s=A_(u+d*26.*k),s2=A_(u+d*110.*k);float in1=C_(u+d*26.*k).a,in2=C_(u+d*110.*k).a;ao+=in1*clamp((s.a-zs)/(42.*k),-1.,1.);ao2+=in2*clamp((s2.a-zs)/(150.*k),-1.,1.);}ao/=40.;ao2/=40.;
 float shd=0.;for(int i=1;i<=28;i++){float t=float(i)*7.*k*(1.+float(i)*.08);vec3 q=vec3(u,zs)+vec3(L.x,L.y,L.z)*t;vec4 s=A_(q.xy);if(C_(q.xy).a>.5)shd=max(shd,clamp((s.a-q.z)/(26.*k),0.,1.)*(1.-float(i)/34.));}
 float l=dot(ns,L)*.34+dot(nb,L)*.72;
 float v=l*.60+lift-ao*mix(.62,.2,soft)-ao2*.55-shd*.42+(fbm(p*.018)-.5)*.26+(fbm(p*.006+40.)-.5)*.22;
 v-=smoothstep(base-300.*k,base+40.*k,p.y)*.16;
 vec3 col=mix(c0,c1,smoothstep(.02,.26,v));col=mix(col,c2,smoothstep(.26,.44,v));col=mix(col,c3,smoothstep(.44,.62,v));col=mix(col,c4,smoothstep(.64,.86,v));
 float e=(fbm(p*.013+3.)-.5)*fade*1.3;float al=1.-smoothstep(base-fade,base,p.y+e);
 float cov=0.;for(int i=0;i<24;i++){float t=float(i)*2.399,r=sqrt((float(i)+.5)/24.);cov+=C_(u+vec2(cos(t),sin(t))*r*11.*k).a;}cov/=24.;al*=smoothstep(.36,.78,cov+(fbm(p*.05+5.)-.5)*.35);
 o=vec4(col,1.)*al;}`);
const brush=prog(FULL,`uniform sampler2D T;uniform vec2 R;uniform float rad;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/R,x=1./R;
 // Which way the edge runs here, so strokes follow the form.
 vec3 g=vec3(0);for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 q=u+vec2(i,j)*2.*x;vec3 dx=(texture(T,q+vec2(x.x*2.,0))-texture(T,q-vec2(x.x*2.,0))).rgb,dy=(texture(T,q+vec2(0,x.y*2.))-texture(T,q-vec2(0,x.y*2.))).rgb;g+=vec3(dot(dx,dx),dot(dy,dy),dot(dx,dy));}
 float D=sqrt(max(0.,(g.x-g.y)*(g.x-g.y)+4.*g.z*g.z)),l1=.5*(g.x+g.y+D),l2=.5*(g.x+g.y-D);vec2 t=vec2(l1-g.x,-g.z);t=length(t)>1e-7?normalize(t):vec2(0,1);float an=(l1+l2>1e-7)?(l1-l2)/(l1+l2):0.;
 float a=rad*clamp(1.+an*.9,.6,2.),b=rad*clamp(1./(1.+an*.9),.4,1.6);mat2 M=mat2(t,vec2(-t.y,t.x));
 vec4 m[8];vec3 s[8];float w[8];for(int k=0;k<8;k++){m[k]=vec4(0);s[k]=vec3(0);w[k]=0.;}
 int n=int(ceil(rad));for(int j=-n;j<=n;j++)for(int i=-n;i<=n;i++){vec2 q=vec2(i,j)/rad;float r=dot(q,q);if(r>1.)continue;vec2 f=M*(q*vec2(a,b));vec4 c=texture(T,u+f*x);float an2=atan(q.y,q.x);
  for(int k=0;k<8;k++){float d=abs(mod(an2-float(k)*.7853982+3.1415927,6.2831853)-3.1415927);float ww=exp(-r*2.)*max(0.,1.-d/.72);if(r<.02)ww=.125;if(ww<=0.)continue;m[k]+=c*ww;s[k]+=c.rgb*c.rgb*ww;w[k]+=ww;}}
 vec4 O=vec4(0);float W=0.;for(int k=0;k<8;k++){vec4 c=m[k]/w[k];vec3 v=abs(s[k]/w[k]-c.rgb*c.rgb);float ww=1./(1.+pow(900.*(v.r+v.g+v.b),4.));O+=c*ww;W+=ww;}
 o=O/W;}`);
const tex=(w,h,f)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,f,w,h);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};
const fbo=(ts,depth,w,h)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);ts.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0));if(depth){const r=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT32F,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,r)}gl.drawBuffers(ts.map((_,i)=>gl.COLOR_ATTACHMENT0+i));return f};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const U=(p,o,tx)=>{gl.useProgram(p);for(const[k,v]of Object.entries(o)){const l=gl.getUniformLocation(p,k);Array.isArray(v)?gl["uniform"+v.length+"f"](l,...v):gl.uniform1f(l,v)}Object.entries(tx).forEach(([k,t],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(gl.getUniformLocation(p,k),i)})};
/** Puffs grow smaller puffs on their upper, outer side. */
export function grow(big,r,{levels=3,kids=[11,8,6],least=7}={}){const out=[];const go=(s,b,l)=>{out.push([...s,...b]);if(l>=levels||s[3]<least)return;for(let i=0;i<kids[l];i++){const a=r()*Math.PI*2,z=.05+r()*.95,q=Math.sqrt(1-z*z);let y=Math.sin(a)*q;if(y>.25&&r()<.7)y=-y;const x=Math.cos(a)*q,rr=s[3]*(.34+r()*.26);go([s[0]+x*s[3]*.82,s[1]+y*s[3]*.82,s[2]+z*s[3]*.62,rr],b,l+1)}};big.forEach(s=>go(s,s,0));return out}
export function render(W,H,puffs,o){
 cv.width=W;cv.height=H;const list=o.tile?puffs.flatMap(p=>[p,[p[0]-W,...p.slice(1,4),p[4]-W,...p.slice(5)],[p[0]+W,...p.slice(1,4),p[4]+W,...p.slice(5)]].filter(q=>q[0]+q[3]*2>0&&q[0]-q[3]*2<W)):puffs;
 const A=tex(W,H,gl.RGBA32F),C=tex(W,H,gl.RGBA16F),D=tex(W,H,gl.RGBA16F),E=tex(W,H,gl.RGBA16F);const f1=fbo([A,C],true,W,H),f2=fbo([D]),f3=fbo([E]);
 const va=gl.createVertexArray();gl.bindVertexArray(va);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(list.flat()),gl.STATIC_DRAW);for(const i of[0,1]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(i,1)}
 gl.viewport(0,0,W,H);gl.bindFramebuffer(gl.FRAMEBUFFER,f1);gl.clearBufferfv(gl.COLOR,0,[0,0,0,-3000]);gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]);gl.clearBufferfv(gl.DEPTH,0,[1]);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);U(splat,{R:[W,H]},{});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,list.length);gl.disable(gl.DEPTH_TEST);
 const e=gl.createVertexArray();gl.bindVertexArray(e);const l=Math.hypot(...o.sun);
 gl.bindFramebuffer(gl.FRAMEBUFFER,f2);U(shade,{R:[W,H],L:o.sun.map(v=>v/l),warp:o.warp??16,base:o.base,fade:o.fade??120,k:o.k??1,lift:o.lift??.3,c0:hex(o.col[0]),c1:hex(o.col[1]),c2:hex(o.col[2]),c3:hex(o.col[3]),c4:hex(o.col[4])},{A,C});gl.drawArrays(gl.TRIANGLES,0,3);
 gl.bindFramebuffer(gl.FRAMEBUFFER,f3);U(brush,{R:[W,H],rad:o.brush??7},{T:D});gl.drawArrays(gl.TRIANGLES,0,3);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);U(brush,{R:[W,H],rad:o.brush2??4},{T:E});gl.drawArrays(gl.TRIANGLES,0,3);
 [A,C,D,E].forEach(t=>gl.deleteTexture(t));[f1,f2,f3].forEach(f=>gl.deleteFramebuffer(f));gl.deleteBuffer(b);const er=gl.getError();if(er)console.error("gl",er);
 const c=document.createElement("canvas");c.width=W;c.height=H;c.getContext("2d").drawImage(cv,0,0);return c}
export const save=async(c,n)=>{const b=await new Promise(r=>c.toBlob(r,"image/png"));await fetch("/save?n="+n,{method:"POST",body:b});return n+" "+Math.round(b.size/1024)+"KB"};

/** Lays brush strokes over a finished drawing. */
export function strokes(src,rad){const W=src.width,H=src.height;cv.width=W;cv.height=H;const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.bindVertexArray(null);U(brush,{R:[W,H],rad},{T:t});gl.drawArrays(gl.TRIANGLES,0,3);gl.deleteTexture(t);const c=document.createElement("canvas");c.width=W;c.height=H;c.getContext("2d").drawImage(cv,0,0);return c}
