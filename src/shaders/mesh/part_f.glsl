in vec3 vCol; in float vSoft; out vec4 o;
void main(){ vec2 d=gl_PointCoord*2.-1.; float r=dot(d,d); float a=vSoft<2.5?1.:smoothstep(1.,.75,r)*(.75+.5*r); o=vec4(vCol*a,dot(vCol,vec3(.8))*a); }
