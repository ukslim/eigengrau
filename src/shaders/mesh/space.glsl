#include frag
#include depth
#include hill
// Deep colour for the road to hang in: stars, gas, and a ringed world wearing the field.
void main(){ vec2 p=(gl_FragCoord.xy*2.-uRes)/uRes.y; p.x-=uEye; vec3 rd=uCam*normalize(vec3(p,uFov)); vec3 c=mix(uKeys[0]*.5,uKeys[1]*.6,.5+.5*rd.y); float n=fbm(rd*2.4+uSeed*9.),m=fbm(rd*4.+n*2.4+uTime*.02); c+=pal(.7)*pow(m,2.6)*1.1+pal(.35)*pow(n,4.)*1.8+pal(.5)*pow(m*n*1.9,5.)*.9;
  for(int k=0;k<2;k++){ vec3 q=rd*(80.+90.*float(k)),i=floor(q); vec3 r=h33(i); c+=mix(vec3(1.,.8,.6),vec3(.7,.85,1.3),r.y)*pow(r.x,20.)*9.*smoothstep(.24,.0,length(fract(q)-.5-(r-.5)*.6)); }
  vec3 ce=normalize(vec3(.62*(uA.x<.5?-1.:1.),.24+.2*uA.y,1.))*6.; float R=1.25+.5*uA.z; vec2 s=isph(-ce,rd,R); vec3 L=normalize(vec3(-.6,.5,-.6)); vec3 up=normalize(vec3(.35,.85,.3)); float tr=dot(ce,up)/dot(rd,up); vec3 rq=rd*tr-ce; float rr=length(rq)/R; float rg=tr>0.?smoothstep(1.35,1.42,rr)*smoothstep(2.25,2.15,rr)*(.35+.65*tn(vec3(rr*26.,1.,uSeed*9.))):0.; vec3 rc=pal(.4+rr*.16)*1.05; if(s.y>0.&&tr>s.x) { } else c=mix(c,rc,rg*.0);
  if(rg>0.&&!(s.y>0.&&tr>s.x)) { c=mix(c,rc,rg*.8); if(s.y>0.) s.y=-1.; } if(s.y>0.){ vec3 q=(rd*s.x-ce)/R; float f=texture(uField,vec2(atan(q.z,q.x)/TAU+uTime*.004,q.y*.4)).x; float ba=tn(vec3(q.y*7.+f*.8,1.,uSeed*30.)); vec3 a=pal(.12+ba*.45+f*.14); float df=sat(dot(q,L)); c=a*(df*1.4+.04)+pal(.6)*pow(1.-sat(dot(q,-rd)),3.)*(.25+df)*.9; } outColor=vec4(c,0.); deepAt(1.,1.,1.); }
