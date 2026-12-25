// Full-screen shaders, one per soundscape. The controls sit over the lower 45% of the screen,
// so every scene keeps its subject in the upper half.
import { NOISE } from '../moon/moon-material.js';

const HEAD = /* glsl */`
uniform vec2 uRes; uniform float uTime,uAlpha,uLevel,uFlash; varying vec2 vUv;
${NOISE}
// Column-space coordinates: x is centred and measured in screen heights, but never wider than a phone needs.
vec2 space(){ return vec2((vUv.x-.5)*uRes.x/uRes.y,vUv.y); }
float stars(vec2 p,float n,float size){ vec2 g=p*n,i=floor(g),f=fract(g)-.5; vec2 h=hash2(i); float b=pow(hash(i+7.),7.); vec2 o=(h-.5)*.7; return b*smoothstep(size,0.,length(f-o))*(.75+.25*sin(uTime*(.6+h.x)+h.y*40.)); }
float sky(vec2 p){ return stars(p,34.,.14)+.7*stars(p+4.,58.,.17); }
vec3 moonDisc(vec2 p,vec2 c,float r,vec3 col){ float d=length(p-c); vec2 q=(p-c)/r; float m=smoothstep(r,r*.965,d); float spots=.74+.36*fbm(q*2.1+6.)-.24*smoothstep(.45,.75,fbm(q*1.5+2.)); return mix(col+vec3(.56,.55,.68)*(.34*exp(-max(d-r,0.)/r*1.5)+.10*exp(-d/r*.35)),vec3(.95,.93,.88)*spots,m); }
`;
const TAIL = /* glsl */` gl_FragColor=vec4(c+dither(),uAlpha); }`;

const ocean = HEAD + /* glsl */`
void main(){
  vec2 p=space(); float hz=.585; vec2 m=vec2(0.,.80); vec3 c;
  vec3 low=vec3(.17,.26,.33), top=vec3(.024,.038,.088);
  if(p.y>hz){
    float t=(p.y-hz)/(1.-hz); c=mix(low,vec3(.063,.094,.172),smoothstep(0.,.35,t)); c=mix(c,top,smoothstep(.3,1.,t));
    c+=vec3(.85,.86,1.)*sky(p)*smoothstep(.1,.5,t)*smoothstep(.05,.2,length(p-m));
    float cl=smoothstep(.45,.85,fbm(vec2(p.x*2.4+uTime*.008,p.y*13.))); c=mix(c,vec3(.34,.35,.46),cl*.26*smoothstep(.42,.02,t));
    c=moonDisc(p,m,.062,c);
  } else {
    float d=(hz-p.y)/hz, z=1./(d+.018), t=uTime; vec2 w=vec2(p.x*z*2.2,z*3.2);
    float fade=1./(1.+z*.05);
    float n1=noise(vec2(w.x*.9+t*.10,w.y*2.+t*.55)), n2=noise(vec2(w.x*2.3-t*.13,w.y*5.1+t*.9)), n3=noise(vec2(w.x*6.+t*.2,w.y*12.+t*1.5));
    float slope=(n1-.5)*1.15+(n2-.5)*.75+(n3-.5)*.5*fade;
    c=mix(vec3(.030,.055,.095),low*.82,exp(-d*5.5)); c+=vec3(.07,.10,.14)*slope*(.4+.6*fade);
    float width=.030+.16*d; float path=exp(-pow((p.x-m.x+slope*.05)/width,2.));
    float sparkle=smoothstep(.10,.62,slope+.22*path); c+=vec3(.86,.84,.86)*path*(sparkle*.85+.09)*(1.-.45*d);
    c+=vec3(.62,.66,.80)*smoothstep(.5,.85,slope)*.10*exp(-abs(p.x)*1.6);
    c+=vec3(.6,.62,.75)*.16*exp(-d*46.)*exp(-p.x*p.x*7.);
    // The swell reaching the sand
    float reach=.13+.022*sin(t*.42)+.012*sin(t*.27+1.7)+.016*noise(vec2(p.x*5.,t*.12)); float edge=p.y-reach;
    float foam=smoothstep(.022,.0,abs(edge))*(.35+.65*noise(vec2(p.x*40.,p.y*90.+t*.4))); vec3 sand=vec3(.045,.055,.085)+.018*noise(p*160.);
    c=mix(c,sand+vec3(.09,.10,.14)*smoothstep(-.09,0.,edge),smoothstep(.004,-.012,edge)); c+=vec3(.55,.56,.66)*foam*.30;
  }
`+TAIL;

const rain = HEAD + /* glsl */`
vec3 outside(vec2 p,float blur){
  vec3 c=mix(vec3(.13,.19,.25),vec3(.035,.052,.11),smoothstep(.3,1.,p.y+.12*fbm(p*2.+vec2(uTime*.01,0.))));
  c+=vec3(.42,.42,.56)*(.42*exp(-length(p-vec2(.09,.80))*9.)+.13*exp(-length(p-vec2(.09,.80))*3.));
  float hill=.57+.06*noise(vec2(p.x*3.+3.,1.)); c=mix(c,vec3(.030,.048,.078),smoothstep(.03,-.03,p.y-hill)*.85);
  for(int i=0;i<11;i++){ float k=float(i); vec2 h=hash2(vec2(k,3.7)); vec2 o=vec2((h.x-.5)*1.1,.475+.135*h.y); float r=.012+.021*hash(vec2(k,9.)); float d=length(p-o);
    vec3 w=mix(vec3(.95,.66,.36),vec3(.62,.60,.86),step(.68,hash(vec2(k,5.)))); float on=.75+.25*sin(uTime*.3+k*2.); c+=w*(.30*smoothstep(r,r*(1.-blur),d)+.10*exp(-d*24.))*on; }
  return c+vec3(.30,.32,.46)*uFlash*(.25+.75*p.y);
}
// Beads clinging to the glass and the occasional one that lets go. Returns refraction (xy) and coverage (z).
vec3 beads(vec2 p,float n,float amount){ vec2 g=p*n,i=floor(g),f=fract(g)-.5,h=hash2(i); float life=fract(h.x*7.+uTime*(.018+.03*h.y)); vec2 o=f-(h-.5)*.55; o.y*=.86; float r=.31*fract(h.y*13.)*step(1.-amount,hash(i+3.))*smoothstep(0.,.08,life)*smoothstep(1.,.7,life); float d=length(o); return vec3(o*smoothstep(r,r*.4,d)*1.4,smoothstep(r,r*.72,d)*step(.02,r)); }
vec3 runner(vec2 p,float n,float seed){ vec2 g=vec2(p.x*n,p.y*1.15); float col=floor(g.x),h=hash(vec2(col,seed)),speed=.05+.09*h; float y=g.y+uTime*speed+h*9.; float cell=floor(y),fy=fract(y),k=hash(vec2(col,cell+seed)); if(k<.42) return vec3(0.);
  float slide=.5+.28*sin(uTime*.55+k*30.)*(.5+.5*sin(uTime*.21+k*9.)); float x=fract(g.x)-.5-(k-.7)*.7-.07*sin(fy*13.+k*20.); vec2 o=vec2(x/n,(fy-slide)/1.15); float r=.0078+.005*k; o.y*=.8; float d=length(o);
  vec3 a=vec3(o*42.*smoothstep(r,r*.3,d),smoothstep(r,r*.75,d)); float trail=smoothstep(.0045,.002,abs(o.x))*step(slide,fy)*smoothstep(slide+.36,slide,fy); return a+vec3(o.x*52.,0.,.42)*trail*(1.-a.z); }
void main(){
  vec2 p=space(); vec3 d=beads(p,30.,.55); vec3 e=beads(p+3.3,58.,.5); d+=e*(1.-d.z); vec3 r=runner(p,9.,2.)+runner(p+vec2(.13,.4),6.,11.); d=mix(d,r,step(.05,r.z));
  vec3 c=outside(p,.75); c=mix(c,c*.86+vec3(.045,.05,.07),.35); // breath on the pane
  if(d.z>.01){ vec3 q=outside(p-d.xy*.32+vec2(0.,.03),.3); q+=vec3(.60,.61,.74)*smoothstep(.10,.45,d.y+.2*d.x)*.30; c=mix(c,q*1.3+.02,min(1.,d.z)); }
  // Window frame
  float px=1.5/uRes.y, bar=smoothstep(.0065+px,.0065,abs(p.x)); bar=max(bar,smoothstep(.0055+px,.0055,abs(p.y-.665))); c=mix(c,vec3(.030,.036,.062)+vec3(.05)*smoothstep(.004,.0065,abs(p.x)),bar);
`+TAIL;

const forest = HEAD + /* glsl */`
float pines(vec2 p,float n,float base,float tall,float seed){
  float v=0.; for(int k=-1;k<=1;k++){ float i=floor(p.x*n)+float(k), h=hash(vec2(i,seed)), g=hash(vec2(i,seed+5.)); float x=(p.x*n-i-.5-(h-.5)*.7)/n; float top=base+tall*(.5+.5*g); float sway=.0035*sin(uTime*.5+i*1.7+p.y*3.)*smoothstep(base,top,p.y); x+=sway;
    float t=(top-p.y)/tall; if(t<0.) continue; float saw=fract(t*8.5+h*3.); float w=(.016+.17*t)*tall*(.40+.52*saw)*(.88+.3*noise(vec2(p.y*110.,i+x*70.))); w=min(w,.24*tall)*smoothstep(-.02,.16,t); w=max(w,.010*tall*smoothstep(0.,.06,t)); v=max(v,smoothstep(w+.0016,w-.0016,abs(x))); }
  return v;
}
void main(){
  vec2 p=space(); p.y-=.045; vec2 m=vec2(-.045,.775); vec3 c=mix(vec3(.16,.235,.29),vec3(.032,.050,.102),smoothstep(.42,1.,p.y));
  c+=vec3(.85,.87,1.)*sky(p)*smoothstep(.6,.85,p.y)*smoothstep(.05,.2,length(p-m)); c=moonDisc(p,m,.052,c);
  vec3 fog=vec3(.30,.35,.43); float glow=exp(-abs(p.x-m.x)*2.6);
  for(int l=0;l<4;l++){ float k=float(l); float mask=pines(p+vec2(k*.37,0.),11.-k*2.5,.52-k*.085,.13+k*.085,k*7.+2.);
    vec3 tone=mix(vec3(.15,.20,.26),vec3(.012,.020,.038),k/3.); c=mix(c,tone+fog*.10*glow*(1.-k/3.),mask);
    float mist=fbm(vec2(p.x*2.2+uTime*(.012+.006*k)+k*3.,p.y*6.-k)); float ly=.56-k*.085; c=mix(c,fog*(.62+.4*glow),.46*mist*exp(-pow((p.y-ly)*(9.+k*2.),2.))*(1.-k*.22)); }
  // Moonbeams, barely there
  vec2 q=p-m; float a=atan(q.x,-q.y); c+=vec3(.42,.45,.55)*.10*smoothstep(.45,.9,noise(vec2(a*9.,uTime*.03)))*exp(-length(q)*3.4)*step(p.y,m.y);
  for(int i=0;i<12;i++){ float k=float(i); vec2 h=hash2(vec2(k,1.3)); vec2 o=vec2((h.x-.5)*.62,.36+.24*h.y)+vec2(.035*sin(uTime*(.13+.1*h.y)+k*4.),.022*sin(uTime*(.19+.08*h.x)+k*7.)); float d=length(p-o); float on=pow(max(0.,sin(uTime*(.35+.3*h.x)+k*5.)),5.); c+=vec3(.93,.84,.50)*on*(.9*smoothstep(.0028,.0008,d)+.16*exp(-d*85.)); }
`+TAIL;

const cabin = HEAD + /* glsl */`
float box(vec2 p,vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float S(float d){ float px=1.2/uRes.y; return smoothstep(px,-px,d); }
float pine(vec2 p,float h){ float t=1.-p.y/h; if(t<0.||p.y<0.) return 0.; float saw=fract(t*6.); float w=h*(.02+.30*t)*(.5+.5*saw); return smoothstep(.002,-.002,abs(p.x)-w); }
void main(){
  vec2 p=space(); p.y-=.055; vec2 m=vec2(.125,.845); vec3 c=mix(vec3(.17,.215,.30),vec3(.030,.044,.094),smoothstep(.5,1.,p.y));
  c+=vec3(.86,.88,1.)*sky(p)*smoothstep(.6,.8,p.y)*smoothstep(.04,.14,length(p-m)); c=moonDisc(p,m,.030,c);
  float mt=.62+.085*noise(vec2(p.x*3.4+1.,2.))+.03*noise(vec2(p.x*11.,4.)); vec3 rock=mix(vec3(.115,.150,.215),vec3(.33,.36,.46),smoothstep(-.06,.0,p.y-mt)*(.35+.65*noise(p*vec2(26.,40.)))); c=mix(c,rock,S(p.y-mt)*.85);
  float ff=.80+.12*noise(vec2(uTime*3.1,0.))+.10*noise(vec2(uTime*7.3,4.)); ff=mix(.85,ff,.45+.55*uLevel); vec3 fire=vec3(1.,.60,.27);
  float gy=.545+.020*noise(vec2(p.x*4.+7.,1.))+.012*sin(p.x*5.); 
  for(int i=0;i<9;i++){ float k=float(i),h=hash(vec2(k,2.)); float x=(k-4.)*.085+(h-.5)*.05; if(abs(x)<.13) x+=sign(x+.001)*.13; float t=pine(p-vec2(x,gy-.012),.075+.085*h); c=mix(c,mix(vec3(.045,.068,.105),vec3(.22,.26,.35),.32*noise(p*vec2(90.,130.))),t); }
  // Snowfield, warmed by the windows
  vec3 snow=mix(vec3(.115,.150,.225),vec3(.29,.33,.44),smoothstep(.0,.55,p.y)); snow*=.86+.22*fbm(p*vec2(4.,13.)); vec2 w=p-vec2(0.,.545); float warm=exp(-dot(w*vec2(5.2,8.5),w*vec2(5.2,8.5)))*ff; snow+=fire*warm*.42; c=mix(c,snow,S(p.y-gy));
  // Cabin
  vec2 b=p-vec2(0.,.575); float body=box(b,vec2(.083,.036)); float grain=.75+.35*step(.18,fract(b.y*105.)); vec3 wood=vec3(.080,.066,.078)*grain+fire*.05*ff; c=mix(c,wood,S(body));
  float roof=max(abs(b.x)*.62+b.y-.098,-(b.y-.030)); roof=max(roof,abs(b.x)-.106); c=mix(c,vec3(.052,.050,.070),S(roof)); float cap=max(abs(b.x)*.62+b.y-.106,-(abs(b.x)*.62+b.y-.089)); cap=max(cap,abs(b.x)-.110); c=mix(c,vec3(.52,.56,.70),S(cap));
  float ch=box(b-vec2(.048,.090),vec2(.0095,.024)); c=mix(c,vec3(.070,.064,.082),S(ch)); c=mix(c,vec3(.50,.54,.67),S(box(b-vec2(.048,.1155),vec2(.0115,.0028))));
  for(int i=0;i<2;i++){ vec2 q=b-vec2(i==0?-.045:.045,.004); float win=box(q,vec2(.0155,.0145)); c+=fire*.20*ff*exp(-max(win,0.)*46.); vec3 lit=mix(vec3(1.,.55,.22),vec3(1.,.83,.50),smoothstep(-.016,.010,q.y+.004*noise(vec2(q.x*200.,uTime*2.))))*ff; float bars=min(abs(q.x),abs(q.y)); c=mix(c,lit*smoothstep(.0008,.0019,bars),S(win)); }
  float door=box(b-vec2(0.,-.012),vec2(.0125,.024)); c=mix(c,vec3(.050,.040,.050)+fire*.035*ff,S(door));
  // Smoke
  vec2 s=p-vec2(.048,.692); if(s.y>0.){ float x=s.x-.05*s.y*3.*(.6+.4*sin(uTime*.1))-.018*sin(s.y*26.-uTime*.6)*smoothstep(0.,.1,s.y); float wd=.005+.15*s.y; float sm=exp(-x*x/(wd*wd))*fbm(vec2(s.x*24.,s.y*18.-uTime*.45))*exp(-s.y*8.5); c=mix(c,vec3(.52,.53,.63),sm*.62); }
  // Snowfall in three depths
  for(int l=0;l<3;l++){ float k=float(l),n=13.-k*3.5; vec2 q=p*n; q.y+=uTime*(.34+.16*k); q.x+=.35*sin(uTime*.2+k*2.+floor(q.y)*1.3); vec2 i=floor(q),h=hash2(i+k*31.); float d=length(fract(q)-.5-(h-.5)*.7); c+=vec3(.78,.82,.95)*smoothstep(.055+.012*k,.0,d)*step(.45,h.x)*(.20+.13*k); }
`+TAIL;

const silent = HEAD + /* glsl */`
vec3 heaven(vec2 p){
  float t=clamp((p.y-.5)/.5,0.,1.); vec3 c=mix(vec3(.145,.205,.265),vec3(.050,.066,.135),smoothstep(0.,.4,t)); c=mix(c,vec3(.020,.028,.066),smoothstep(.35,1.,t));
  float a=uTime*.0035; vec2 o=vec2(-.12,.5); vec2 q=p-o; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; c+=vec3(.87,.89,1.)*(sky(q)+.5*stars(q+9.,95.,.24))*smoothstep(.02,.35,t);
  // Curtains of light, slow enough to miss
  for(int i=0;i<2;i++){ float k=float(i); float x=p.x*1.5+k*.7; float base=.60+.075*k+.055*sin(x*3.1+uTime*.045+k*2.)+.035*sin(x*6.7-uTime*.06); float h=p.y-base; float ray=.5+.5*noise(vec2(x*20.+3.*sin(uTime*.05+x*2.),uTime*.09+k*5.)); float v=smoothstep(-.012,.022,h)*exp(-max(h,0.)*(9.-2.*k))*ray*(.45+.55*noise(vec2(x*2.2-uTime*.035,k*4.))); c+=mix(vec3(.20,.46,.47),vec3(.50,.40,.72),smoothstep(0.,.17,h))*v*.44; }
  return c;
}
void main(){
  vec2 p=space(); p.y-=.075; float shore=.5; vec3 c;
  float hill=shore+.012+.055*noise(vec2(p.x*3.2+4.,2.))+.012*noise(vec2(p.x*15.,7.)); 
  if(p.y>shore){ c=heaven(p); c=mix(c,vec3(.024,.036,.062),smoothstep(.001,-.001,p.y-hill)); }
  else { float d=shore-p.y; vec2 q=vec2(p.x,shore+d); q.x+=(noise(vec2(p.x*7.,p.y*70.+uTime*.25))-.5)*.018*smoothstep(0.,.2,d); q.y+=(noise(vec2(p.x*4.,p.y*48.-uTime*.2))-.5)*.030*smoothstep(0.,.25,d);
    c=heaven(q)*.62; c=mix(c,vec3(.018,.028,.050),smoothstep(.004,-.004,q.y-hill)); c=mix(c,vec3(.035,.055,.090),smoothstep(0.,.5,d)*.6); c+=vec3(.14,.18,.22)*exp(-d*70.)*.35; }
`+TAIL;

export const environmentFragments = [ocean, rain, forest, cabin, silent];

// Shown behind the controls when WebGL is unavailable.
export const environmentGradients = [
  'radial-gradient(circle at 50% 24%, #d9d5dc 0 6%, #4b5470 7%, transparent 34%), linear-gradient(#0a1020, #1b2a40 48%, #122234 49%, #0a1322)',
  'radial-gradient(circle at 60% 20%, #4a5068, transparent 40%), linear-gradient(#0c1424, #22323f 60%, #0d1623)',
  'radial-gradient(circle at 45% 20%, #cfcbd2 0 5%, #3f4c60 6%, transparent 36%), linear-gradient(#0c1528, #2a3c49 55%, #070d17)',
  'radial-gradient(circle at 50% 44%, #c98147, #4a3440 9%, transparent 30%), linear-gradient(#0b1122, #2c3650 50%, #1b2438)',
  'radial-gradient(ellipse at 40% 36%, #4a5b78, transparent 50%), linear-gradient(#070b18, #253d4a 50%, #0b1424)',
];
