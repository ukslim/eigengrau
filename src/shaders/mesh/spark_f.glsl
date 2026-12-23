#include common
in vec3 vC; in float vS; out vec4 o; void main(){ float a=sat(1.-vS*vS); o=vec4(vC*a,dot(vC,vec3(.5))*a); o=bounded(o); }
