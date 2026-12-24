#include frag
// Alien coast: ridged mountains or the field itself as landscape; synth-grid or woodblock ink; colossal sun.
float style; 
float hgt(vec2 p){
  float v=.0; float road=smoothstep(.4,3.2,abs(p.x-.9*sin(p.y*.21)));
  if(style<1.) v=ridge(vec3(p*.23,uSeed*13.))*2.4*road-.35;
  else if(style<2.) v=textureLod(uField,p*.07,1.6).x*1.35*mix(.3,1.,road)-.3;
  else { vec2 q=floor(p*2.)/2.; v=(tn(vec3(q*.55,uSeed*9.))*1.8+textureLod(uField,q*.07,2.).x*.9)*road-.45; }
  return v+uBass*.1*road;
}
vec3 sunp; 
vec3 sky(vec3 rd,bool refl){
  float h=rd.y; vec3 c=mix(pal(.68)*.95,mix(uKeys[1]*.5,uKeys[0]*.5,smoothstep(.1,.6,h)),smoothstep(-.02,.32,h));
  vec2 s=vec2(dot(rd,normalize(cross(sunp,vec3(0,1,0)))),rd.y-sunp.y); float r=length(s), R=mix(.13,.4,uA.y); 
  float bars=smoothstep(.0,.012,abs(fract((s.y-uTime*.012)*22.)-.5)-mix(.0,.42,sat(.55-s.y/R*.6))*step(.4,uA.z)); 
  vec3 sc=mix(pal(.42),pal(.58),sat(.5+s.y/R*.5))*1.15; float disk=smoothstep(.004,-.004,r-R)*(uA.z>.4?bars:1.); c=mix(c,sc,disk);
  if(uA.z<=.4){ float q=fbm(vec3(s*14.,1.)+uTime*.05); c*=mix(1.,.45+q,disk); }
  c+=pal(.6)*exp(-max(r-R,0.)*7.)*.45*(1.+.8*uKick);
  if(h>.02){ // aurora + stars
    vec2 u=rd.xz/(h+.15); float au=0.; for(int i=0;i<5;i++){ float k=float(i); float x=u.x*.9+.5*sin(u.y*.4+k+uTime*.1)+k*.13; float n=tn(vec3(x*3.,uTime*.3,k*.4)); au+=pow(n,4.)*exp(-k*.28); } c+=pal(.85+h*.4)*au*smoothstep(.05,.35,h)*smoothstep(1.,.45,h)*.7*step(.35,uB.x);
    vec3 q=rd*110.,i=floor(q),z=h33(i); c+=pow(z.x,30.)*16.*smoothstep(.2,.0,length(fract(q)-.5-(z-.5)*.5))*(1.-disk)*smoothstep(.05,.3,h); }
  return c;
}
vec4 render(vec2 p){
  style=uA.x*3.; float z=uFlow*2.1+uSeed*200.; float px=.9*sin(z*.21); vec3 ro=vec3(px,0.,z); ro.y=mix(.35,1.5,uA.w*uA.w)+.12*sin(uTime*.2)+uBass*.05; 
  vec3 ta=vec3(.9*sin((z+3.)*.21)*.6+px*.4,ro.y+.12-.5*uA.w*uA.w,z+3.); mat3 cam=look(ro,ta,.12*sin(uTime*.23)+.1*cos(z*.21)); eye(ro,p,cam,1.2,1.1+.6*ro.y); vec3 rd=cam*normalize(vec3(p,1.2)); sunp=normalize(vec3(.75*(uB.z-.5)+.12*sin(uTime*.05),mix(.08,.34,uB.w),1.)); 
  float t=.08+.05*blue(gl_FragCoord.xy).x,d,lt=0.,mx=42.; bool hit=false,wat=false; float tw=rd.y<0.?-ro.y/rd.y:1e5;
  for(int i=0;i<130;i++){ vec3 q=ro+rd*t; if(q.y>2.6&&rd.y>0.) break; d=q.y-hgt(q.xz); if(d<.002*t){hit=true;break;} lt=t; t+=max(d*.42,.01+.004*t); if(t>mx||t>tw) break; }
  if(hit){ float a=lt,b=t; for(int i=0;i<5;i++){ float m=.5*(a+b); vec3 q=ro+rd*m; if(q.y<hgt(q.xz)) b=m; else a=m; } t=b; }
  if((!hit||t>tw)&&tw<mx){ hit=false; wat=true; t=tw; }
  vec3 col; float al=0.; vec3 fog=pal(.68)*.8; if(hit||wat) ahead(t,rd,cam);
  if(hit){
    vec3 q=ro+rd*t; float e=.01+.004*t; float h=hgt(q.xz); vec3 n=normalize(vec3(h-hgt(q.xz+vec2(e,0)),e,h-hgt(q.xz+vec2(0,e))));
    float back=sat(dot(n,normalize(vec3(sunp.x,.55,sunp.z)))), side=sat(dot(n,normalize(vec3(-.7,.5,-.5)))); vec3 alb=pal(.1+h*.17+.08*tn(q*3.));
    col=alb*(back*1.3*pal(.5)+side*.4*uKeys[2]+.08);
    vec2 g=abs(fract(q.xz*2.)-.5), w=fwidth(q.xz*2.)*fine(1152.)+.02; float gr=max(smoothstep(w.x*1.3,.0,.5-g.x),smoothstep(w.y*1.3,.0,.5-g.y)); 
    float wave=exp(-abs(fract(q.z*.05-uBeat*.25)-.5)*12.); float gw=style>=2.||uB.y>.55?1.:0.;
    col=mix(col,col*.25,gw*.7); col+=gw*pal(.55+h*.18)*gr*(.55+3.5*wave)*exp(-t*.045);
    float cn=h*9.-uTime*.2; float cl=smoothstep(1.5,0.,abs(fract(cn)-.5)/(fwidth(cn)*fine(1152.)+1e-3)); col+=(1.-gw)*pal(.6)*cl*(.12+1.2*wave)*exp(-t*.06);
    col+=pal(.5)*pow(1.-sat(dot(n,-rd)),4.)*.5*back;
    col=mix(fog,col,exp(-t*t*.0028)); al=exp(-t*.06);
  } else if(wat){
    vec3 q=ro+rd*t; vec2 w=vec2(tn(vec3(q.xz*3.,uTime*.8)),tn(vec3(q.zx*3.4+9.,uTime*.7)))-.5; w+=.5*(vec2(tn(vec3(q.xz*9.,uTime*1.5)),tn(vec3(q.zx*9.,uTime*1.4)))-.5); vec3 n=normalize(vec3(w.x*.16,1.,w.y*.16)*vec3(1.,1.,1.)); vec3 r=reflect(rd,n); r.y=abs(r.y);
    float tt=.1,k=0.; vec3 rc=sky(r,true); for(int i=0;i<24;i++){ vec3 x=q+r*tt; if(x.y<hgt(x.xz)){ k=1.; break; } tt*=1.22; if(tt>22.) break; } rc=mix(rc,pal(.15)*.2,k*.8); float fr=mix(.12,1.,pow(1.-sat(-rd.y),4.)); col=uKeys[0]*.3+rc*fr; float f=field(q.xz*.12).x; col+=pal(.6)*smoothstep(.6,.95,f)*uFieldAmt*.35; col=mix(fog,col,exp(-t*t*.0022)); al=exp(-t*.06);
  } else col=sky(rd,false);
  return vec4(col,al);
}
#include scenefoot
