// Shared prelude: uniforms every pass may use, hashing, noise, palette access.
#define PI 3.14159265359
#define TAU 6.28318530718
#define PHI 1.61803398875
uniform vec2 uRes;
uniform float uTime;      // seconds since the shot began
uniform float uFlow;      // like uTime but surges on the kick
uniform float uBeat;      // absolute beat position
uniform float uProg;      // 0..1 through the shot
uniform float uKick, uSnare, uHat, uBass, uMid, uHigh, uEnergy;
uniform float uSeed;
uniform vec4 uA, uB;      // eight random parameters, 0..1
uniform float uFieldAmt;
uniform sampler2D uPal, uField, uSpec, uBlue;
uniform sampler3D uNoise;
uniform vec3 uKeys[4];    // shadow, mid, light, accent
uniform vec2 uPtr;        // where the viewer is leaning (-1..1, eased, fades to 0)
#ifdef STEREO
uniform float uEye;       // stereo: where this eye sees something infinitely far away, relative to where one eye alone would (in p units; left < 0 < right, 0 = the middle)
#else
const float uEye=0.; // a constant, so that everything done with it melts away
#endif

mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
// Powers of things that may be negative. pow(x,y) is undefined for x<0: some GPUs work it out anyway, others give NaN and half of a heart disappears.
float square(float x){ return x*x; }
float cube(float x){ return x*x*x; }
float sat(float x){ return clamp(x,0.,1.); }
vec3 sat3(vec3 x){ return clamp(x,0.,1.); }
// Detail measured in pixels was designed on screens up to 1440 lines. h = the tallest this picture is ever drawn live, so this is 1 except when filming.
float fine(float h){ return max(uRes.y/h,1.); }
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }

// NaN and Inf by bit pattern. Shader compilers may assume neither exists and quietly drop `x!=x`, isnan() or !(x<k); they cannot drop this.
bool finite(vec4 c){ return all(notEqual(floatBitsToUint(c)&0x7f800000u,uvec4(0x7f800000u))); }
vec4 clean(vec4 c){ return finite(c)?c:vec4(0); }
// for multisampled geometry: at the edge of a sliver, varyings are extrapolated far outside the triangle and the shading explodes
vec4 bounded(vec4 c){ return clamp(clean(c),vec4(0),vec4(vec3(40.),1.)); }

uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
float h11(float p){ return float(pcg(floatBitsToUint(p+17.31)))/4294967295.; }
float h21(vec2 p){ return float(pcg(floatBitsToUint(p.x+17.31)^pcg(floatBitsToUint(p.y+3.17))))/4294967295.; }
float h31(vec3 p){ return float(pcg(floatBitsToUint(p.x+17.31)^pcg(floatBitsToUint(p.y+3.17)^pcg(floatBitsToUint(p.z+7.7)))))/4294967295.; }
vec2 h22(vec2 p){ uint a=pcg(floatBitsToUint(p.x+17.31)^pcg(floatBitsToUint(p.y+3.17))); return vec2(float(a),float(pcg(a)))/4294967295.; }
vec3 h33(vec3 p){ uint a=pcg(floatBitsToUint(p.x+17.31)^pcg(floatBitsToUint(p.y+3.17)^pcg(floatBitsToUint(p.z+7.7)))); uint b=pcg(a); return vec3(float(a),float(b),float(pcg(b)))/4294967295.; }

// value noise from a tiling 3D texture; smooth coordinates keep it C1
float tn(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return texture(uNoise,(i+f+.5)/64.).r; }
vec4 tn4(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return texture(uNoise,(i+f+.5)/64.); }
// 2D value noise that tiles with integer period n: seeds simulations without seams
float tile(vec2 u,float n,float z){ vec2 p=u*n,i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec2 a=mod(i,n),b=mod(i+1.,n); return mix(mix(h31(vec3(a,z)),h31(vec3(b.x,a.y,z)),f.x),mix(h31(vec3(a.x,b.y,z)),h31(vec3(b,z)),f.x),f.y); }
float n2(vec2 p){ return tn(vec3(p,uSeed*37.)); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*tn(p); p=p*2.03+vec3(17.1,3.7,9.2); a*=.5; } return s; }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*tn(p); p=p*2.03+vec3(17.1,3.7,9.2); a*=.5; } return s/.875; }
float ridge(vec3 p){ float a=.5,s=0.,w=1.; for(int i=0;i<5;i++){ float n=1.-abs(tn(p)*2.-1.); n*=n*w; w=sat(n*1.6); s+=a*n; p=p*2.07+vec3(7.1,13.7,3.2); a*=.5; } return s; }
vec3 curl(vec3 p){ const float e=.35; vec3 a=tn4(p+vec3(0,e,0)).rgb-tn4(p-vec3(0,e,0)).rgb, b=tn4(p+vec3(0,0,e)).rgb-tn4(p-vec3(0,0,e)).rgb, c=tn4(p+vec3(e,0,0)).rgb-tn4(p-vec3(e,0,0)).rgb;
  return vec3(a.z-b.y, b.x-c.z, c.y-a.x)/(2.*e); }

vec3 pal(float t){ return texture(uPal, vec2(t,.5)).rgb; }
vec4 field(vec2 uv){ return texture(uField, uv); }
float spec(float f){ return texture(uSpec, vec2(clamp(f,0.004,.996),.5)).r; }
// stereo: different grain in each eye, or it hangs on the screen like dust on a window
vec4 blue(vec2 fc){ if(uEye>0.) fc+=vec2(23,41); return fract(texture(uBlue, (fc+.5)/64.) + fract(uTime*37.)*.618); }

float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float box3(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
float box2(vec2 p,vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
float torus(vec3 p,vec2 t){ return length(vec2(length(p.xz)-t.x,p.y))-t.y; }

// thin-film interference tint, c = cos(view angle), d = film thickness (~1..4)
vec3 film(float c,float d){ float x=d*sqrt(1.-(1.-c*c)*.5); return .5+.5*cos(TAU*(x*vec3(1.,1.22,1.5)+vec3(0.,.02,.05))); }
mat3 look(vec3 ro,vec3 ta,float roll){ vec3 f=normalize(ta-ro), r=normalize(cross(f,vec3(sin(roll),cos(roll),0.))), u=cross(r,f); f=normalize(f+r*uPtr.x*.38+u*uPtr.y*.26); r=normalize(cross(f,u)); return mat3(r,cross(r,f),f); }
float sS=0.,sD=0.; // stereo: how far behind the screen this pixel is (1 = infinitely far, 0 = on it, negative = in front), and the D given to eye()
// Stereo: call between look() and the ray. Moves sideways to this eye and shears the view, so whatever is D ahead lands on the screen, nearer things float in front and further ones sit behind. foc = the z given to the ray.
void eye(inout vec3 ro,inout vec2 p,mat3 cam,float foc,float D){ ro+=cam[0]*(uEye*D/foc); p.x-=uEye; sS=1.; sD=D; }
// and once the ray has hit something, t along rd, this notes how far away it was
void ahead(float t,vec3 rd,mat3 cam){ sS=1.-sD/max(t*dot(rd,cam[2]),1e-4); }
// p, for a flat layer s behind the screen. For after eye(), which leaves p at infinity.
vec2 sheet(vec2 p,float s){ return p+vec2(uEye*(1.-s),0); }
float ellip(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/max(b,1e-4); }
float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 q=p-a,d=b-a; return length(q-d*sat(dot(q,d)/dot(d,d)))-r; }
float rcone(vec3 p,float r1,float r2,float h){ vec2 q=vec2(length(p.xz),p.y); float b=(r1-r2)/h,a=sqrt(1.-b*b),k=dot(q,vec2(-b,a)); if(k<0.) return length(q)-r1; if(k>a*h) return length(q-vec2(0,h))-r2; return dot(q,vec2(a,b))-r1; }
vec2 isph(vec3 o,vec3 d,float r){ float b=dot(o,d),h=b*b-dot(o,o)+r*r; if(h<0.) return vec2(1e5,-1e5); h=sqrt(h); return vec2(-b-h,-b+h); } // ray/sphere, centre at 0
