float hill(vec2 p){ return .42*sin(p.x*.31+1.)*cos(p.y*.27)+.25*sin(p.x*.13-p.y*.21+2.)+.05*sin(p.x*.9)*sin(p.y*.8); }
uniform mat3 uCam; uniform vec3 uCamPos,uSun; uniform float uFov; uniform vec4 uCtr; // uCtr: scatter centre xz, forward xz
vec4 proj(vec3 w){ vec3 q=(w-uCamPos)*uCam; float n=.03,f=90.; return vec4(q.x*uFov*uRes.y/uRes.x+uEye*uRes.y/uRes.x*q.z,q.y*uFov,(f+n)/(f-n)*q.z-2.*f*n/(f-n),q.z); }
// endless scatter: positions belong to the world, but only those near the viewer exist
vec2 scatter(vec2 h,float S,out float k){ vec2 c=uCtr.xy+uCtr.zw*S*.42; vec2 w=h*S; w+=S*floor((c-w)/S+.5); vec2 d=abs(w-c)/S; k=smoothstep(.5,.4,max(d.x,d.y)); return w; }
vec3 breeze(vec2 p){ vec3 q=vec3(p*.33-uTime*vec2(.55,.3),uTime*.16); vec4 n=tn4(q),m=tn4(q*3.1); return vec3((n.x-.35)*1.1+(m.x-.5)*.5,0.,(n.y-.42)*1.+(m.y-.5)*.5); }
