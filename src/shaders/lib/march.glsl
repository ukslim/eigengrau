// needs: float map(vec3)
vec3 normalAt(vec3 p,float e){
  vec2 k=vec2(1,-1);
  return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));
}
float occl(vec3 p,vec3 n,float s){ float o=0.,w=1.; for(int i=1;i<=5;i++){ float h=s*float(i); o+=(h-map(p+n*h))*w; w*=.6; } return sat(1.-o/(s*3.2)); }
float shade(vec3 p,vec3 l,float mx,float k){ float r=1.,t=.02; for(int i=0;i<24;i++){ float h=map(p+l*t); r=min(r,k*h/t); t+=clamp(h,.02,.4); if(r<.01||t>mx) break; } return sat(r); }
