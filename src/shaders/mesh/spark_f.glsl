#include common
#include depth
in vec3 vC; in float vS; layout(location=0) out vec4 o; void main(){ float a=sat(1.-vS*vS); o=vec4(vC*a,dot(vC,vec3(.5))*a); o=bounded(o); deep(lum(o.rgb),0.); }
