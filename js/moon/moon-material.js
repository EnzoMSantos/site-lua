// GLSL for the Moon, the sky behind it and the stars.
export const NOISE = /* glsl */`
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 hash2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0.,a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.03+vec2(17.3,9.1); a*=.5; } return v; }
float dither(){ return (hash(gl_FragCoord.xy)-.5)/255.; }
`;

export const moonVertex = /* glsl */`
varying vec2 vUv; varying vec3 vPos;
void main(){ vUv=uv; vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

// Lunar soil scatters light back towards the Sun, so a full Moon looks flat instead of ball-shaded.
// The Lommel-Seeliger term models that. A share of Lambert keeps the sphere readable.
export const moonFragment = /* glsl */`
#define PI 3.14159265
uniform sampler2D uColor, uRelief;
uniform vec3 uSun, uEarth, uAmbient;
uniform float uReliefAmount, uExposure, uDim, uEarthshine;
varying vec2 vUv; varying vec3 vPos;
const float HEIGHT=.023; // 20 km of relief in lunar radii, doubled like the normal map

#if SHADOW_STEPS > 0
float terrain(vec3 q){ vec2 uv=vec2(.5+atan(-q.z,q.x)/(2.*PI), .5+asin(clamp(q.y,-1.,1.))/PI); return textureLod(uRelief,uv,0.).b*HEIGHT; }
float castShadow(vec3 p,float jitter){
  float base=terrain(p)+.0006, s=1.;
  for(int i=0;i<SHADOW_STEPS;i++){
    float t=(float(i)+.35+jitter*.65)/float(SHADOW_STEPS); t=.004+.13*t*t;
    vec3 q=p*(1.+base)+uSun*t; float r=length(q);
    s=min(s,.5+(r-1.-terrain(q/r))*26./(t+.02));
  }
  return clamp(s,0.,1.);
}
#endif
float hashN(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }

void main(){
  vec3 p=normalize(vPos), V=normalize(cameraPosition-vPos);
  vec3 east=normalize(vec3(p.z,0.,-p.x)+vec3(1e-5,0.,0.)), north=cross(p,east);
  vec3 albedo=texture2D(uColor,vUv).rgb;
  vec2 s=texture2D(uRelief,vUv).rg*2.-1.;
  s/=sqrt(max(.05,1.-dot(s,s)));
  vec3 N=normalize(p+(east*s.x+north*s.y)*uReliefAmount);
  float g=dot(p,uSun), mu0=max(dot(N,uSun),0.), mu=max(dot(N,V),.04);
  float seeliger=2.*mu0/(mu0+mu+1e-3);
  float light=mix(mu0,seeliger,.62)*smoothstep(-.035,.075,g);
  #if SHADOW_STEPS > 0
  if(g>-.04&&g<.42) light*=mix(castShadow(p,hashN(gl_FragCoord.xy)),1.,smoothstep(.3,.42,g));
  #endif
  // Stretch the narrow range of lunar albedo a little so maria and highlands separate.
  float lum=dot(albedo,vec3(.2126,.7152,.0722));
  vec3 tint=mix(vec3(lum),albedo,1.25);
  tint*=pow(lum/.2+.02,.5);
  vec3 sunlit=tint*light*vec3(1.,.975,.94)*uExposure;
  // Earthshine: blue light from our own planet, only on the near side, strongest around new moon.
  vec3 shine=tint*vec3(.62,.74,1.)*uEarthshine*max(dot(N,uEarth),0.);
  vec3 c=(sunlit+shine)*uDim;
  c=c*(1.+c*.12)/(1.+c); // soft shoulder tone curve
  c+=uAmbient*(1.-smoothstep(0.,.5,light));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;

export const screenVertex = /* glsl */`
varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

// Works directly in display colours: the gradient is authored in sRGB and dithered to avoid banding.
export const skyFragment = /* glsl */`
uniform vec2 uRes, uMoon, uLight, uParallax;
uniform float uTime, uMoonR, uGlow, uLand, uStars, uClose;
uniform vec3 uTop, uMid, uLow, uHaze;
uniform vec4 uMeteor; uniform float uMeteorA;
varying vec2 vUv;
${NOISE}
float ridge(float x,float seed,float rough){ return noise(vec2(x*1.1+seed,seed))*.62+noise(vec2(x*2.7+seed,seed+4.))*.28+noise(vec2(x*9.+seed,seed+9.))*.1*rough+noise(vec2(x*46.+seed,3.))*.02*rough; }
void main(){
  vec2 p=vec2(vUv.x*uRes.x/uRes.y,vUv.y), m=vec2(uMoon.x*uRes.x/uRes.y,uMoon.y);
  float y=vUv.y;
  vec3 c=mix(uLow,uMid,smoothstep(.1,.46,y)); c=mix(c,uTop,smoothstep(.4,1.,y));
  // A faint river of distant light crossing the sky
  vec2 q=p-uParallax*.012; float band=dot(q-vec2(.18,.62),normalize(vec2(-.62,.78)));
  float river=exp(-band*band*26.)*(.35+.9*fbm(q*3.1+3.)); river*=smoothstep(.22,.55,y);
  c+=uHaze*river*.15*uStars;
  // Slow haze
  float h=fbm(vec2(p.x*1.5-uTime*.004,p.y*2.7)+uParallax*.02);
  c=mix(c,uHaze,.10*smoothstep(.35,.85,h)*(1.-y*.5));
  // Moonlight scattered in the air, stronger on the sunlit side of the disc
  vec2 d=p-m; float r=length(d)/max(uMoonR,1e-4); vec2 dn=d/max(length(d),1e-4);
  float side=clamp(.62+.5*dot(dn,uLight)*min(r,1.),0.,1.);
  float glow=(.30*exp(-max(r-.96,0.)*3.4)+.19*exp(-max(r-1.,0.)*.95))*side;
  c+=vec3(.66,.64,.80)*glow*uGlow;
  c+=vec3(.42,.40,.56)*.10*uGlow*exp(-r*.42);
  // Thin clouds resting on the horizon
  float cl=smoothstep(.5,.86,fbm(vec2(p.x*2.2+uTime*.006,p.y*9.)+7.))*smoothstep(.12,.2,y)*smoothstep(.42,.24,y);
  c=mix(c,uHaze*1.12,cl*.2);
  if(uMeteorA>0.){ vec2 a=vec2(uMeteor.x*uRes.x/uRes.y,uMeteor.y), b=uMeteor.zw, pa=p-a; float t=clamp(dot(pa,b)/dot(b,b),0.,1.); float w=length(pa-b*t); c+=vec3(.9,.9,1.)*uMeteorA*(1.-t)*(1.-t)*smoothstep(.0022,.0,w); }
  // Far hills
  if(uLand>.001){
    float x=p.x+uParallax.x*.01; float moonside=exp(-abs(p.x-m.x)*2.2)*uGlow;
    float h1=.150+.085*ridge(x*1.5,2.7,.35), h2=.098+.080*ridge(x*1.8+uParallax.x*.012,8.1,.7), h3=.038+.075*ridge(x*2.3+uParallax.x*.03,15.4,1.);
    float px=1.4/uRes.y; vec3 base=mix(uLow,uTop,.35);
    float mist=fbm(vec2(p.x*2.6+uTime*.012,y*8.));
    vec3 l1=mix(base,uHaze,.16+.12*moonside), l2=mix(base*.72,uHaze,.05+.05*moonside), l3=mix(base*.34,uTop,.3);
    c=mix(c,l1+uHaze*.12*mist*smoothstep(.07,.0,h1-y),uLand*smoothstep(px,-px,y-h1));
    c=mix(c,l2+uHaze*.15*mist*smoothstep(.0,.10,h2-y),uLand*smoothstep(px,-px,y-h2));
    c=mix(c,l3,uLand*smoothstep(px,-px,y-h3));
  }
  c*=1.-.38*uClose;
  gl_FragColor=vec4(c+dither(),1.);
}`;

export const starVertex = /* glsl */`
attribute vec4 aStar; attribute vec3 aTint; // aStar: depth, size, phase, kind (0 star, 1 drifting mote)
uniform vec2 uRes, uParallax, uMoon; uniform float uTime, uPixel, uStars, uMoonR, uTwinkle, uClose;
varying vec4 vColor; varying float vSoft;
void main(){
  vec2 p=position.xy; float mote=aStar.w;
  p+=uParallax*aStar.x*.035;
  p.x+=mote*(sin(uTime*.05+aStar.z*6.)*.12); p.y+=mote*(fract(uTime*.006+aStar.z)*2.6-1.3-p.y);
  p*=1.+uClose*aStar.x*.22;
  float asp=uRes.x/uRes.y; vec2 s=asp<1.?vec2(p.x/ max(asp,.45)*.62,p.y):vec2(p.x,p.y*mix(1.,1.15,step(1.4,asp)));
  gl_Position=vec4(s,0.,1.);
  float tw=1.-uTwinkle*(.16+.3*aStar.x)*(.5+.5*sin(uTime*(.5+aStar.z*1.7)+aStar.z*40.));
  float y=s.y*.5+.5, air=mix(smoothstep(.13,.5,y),1.,uClose);
  vec2 d=(vec2(s.x*.5+.5,y)-uMoon)*vec2(asp,1.); float glare=smoothstep(.95,2.1,length(d)/max(uMoonR,1e-4));
  float a=tw*air*mix(.25,1.,glare)*uStars*(1.+uClose*.5);
  a=mix(a,.16*uStars*sin(3.1416*clamp(y,0.,1.)),mote);
  vColor=vec4(aTint,a); vSoft=mix(step(3.4,aStar.y),2.,mote);
  gl_PointSize=max(1.4,aStar.y*uPixel*mix(1.,3.2,step(3.4,aStar.y)));
}`;
export const starFragment = /* glsl */`
varying vec4 vColor; varying float vSoft;
void main(){
  float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard;
  float a=vSoft<.5?smoothstep(1.,.25,r):vSoft<1.5?(smoothstep(.34,.12,r)+.22*pow(1.-r,2.6)):.7*pow(1.-r,2.);
  gl_FragColor=vec4(vColor.rgb,a*vColor.a);
}`;
