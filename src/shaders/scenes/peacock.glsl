#include frag
// Three hundred feathers at the golden angle, each eye an argument about structural colour.
vec4 render(vec2 p){
  p+=uPtr*.1; vec2 ce=uA.x<.5?vec2(0):vec2(0,-.75); p=(p-ce)*mix(.8,1.15,.5+.5*sin(uTime*.1)); p=rot(.12*sin(uTime*.09))*p; float r=length(p); const float C=.112; float op=.0; float gold=2.39996323+.0016*sin(uTime*.13+uB.x*6.)*uB.y;
  float br=1.+.045*sin(r*7.-uBeat*PI*.5)*(1.+uKick); float n0=pow(r/(C*br),2.); float best=1e6; vec2 bq; float bs=1.; vec2 sq=vec2(9.); float sh=1.;
  for(int k=-46;k<=60;k++){ float i=floor(n0)+float(k); if(i<1.||i>330.) continue; float R=C*sqrt(i)*br,a=i*gold+.05*sin(uTime*.7+R*5.); vec2 d=vec2(cos(a),sin(a)); vec2 q=p-d*R; float s=C*(1.05+.036*sqrt(i))*1.35; q=vec2(dot(q,d),dot(q,vec2(-d.y,d.x)))/s; q.x+=.18; float w=.80*sqrt(max(0.,1.-q.x*q.x*.72))*smoothstep(-2.6,-.2,q.x); float m=abs(q.y)-w*(1.+.05*sin(q.x*30.+abs(q.y)*15.)); 
    if(q.x>-2.1&&q.x<1.2){ if(m<0.&&i<best){ best=i; bq=q; bs=s; } else if(i<best){ } if(m<.35) sh=min(sh,i<best?smoothstep(-.02,.35,m):1.); } }
  vec3 col=mix(uKeys[1]*.35,uKeys[0]*.4,smoothstep(0.,1.4,r)); float al=0.;
  sS=.8; if(best<1e5){ vec2 q=bq; sS=.05*sqrt(best)-.35; float a=abs(q.y); float ba=sin((q.x*1.-a*1.15)*26.+sin(q.x*9.)*.8); float ba2=sin((q.x-a*1.15)*17.); float vw=uTime*.25+best*.013+r*1.6; 
    vec3 c=mix(pal(.20+.05*sin(vw)),pal(.34+.08*sin(vw*1.3)),.5+.5*ba2)*(.5+.4*ba); c+=film(.6+.4*sin(vw),1.6+a)*.13; c*=.55+.6*smoothstep(-1.6,.6,q.x);
    vec2 e=q-vec2(.18,0.); float d1=length(e*vec2(1.,1.22)),d2=length((q-vec2(.14,0.))*vec2(1.,1.12)),hx=length((q-vec2(.1,0.))*vec2(1.05,1.1)+vec2(-.10*smoothstep(.22,.0,a),0.)); 
    c=mix(c,pal(.42+.05*sin(vw))*(.75+.35*ba),smoothstep(.66,.62,d1)); c=mix(c,mix(pal(.62),pal(.5),.35)*(.85+.25*ba),smoothstep(.54,.50,d1)); c=mix(c,pal(.33)*1.05+film(.7,2.+sin(vw))*.25,smoothstep(.40,.37,d2)); c=mix(c,pal(.13)*1.3+pal(.7)*.12,smoothstep(.25,.22,hx)); 
    float g=exp(-square((d2-.3)*9.)); c+=pal(.36)*g*(.25+1.5*uKick*(.5+.5*sin(best*.21-uBeat*PI))); c+=pal(.5)*pow(sat(1.-length(q-vec2(.05,.12))*3.2),3.)*.8; c+=pal(.5)*smoothstep(.022,.006,a)*smoothstep(-.05,-.3,q.x)*.45; float f=field(p*.23+.5).x; c+=pal(.62)*smoothstep(.55,.85,f)*uFieldAmt*.28; float z=abs(q.y)/.8; c*=(1.-.45*z*z)*mix(.42,1.,sh); col=c*(1.2-.2*r); al=1.; }
  if(uA.x>=.5||true){ float o=C*2.; if(r<o){ sS=-.4-.1*(1.-r*r/(o*o)); float t=r/o; vec3 c=mix(pal(.36),pal(.16),t)*(1.1-.5*t*t)+film(1.-t*.6,2.+uTime*.05)*.2; c*=.8+.25*sin(atan(p.y,p.x)*34.+r*70.); col=mix(col,c,smoothstep(o,o-.008,r)); } }
  return vec4(col,al); }
#include scenefoot
