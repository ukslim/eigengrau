uniform sampler2D uState;
void main(){ int w=textureSize(uState,0).x; vec4 s=texelFetch(uState,ivec2(gl_VertexID%w,gl_VertexID/w),0); gl_Position=vec4(s.xy*2.-1.,0,1); gl_PointSize=1.; }
