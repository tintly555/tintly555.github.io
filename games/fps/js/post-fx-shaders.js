import { BOSS_WATER_GLSL, BOSS_WATER_Y, TEMPLE_WATER_GLSL, TEMPLE_WATER_Y } from "./water-shape.js";

export const VERTEX = `
  varying vec2 vUv;
  void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }
`;

const DEPTH = `
  uniform sampler2D tDepth;
  uniform mat4 uInverseProjection,uProjection,uCameraWorld;
  uniform vec2 uPixel;
  float depthAt(vec2 uv){ return texture2D(tDepth,uv).r; }
  bool onScreen(vec2 uv){return all(greaterThan(uv,vec2(.001)))&&all(lessThan(uv,vec2(.999)));}
  vec3 viewPosition(vec2 uv,float z){
    vec4 p=uInverseProjection*vec4(uv*2.-1.,z*2.-1.,1.);
    return p.xyz/p.w;
  }
  float eyeDepth(float z){return 1./(uInverseProjection[2].w*(z*2.-1.)+uInverseProjection[3].w);}
  vec2 screenPosition(vec3 p){vec4 c=uProjection*vec4(p,1.);return c.xy/c.w*.5+.5;}
  float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
  float hash(vec2 v){return fract(52.9829189*fract(dot(v,vec2(.06711056,.00583715))));}
`;

// Ambient occlusion and sunlight in the air, at a fraction of the frame's size.
// SLICES, STEPS (occlusion taps each way) and AIR_STEPS (0: no baked sun to march) are set per tier.
export const LIGHTING = `
  varying vec2 vUv;
  uniform float uAO,uShafts;
  uniform vec3 uSunDir;
  ${DEPTH}
  #if AIR_STEPS > 0
  uniform highp sampler2DShadow uSunMap;
  uniform mat4 uSunMatrix;
  #endif

  // Horizon-based occlusion with the cosine-weighted integral (GTAO, Jimenez et al. 2016): in each slice through the
  // view ray, find how high the surroundings rise on both sides and integrate the sky left between them.
  float occlusion(vec3 p,float raw,float noise,float noise2){
    vec2 dx=vec2(uPixel.x*2.,0.),dy=vec2(0.,uPixel.y*2.);
    float dr=depthAt(vUv+dx), dl=depthAt(vUv-dx), dt=depthAt(vUv+dy), db=depthAt(vUv-dy);
    vec3 right=abs(dr-raw)<abs(dl-raw)?viewPosition(vUv+dx,dr)-p:p-viewPosition(vUv-dx,dl);
    vec3 top=abs(dt-raw)<abs(db-raw)?viewPosition(vUv+dy,dt)-p:p-viewPosition(vUv-dy,db);
    vec3 n=normalize(cross(right,top)+vec3(0.,0.,1e-7)), v=normalize(-p);
    float radius=mix(.62,1.5,smoothstep(3.,27.,-p.z));
    vec2 reach=min(vec2(uProjection[0].x,uProjection[1].y)*radius/max(1.,-p.z)*.5,vec2(.11,.15));
    float visible=0.;
    for(int s=0;s<SLICES;s++){
      float phi=(float(s)+noise)*3.14159265/float(SLICES);
      vec2 dir=vec2(cos(phi),sin(phi));
      vec3 along=vec3(dir,0.), across=normalize(cross(along,v)), tangent=along-v*dot(along,v);
      vec3 pn=n-across*dot(n,across);
      float ln=max(length(pn),1e-4), g=sign(dot(tangent,pn))*acos(clamp(dot(pn,v)/ln,-1.,1.));
      vec2 h=vec2(-1.);
      for(int j=0;j<STEPS;j++){
        float r=(float(j)+noise2*.9+.1)/float(STEPS); r*=r*.55+.45;
        for(int k=0;k<2;k++){
          vec2 uv=vUv+dir*reach*(k==0?-r:r);
          if(!onScreen(uv))continue;
          float dep=depthAt(uv);
          if(dep>=.999999)continue;
          vec3 d=viewPosition(uv,dep)-p;
          float len=length(d), c=mix(-1.,dot(d,v)/max(len,1e-4),(1.-smoothstep(radius*.35,radius*1.15,len))*smoothstep(.008,.04,len));
          if(k==0)h.x=max(h.x,c);else h.y=max(h.y,c);
        }
      }
      float h0=g+max(-acos(clamp(h.x,-1.,1.))-g,-1.5707963), h1=g+min(acos(clamp(h.y,-1.,1.))-g,1.5707963);
      visible+=ln*.25*(-cos(2.*h0-g)+cos(g)+2.*h0*sin(g)-cos(2.*h1-g)+cos(g)+2.*h1*sin(g));
    }
    float ao=1.-clamp(visible/float(SLICES),0.,1.);
    return clamp(ao*1.15,0.,.85)*(1.-smoothstep(34.,80.,-p.z))*smoothstep(.70,1.40,-p.z);
  }

  #if AIR_STEPS > 0
  // Sunlight scattered by the dust and damp between the eye and the scene, marched through the baked sun map: beams
  // stand where the light really comes through leaves, windows and roofs, seen from any side, sun in view or not.
  float air(vec3 p,float noise){
    vec3 eye=uCameraWorld[3].xyz, ray=mat3(uCameraWorld)*p;
    float len=length(ray), far=min(len,110.);
    ray/=max(len,1e-4);
    float sum=0., last=0.;
    for(int i=0;i<AIR_STEPS;i++){
      float u=(float(i)+1.)/float(AIR_STEPS), next=far*u*sqrt(u), t=mix(last,next,noise);
      vec3 q=(uSunMatrix*vec4(eye+ray*t,1.)).xyz;
      float lit=q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<1.?texture(uSunMap,vec3(q.xy,q.z-.0006)):1.;
      sum+=lit*exp(-t*.014)*(next-last);
      last=next;
    }
    float c=dot(ray,uSunDir);
    float phase=.42*.51/pow(1.49-1.4*c,1.5)+.05;
    return sum*.014*phase;
  }
  #endif

  void main(){
    float raw=depthAt(vUv), eye=eyeDepth(raw);
    vec3 p=viewPosition(vUv,raw);
    float n1=hash(gl_FragCoord.xy), n2=hash(gl_FragCoord.yx+vec2(47.3,17.7));
    float ao=uAO>0.&&raw<.999999&&eye>.68&&eye<80.?occlusion(p,raw,n1,n2):0.;
    float beams=0.;
    #if AIR_STEPS > 0
    if(uShafts>0.)beams=air(p,n1)*uShafts;
    #endif
    gl_FragColor=vec4(ao,beams,min(eye,650.),1.);
  }
`;

// Takes the grain out of the pass above without crossing an edge: a 4 x 4 neighbourhood weighted by depth.
export const LIGHTING_BLUR = `
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  uniform vec2 uTexel;
  void main(){
    vec4 c=texture2D(tDiffuse,vUv);
    vec2 sum=c.rg; float total=1.;
    for(int y=0;y<4;y++)for(int x=0;x<4;x++){
      vec4 s=texture2D(tDiffuse,vUv+(vec2(float(x),float(y))-1.5)*uTexel);
      float w=exp(-abs(s.b-c.b)*5./max(.6,c.b*.06));
      sum+=s.rg*w; total+=w;
    }
    gl_FragColor=vec4(sum/total,c.b,1.);
  }
`;

const WATER_MASK = `
  uniform int uWater;
  ${TEMPLE_WATER_GLSL}
  ${BOSS_WATER_GLSL}
  float waterBank(vec3 world){
    if(uWater==2&&abs(world.y-${BOSS_WATER_Y})<.014)return bossWaterBank(world.xz);
    if(uWater==1&&abs(world.y-${TEMPLE_WATER_Y})<.029)return templeBank(world.xz);
    return -2.;
  }
`;

export const REFLECTION = `
  varying vec2 vUv;
  uniform sampler2D tScene;
  uniform float uWaterTime;
  uniform int uRaySteps;
  ${DEPTH}
  ${WATER_MASK}

  void main(){
    gl_FragColor=vec4(0.);
    float depth=depthAt(vUv);
    if(depth>=.999999)return;
    vec3 p=viewPosition(vUv,depth);
    if(-p.z>86.)return;
    vec3 world=(uCameraWorld*vec4(p,1.)).xyz;
    float bank=waterBank(world);
    if(bank<-.02)return;
    vec2 slope=uWater==1?waterSlope(world.xz,uWaterTime):vec2(0.);
    vec3 n=normalize(transpose(mat3(uCameraWorld))*normalize(vec3(slope.x,1.,slope.y)));
    vec3 incoming=normalize(p);
    vec3 ray=reflect(incoming,n);
    float fres=.03+.97*pow(1.-clamp(dot(-incoming,n),0.,1.),4.5);
    vec3 origin=p+n*.075;
    float previous=.15;
    float limit=min(26.,max(8.,-p.z*.96+9.));
    for(int i=1;i<=28;i++){
      if(i>uRaySteps)break;
      float a=float(i)/float(uRaySteps);
      float distance=mix(.22,limit,a*a);
      vec3 q=origin+ray*distance;
      if(q.z>-.15)break;
      vec2 uv=screenPosition(q);
      if(!onScreen(uv))break;
      float raw=depthAt(uv), gap=-q.z-eyeDepth(raw);
      if(raw<.999999&&gap>=0.&&gap<1.75){
        float lo=previous,hi=distance;
        for(int j=0;j<4;j++){
          float mid=(lo+hi)*.5;
          vec3 m=origin+ray*mid;
          vec2 sampleUv=screenPosition(m);
          if(-m.z>eyeDepth(depthAt(sampleUv)))hi=mid;else lo=mid;
        }
        q=origin+ray*hi; uv=screenPosition(q);
        raw=depthAt(uv); gap=-q.z-eyeDepth(raw);
        vec3 hit=(uCameraWorld*vec4(viewPosition(uv,raw),1.)).xyz;
        if(raw<.999999&&abs(gap)<.33&&hit.y>world.y+.085&&hi>.26){
          vec2 border=min(uv,1.-uv);
          float edge=smoothstep(0.,.12,min(border.x,border.y));
          float weight=edge*(1.-smoothstep(limit*.68,limit,hi))*smoothstep(0.,.28,bank);
          weight*=mix(.17,1.,fres)*(1.-smoothstep(52.,86.,-p.z));
          vec3 reflected=texture2D(tScene,uv).rgb*.69;
          gl_FragColor=vec4(min(reflected,vec3(6.))*weight,weight);
          return;
        }
      }
      previous=distance;
    }
  }
`;

export const METER = `
  varying vec2 vUv;
  uniform sampler2D tScene;
  void main(){
    vec3 col=texture2D(tScene,vUv).rgb;
    float l=max(.002,dot(col,vec3(.2126,.7152,.0722)));
    gl_FragColor=vec4(clamp((log2(l)+8.)/12.,0.,1.),smoothstep(1.,4.,l),0.,1.);
  }
`;

export const ADAPT = `
  uniform sampler2D tMeter,tPrevious;
  uniform float uDelta,uReset,uHighlightGuard,uCap;
  void main(){
    vec2 meter=textureLod(tMeter,vec2(.5),5.).rg;
    float logAverage=meter.r*12.-8.;
    // Meter the whole frame around middle gray: brighter average luminance must
    // produce a smaller exposure multiplier; darker luminance must produce a larger one.
    float target=clamp(exp2(-2.473931-logAverage),.12,uCap);
    // A small luminous strip against a dark ceiling hardly changes the log mean.
    // Also meter the proportion of bright pixels before the bloom pass.
    float coverage = smoothstep(.004,.09,meter.g) * uHighlightGuard;
    target = min(target, mix(1.7,.38,coverage));
    float prev=texture2D(tPrevious,vec2(.5)).r;
    // Let exposure settle gently as the view moves between lamps and darker spaces.
    // Darkening stays quicker than brightening so a bright frame cannot wash out the scene.
    float rate=target<prev?4.5:1.8;
    float e=mix(prev,target,max(uReset,1.-exp(-uDelta*rate)));
    gl_FragColor=vec4(e,0.,0.,1.);
  }
`;

export const COMPOSITE = `
  varying vec2 vUv;
  uniform sampler2D tDiffuse,tLighting,tReflection,tExposure;
  uniform float uAOAmount,uSSR,uShafts,uFlare,uAdapt;
  uniform vec2 uLightTexel;
  uniform vec3 uSun,uSunColor;
  ${DEPTH}
  ${WATER_MASK}

  void main(){
    vec3 col=texture2D(tDiffuse,vUv).rgb;
    if(uAOAmount>0.||uShafts>0.){
      float eye=eyeDepth(depthAt(vUv));
      float a=0., beams=0., sum=0.;
      for(int i=0;i<4;i++){
        vec2 signCorner=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.);
        vec4 s=texture2D(tLighting,vUv+signCorner*uLightTexel*.45);
        float w=exp(-abs(s.b-min(eye,650.))*4./max(1.,eye*.09))+1e-4;
        sum+=w; a+=s.r*w; beams+=s.g*w;
      }
      // The dark is the colour of what it lies on, not grey: light that bounces about in a corner takes its tint.
      float shade=min(.36,a/sum*uAOAmount*.79);
      vec3 tint=col/max(luma(col),1e-3);
      col*=1.-shade*mix(vec3(1.),clamp(1.5-.5*tint,.75,1.1),.6);
      col+=uSunColor*beams/sum;
    }
    if(uSSR>0.){
      float raw=depthAt(vUv);
      if(raw<.999999){
        vec3 wp=(uCameraWorld*vec4(viewPosition(vUv,raw),1.)).xyz;
        if(waterBank(wp)>-.015){
          vec4 r=texture2D(tReflection,vUv);
          col=mix(col,r.rgb/max(.001,r.a),r.a*uSSR*.9);
        }
      }
    }
    if(uSun.z>0.&&uFlare>0.&&onScreen(uSun.xy)){
      float sky=step(.999999,depthAt(uSun.xy));
      float vis=sky*smoothstep(1.25,5.,luma(texture2D(tDiffuse,uSun.xy).rgb))*uSun.z;
      vec2 d=(vUv-uSun.xy)*vec2(uPixel.y/uPixel.x,1.);
      float bloom=exp(-length(d)*25.)*.38+exp(-dot(d,d)*6600.)*.44;
      vec2 axis=vec2(.5)-uSun.xy;
      float ghost=0.;
      for(int i=1;i<4;i++){
        vec2 g=(vUv-uSun.xy-axis*(.68+float(i)*.53))*vec2(uPixel.y/uPixel.x,1.);
        float rad=length(g), ring=exp(-abs(rad-.020*float(i))*180.);
        ghost+=ring*.036+exp(-rad*64.)*.031;
      }
      col+=(uSunColor*bloom+vec3(.52,.78,.75)*ghost)*vis*uFlare;
    }
    if(uAdapt>0.){
      // Only true shadows (very low luminance) respond more than the rest: a shadow drops further when the eye
      // darkens. Mid-dark surfaces such as water keep the ordinary exposure response.
      float e=max(texture2D(tExposure,vec2(.5)).r,.001);
      float L=dot(col,vec3(.2126,.7152,.0722));
      float k=mix(1.4,1.,smoothstep(0.,.15,L));
      col*=mix(1.,pow(e,k),uAdapt);
    }
    gl_FragColor=vec4(col,1.);
  }
`;

// Film grain on the developed image, as on film: dye clouds a pixel or two across (two octaves of value noise, four
// layers of it in one texture), strongest in the mid-tones and shadows, thinning in the highlights, mostly in
// brightness with a little colour in each layer. Drawn fresh every frame by jumping to another part of the sheet.
const GRAIN = `
  uniform sampler2D tGrain;
  uniform float uGrain,uGrainSize;
  uniform vec2 uGrainSeed;
  vec3 grain(vec3 col){
    if(uGrain<=0.)return col;
    vec4 g=texture2D(tGrain,(gl_FragCoord.xy/uGrainSize+uGrainSeed)/128.)-.5;
    float l=clamp(dot(col,vec3(.2126,.7152,.0722)),0.,1.);
    float response=(.45+2.2*l*(1.-l))*(1.-.55*l*l);
    return col+(vec3(g.r)+g.gba*.3)*uGrain*.34*response;
  }
`;

// Tone mapping by three's own curves (OPERATOR names the function), then sRGB.
const TONE_GLSL = `
  #include <tonemapping_pars_fragment>
  vec3 develop(vec3 hdr){return sRGBTransferOETF(vec4(clamp(OPERATOR(max(hdr,0.)),0.,1.),1.)).rgb;}
`;
export const TONE = `
  varying vec2 vUv;
  uniform sampler2D tDiffuse,tBloom;
  uniform float uBloom;
  ${TONE_GLSL}
  void main(){gl_FragColor=vec4(develop(texture2D(tDiffuse,vUv).rgb+texture2D(tBloom,vUv).rgb*uBloom),1.);}
`;

// Bloom: halve the picture six times, then add the small ones back up through a wide tent. A smooth halo with a long
// tail, and no box edges or flicker from a single hot pixel (the first step weighs each group by its brightness).
export const BLOOM_DOWN = `
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  uniform vec2 uTexel;
  uniform float uThreshold;
  vec3 at(float x,float y){return texture2D(tDiffuse,vUv+vec2(x,y)*uTexel).rgb;}
  float heavy(vec3 c){return 1./(1.+dot(c,vec3(.2126,.7152,.0722)));}
  void main(){
    vec3 a=at(-2.,-2.),b=at(0.,-2.),c=at(2.,-2.),d=at(-2.,0.),e=at(0.,0.),f=at(2.,0.),g=at(-2.,2.),h=at(0.,2.),i=at(2.,2.);
    vec3 j=at(-1.,-1.),k=at(1.,-1.),l=at(-1.,1.),m=at(1.,1.);
    vec3 o0=(j+k+l+m)*.25, o1=(a+b+d+e)*.25, o2=(b+c+e+f)*.25, o3=(d+e+g+h)*.25, o4=(e+f+h+i)*.25;
    #if FIRST
    float w0=.5*heavy(o0),w1=.125*heavy(o1),w2=.125*heavy(o2),w3=.125*heavy(o3),w4=.125*heavy(o4);
    vec3 col=(o0*w0+o1*w1+o2*w2+o3*w3+o4*w4)/(w0+w1+w2+w3+w4);
    float lum=dot(col,vec3(.2126,.7152,.0722));
    col*=smoothstep(uThreshold*.9,uThreshold*1.12,lum);
    gl_FragColor=vec4(min(col,vec3(60.)),1.);
    #else
    gl_FragColor=vec4(o0*.5+(o1+o2+o3+o4)*.125,1.);
    #endif
  }
`;
export const BLOOM_UP = `
  varying vec2 vUv;
  uniform sampler2D tDiffuse,tFine;
  uniform vec2 uTexel;
  uniform float uKeep;
  vec3 at(float x,float y){return texture2D(tDiffuse,vUv+vec2(x,y)*uTexel).rgb;}
  void main(){
    vec3 s=at(0.,0.)*4.+(at(-1.,0.)+at(1.,0.)+at(0.,-1.)+at(0.,1.))*2.+at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.);
    gl_FragColor=vec4(texture2D(tFine,vUv).rgb*uKeep+s*.0625,1.);
  }
`;

// The finished picture to the screen's own size. Smaller than the screen: an edge-directed filter (after AMD's FSR 1
// EASU): the kernel turns along edges and stretches down them, so they stay sharp where a plain stretch would blur
// them. Larger (HUGE): every screen pixel averages the pixels under it.
export const RESIZE = `
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  uniform vec2 uFrom,uTo;
  ${GRAIN}
  vec3 px(ivec2 p){return texelFetch(tDiffuse,clamp(p,ivec2(0),ivec2(uFrom)-1),0).rgb;}
  float lum(vec3 c){return c.r*.5+c.b*.5+c.g;}
  void edge(inout vec2 dir,inout float len,float w,float a,float b,float c,float d,float e){
    float x=d-b, y=e-a;
    dir+=vec2(x,y)*w;
    float lx=clamp(abs(x)/max(max(abs(d-c),abs(c-b)),1e-5),0.,1.), ly=clamp(abs(y)/max(max(abs(e-c),abs(c-a)),1e-5),0.,1.);
    len+=(lx*lx+ly*ly)*w;
  }
  void tap(inout vec4 sum,vec2 off,vec2 dir,vec2 len,float lob,float clp,vec3 c){
    vec2 v=vec2(dot(off,dir),dot(off,vec2(-dir.y,dir.x)))*len;
    float d2=min(dot(v,v),clp), wb=.4*d2-1., wa=lob*d2-1.;
    wb*=wb; wa*=wa; wb=1.5625*wb-.5625;
    sum+=vec4(c,1.)*wb*wa;
  }
  void main(){
    vec3 col;
    if(uFrom.x>uTo.x*1.02){
      vec2 r=uFrom/uTo*.25/uFrom;
      col=(texture2D(tDiffuse,vUv+vec2(-r.x,-r.y)).rgb+texture2D(tDiffuse,vUv+vec2(r.x,-r.y)).rgb
        +texture2D(tDiffuse,vUv+vec2(-r.x,r.y)).rgb+texture2D(tDiffuse,vUv+r).rgb)*.25;
    }else{
      vec2 pp=gl_FragCoord.xy*uFrom/uTo-.5, fp=floor(pp); pp-=fp;
      ivec2 o=ivec2(fp);
      vec3 b=px(o+ivec2(0,-1)),c=px(o+ivec2(1,-1)),e=px(o+ivec2(-1,0)),f=px(o),g=px(o+ivec2(1,0)),h=px(o+ivec2(2,0));
      vec3 i=px(o+ivec2(-1,1)),j=px(o+ivec2(0,1)),k=px(o+ivec2(1,1)),l=px(o+ivec2(2,1)),n=px(o+ivec2(0,2)),q=px(o+ivec2(1,2));
      float lb=lum(b),lc=lum(c),le=lum(e),lf=lum(f),lg=lum(g),lh=lum(h),li=lum(i),lj=lum(j),lk=lum(k),ll=lum(l),ln=lum(n),lq=lum(q);
      vec2 dir=vec2(0.); float len=0.;
      edge(dir,len,(1.-pp.x)*(1.-pp.y),lb,le,lf,lg,lj);
      edge(dir,len,pp.x*(1.-pp.y),lc,lf,lg,lh,lk);
      edge(dir,len,(1.-pp.x)*pp.y,lf,li,lj,lk,ln);
      edge(dir,len,pp.x*pp.y,lg,lj,lk,ll,lq);
      float d=dot(dir,dir);
      dir=d<1./32768.?vec2(1.,0.):dir*inversesqrt(d);
      len*=.5; len*=len;
      float stretch=1./max(abs(dir.x),abs(dir.y));
      vec2 len2=vec2(1.+(stretch-1.)*len,1.-.5*len);
      float lob=.5-.29*len, clp=1./lob;
      vec4 sum=vec4(0.);
      tap(sum,vec2(0.,-1.)-pp,dir,len2,lob,clp,b); tap(sum,vec2(1.,-1.)-pp,dir,len2,lob,clp,c);
      tap(sum,vec2(-1.,1.)-pp,dir,len2,lob,clp,i); tap(sum,vec2(0.,1.)-pp,dir,len2,lob,clp,j);
      tap(sum,vec2(0.,0.)-pp,dir,len2,lob,clp,f); tap(sum,vec2(-1.,0.)-pp,dir,len2,lob,clp,e);
      tap(sum,vec2(1.,1.)-pp,dir,len2,lob,clp,k); tap(sum,vec2(2.,1.)-pp,dir,len2,lob,clp,l);
      tap(sum,vec2(2.,0.)-pp,dir,len2,lob,clp,h); tap(sum,vec2(1.,0.)-pp,dir,len2,lob,clp,g);
      tap(sum,vec2(1.,2.)-pp,dir,len2,lob,clp,q); tap(sum,vec2(0.,2.)-pp,dir,len2,lob,clp,n);
      col=clamp(sum.rgb/sum.w,min(min(f,g),min(j,k)),max(max(f,g),max(j,k)));
    }
    gl_FragColor=vec4(clamp(grain(col),0.,1.),1.);
  }
`;

export const GRADE = `
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  uniform float uVignette,uFringe,uSaturation,uContrast,uWeak;
  uniform float uDOF,uMotion,uDistortion,uPanini,uSplit,uBalance,uWhitePoint;
  ${GRAIN}
  #if INLINE_TONE
  // The scene and its bloom, developed here: one full-screen pass fewer than a tone-mapping pass of its own.
  ${TONE_GLSL}
  uniform sampler2D tBloom;
  uniform float uBloom;
  #endif
  vec3 scene(vec2 uv){return texture2D(tDiffuse,uv).rgb;}
  uniform vec3 uWhiteBalance,uTint,uLift,uGamma,uGain,uCurveRGB,uShadow,uHighlight,uMixR,uMixG,uMixB;
  uniform vec4 uCurve;
  uniform mat4 uPreviousVP;
  ${DEPTH}

  vec2 lens(vec2 uv){
    vec2 xy=(uv-.5)*2.;
    if(uPanini>0.){
      float d=uPanini;
      vec2 tanHalf=1./vec2(uProjection[0].x,uProjection[1].y);
      float c=inversesqrt(1.+tanHalf.x*tanHalf.x);
      float s=(d+1.)*c/(d+c);
      float x=xy.x*tanHalf.x*s;
      float a=d+1.;
      float t=x*a/(a+sqrt(max(.001,a*a-(d*d-1.)*x*x)));
      float cosTheta=(1.-t*t)/(1.+t*t);
      xy.x=(2.*t)/(1.-t*t)/tanHalf.x;
      xy.y*=s*(d+cosTheta)/(a*cosTheta);
    }
    if(abs(uDistortion)>.001){
      float r2=dot(xy,xy);
      xy*= (1.+uDistortion*r2*.26)/max(1.,1.+uDistortion*.52);
    }
    return clamp(xy*.5+.5,uPixel,1.-uPixel);
  }

  float channelCurve(float x,float mid){
    return abs(mid-.5)<.0001?x:pow(x,-log2(mid));
  }
  float curveSlope(float a,float b){
    return a*b>0.?2.*a*b/(a+b):0.;
  }
  float curveSegment(float a,float b,float m,float n,float t){
    return mix(a,b,t*t*(3.-2.*t))+t*(1.-t)*(m*(1.-t)-n*t);
  }
  float curve(float v){
    float x=clamp(v,0.,1.)*4.;
    float f=fract(x), segment=floor(x);
    vec4 d=vec4(uCurve.yzw,uWhitePoint)-uCurve;
    float m1=curveSlope(d.x,d.y),m2=curveSlope(d.y,d.z),m3=curveSlope(d.z,d.w);
    if(segment<1.)return curveSegment(uCurve.x,uCurve.y,d.x,m1,f);
    if(segment<2.)return curveSegment(uCurve.y,uCurve.z,m1,m2,f);
    if(segment<3.)return curveSegment(uCurve.z,uCurve.w,m2,m3,f);
    return curveSegment(uCurve.w,uWhitePoint,m3,d.w,min(1.,x-3.));
  }

  // Depth of field, a thin lens. A point is sharp when it sits at the focus distance. Its blur, in pixels at 1080
  // lines, is DOF_K times the gap between its distance and the focus in dioptres (1/m), on either side, so a far focus
  // blurs what is near and a near focus blurs what is far, by the same rule. Each pixel gathers the points round it,
  // and a point counts only when its own blur reaches this pixel: a sharp edge does not take on the far background
  // behind it, while a blurred near thing spreads over what it covers, as a close object hides what lies behind it.
  const float DOF_K=22., DOF_MAX=30.;
  float dofRadius(float e,float focus,float hScale){
    return min(uDOF*DOF_K*abs(1./e-1./focus)*hScale,DOF_MAX*hScale);
  }
  // How far nearer blur reaches onto this pixel: probes round it, out to 30 px at 1080 lines, that are nearer and whose
  // own blur covers the distance to this pixel. A covering probe's whole blur radius is needed, so the gather reaches its disc.
  float dofSpill(vec2 uv,float here,float focus,float hScale){
    float reach=0.;
    for(int i=0;i<8;i++){
      float a=float(i)*.785398;
      vec2 dir=vec2(cos(a),sin(a));
      for(int k=0;k<3;k++){
        float d=(k==0?10.:(k==1?20.:30.))*hScale;
        vec2 q=clamp(uv+dir*d*uPixel,uPixel,1.-uPixel);
        float e=clamp(eyeDepth(depthAt(q)),.1,400.);
        float rr=dofRadius(e,focus,hScale);
        if(e<here&&rr>=d)reach=max(reach,rr);
      }
    }
    return reach;
  }
  vec3 dofBlur(vec2 uv,vec3 col,float here,float focus,float hScale,float weak){
    float R=dofRadius(here,focus,hScale);
    float G=max(max(R,weak),dofSpill(uv,here,focus,hScale));
    if(G<.5)return col;
    float turn=6.2831853*hash(gl_FragCoord.xy);
    vec3 sum=col;
    float total=1.;
    for(int i=0;i<24;i++){
      float r=sqrt((float(i)+.5)/24.);
      float a=float(i)*2.3999632+turn;
      vec2 o=vec2(cos(a),sin(a))*r*G;
      float d=length(o);
      vec2 q=clamp(uv+o*uPixel,uPixel,1.-uPixel);
      float e=clamp(eyeDepth(depthAt(q)),.1,400.);
      float cover=smoothstep(d-.5,d+.5,dofRadius(e,focus,hScale));
      float behind=step(here,e);
      float w=cover*mix(1.,smoothstep(.5,2.5,R),behind);
      if(weak>.28)w=max(w,1.-smoothstep(weak-.5,weak+.5,d));
      sum+=scene(q)*w;
      total+=w;
    }
    return sum/total;
  }

  void main(){
    vec2 uv=lens(vUv);
    vec2 centered=vUv-.5;
    float radial=length(centered), r2=dot(centered,centered);
    vec3 col=scene(uv);
    if(uFringe>.00002){
      vec2 shift=(uv-.5)*uFringe*(.4+r2*3.8);
      col.r=scene(uv+shift).r;
      col.b=scene(uv-shift).b;
    }
    float raw=0.,eye=0.;
    if(uMotion>0.||uDOF>0.){raw=depthAt(uv);eye=eyeDepth(raw);}
    if(uMotion>0.&&eye>.78){
      vec3 wp=(uCameraWorld*vec4(viewPosition(uv,raw),1.)).xyz;
      vec4 before=uPreviousVP*vec4(wp,1.);
      if(before.w>0.){
        vec2 vel=clamp(uv-(before.xy/before.w*.5+.5),vec2(-.026),vec2(.026))*uMotion;
        if(length(vel)>uPixel.y){
          vec3 streak=col; float total=1.;
          for(int j=1;j<6;j++){
            vec2 p=clamp(uv-vel*float(j)*.18,uPixel,1.-uPixel);
            float w=1.-smoothstep(.3,2.+eye*.08,abs(eyeDepth(depthAt(p))-eye));
            streak+=scene(p)*w; total+=w;
          }
          col=streak/total;
        }
      }
    }
    float blur=uWeak*smoothstep(.06,.62,radial)*8.5;
    if(uDOF>0.){
      // Focus is whatever sits at the crosshair, so the lens follows where the player looks.
      float hScale=(1./uPixel.y)/1080.;
      float focus=clamp(eyeDepth(depthAt(vec2(.5,.512))),.35,400.);
      col=dofBlur(uv,col,clamp(eye,.1,400.),focus,hScale,blur);
    }else if(blur>.28){
      vec3 soft=col*2.;
      for(int i=0;i<8;i++){
        float a=float(i)*.785398;
        vec2 sampleUv=uv+vec2(cos(a),sin(a))*uPixel*blur;
        soft+=scene(sampleUv);
      }
      col=soft*.1;
    }
    // Every blur above is of light, as in a lens; the film's response comes after it, once.
    #if INLINE_TONE
    col=develop(col+texture2D(tBloom,uv).rgb*uBloom);
    #endif
    col*=uTint*uWhiteBalance;
    col=mix(vec3(luma(col)),col,uSaturation);
    col=(col-.5)*uContrast+.5;
    col+=uLift*(1.-clamp(col,0.,1.));
    col=pow(max(col,0.),1./uGamma)*uGain;
    col=vec3(dot(col,uMixR),dot(col,uMixG),dot(col,uMixB));
    col=vec3(curve(col.r),curve(col.g),curve(col.b));
    col=vec3(channelCurve(col.r,uCurveRGB.r),channelCurve(col.g,uCurveRGB.g),channelCurve(col.b,uCurveRGB.b));
    if(uSplit>0.){
      float range=smoothstep(.16,.85,luma(col)+uBalance*.28);
      vec3 tint=mix(uShadow,uHighlight,range);
      col*=mix(vec3(1.),tint/max(luma(tint),.08),uSplit*.60);
    }
    col*=1.-uVignette*smoothstep(.18,.73,radial);
    col=mix(col,vec3(luma(col)),uWeak*.29);
    col*=1.-uWeak*(.08+.63*smoothstep(.07,.68,radial));
    #if FINAL
    col=grain(col);
    #endif
    gl_FragColor=vec4(clamp(col,0.,1.),1.);
  }
`;
