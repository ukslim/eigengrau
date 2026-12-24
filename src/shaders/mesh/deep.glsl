#include frag
#include depth
#include hill
// Sunlit water, seen from inside it.
void main(){ vec2 p=(gl_FragCoord.xy*2.-uRes)/uRes.y; p.x-=uEye; vec3 rd=uCam*normalize(vec3(p,uFov)); float u=rd.y*.5+.5; vec3 c=mix(uKeys[0]*.45,mix(uKeys[1],pal(.3),.45)*.85,smoothstep(.2,1.,u)); vec3 s=normalize(vec3(.25,1.,.2)); float a=atan(dot(rd,vec3(0,0,1)),dot(rd,vec3(1,0,0))); float r=tn(vec3(cos(a)*6.,sin(a)*6.,uTime*.16))*tn(vec3(cos(a)*15.,sin(a)*15.,uTime*.22)); float k=max(dot(rd,s),0.); c+=pal(.45)*pow(r,1.6)*2.2*smoothstep(-.35,.8,k); c+=pal(.5)*pow(k,9.)*1.3; vec2 q=rd.xz/max(rd.y,.05); float w=pow(1.-abs(tn(vec3(q*2.2,uTime*.5))-tn(vec3(q*2.2+9.,uTime*.45))),10.); c+=pal(.5)*w*.5*smoothstep(.35,.9,rd.y); outColor=vec4(c,0.); deepAt(1.,1.,1.); }
