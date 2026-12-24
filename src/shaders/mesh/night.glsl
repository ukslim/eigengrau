#include frag
#include depth
#include hill
#include burst
// A warm night over still water. uKind 0: a city waiting for fireworks; 1: mountains for lanterns.
uniform float uKind;
vec3 sky(vec3 rd,bool refl){ float h=max(rd.y,0.); vec3 c=mix(uKeys[1]*.5+pal(.72)*.16,uKeys[0]*.5,smoothstep(0.,.55,h)); c+=pal(.6)*.16*exp(-h*9.); vec3 q=rd*105.,i=floor(q); vec3 r=h33(i); c+=mix(vec3(1.,.8,.6),vec3(.7,.85,1.3),r.y)*pow(r.x,24.)*7.*smoothstep(.22,.0,length(fract(q)-.5-(r-.5)*.6))*smoothstep(.02,.2,h);
  if(uKind<.5){ float sm=fbm3(vec3(rd.xy*3.4+vec2(uTime*.03,0),uTime*.05)); for(float k=0.;k<NB;k+=1.){ Burst b=burst(k); if(b.age<0.||b.age>2.4) continue; vec3 d=normalize(b.o-uCamPos); float a=max(dot(d,rd),0.); c+=pal(b.hue)*(pow(a,14.)*.13+pow(a,90.)*.5*sm)*exp(-b.age*1.7)*(1.+3.*exp(-b.age*12.)); } }
  else { vec3 m=normalize(vec3(.35*(uA.x-.5)*2.,.34,1.)); float s=dot(rd,m); float d=smoothstep(.9966,.997,s); float t=fbm3(rd*22.); c=mix(c,pal(.5)*(1.05-.45*t),d); c+=pal(.5)*pow(max(s,0.),60.)*.3; }
  float a=atan(rd.x,rd.z)+3.,e=rd.y/length(rd.xz); 
  if(uKind<.5){ for(int l=0;l<3;l++){ float f=float(l),w=.055-.012*f; float x=a/w+f*3.7; float id=floor(x),u=fract(x); vec3 g=h33(vec3(id,f,uSeed*40.)); float H=(.03+.15*g.x*g.x*(1.-.25*f))*(1.-.18*f); float sp=step(.8,g.y)*step(abs(u-.5),.05)*.035; float in_=step(.04,u)*step(u,.96); if(g.z>.7) H*=1.-.35*abs(u-.5)*2.; if(e<(H+sp)*in_){ c=mix(uKeys[0]*.18,uKeys[1]*.22,.6-.28*f); vec2 wq=vec2(u*7.,e*230./(1.+.3*f)); vec2 wi=floor(wq),wf=fract(wq)-.5; float on=step(.52,h31(vec3(wi,id+f*9.)))*step(abs(wf.x),.3)*step(abs(wf.y),.28)*step(e,H-.004); float eq=step(e/H,spec(fract(id*.137)))*step(.75,g.y); c+=mix(vec3(1.,.72,.35),pal(h21(vec2(id,f))),.55)*on*(.5+1.2*eq+.5*uKick*step(.8,h31(vec3(wi,id)))); } } }
  else for(int k=0;k<3;k++){ float f=float(k); float y=(ridge(vec3(a*(1.5+f*.9),f*7.,uSeed*20.))*.5-.08)*(.42-.1*f); if(e<y){ c=mix(uKeys[1]*.34+pal(.7)*.06,uKeys[0]*.22,.3+.3*f); c+=pal(.6)*.05*exp(-e*20.); } }
  return c; }
void main(){ vec2 p=(gl_FragCoord.xy*2.-uRes)/uRes.y; p.x-=uEye; vec3 rd=uCam*normalize(vec3(p,uFov)); vec3 c; if(rd.y>=0.) c=sky(rd,false); else { float t=-uCamPos.y/rd.y; vec2 q=(uCamPos+rd*t).xz; vec3 r=rd; vec2 w=vec2(tn(vec3(q*vec2(6.,2.5),uTime*.5)),tn(vec3(q*vec2(5.,3.)+7.,uTime*.45)))-.5; r.y=-r.y; r.xy+=w*vec2(.06,.11)*smoothstep(.0,.12,-rd.y); r.y=abs(r.y)+.002; c=sky(normalize(r),true)*.55+uKeys[0]*.05; } outColor=vec4(c,0.); deepAt(1.,uKind<.5?lum(c)+.02:1.,1.); }
