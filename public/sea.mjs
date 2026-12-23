export const seaFragment = `
varying vec3 pos;
uniform float time;
uniform sampler2D shore;
uniform vec3 aircraft;
uniform float heading;

float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
 vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
void main(){
 vec2 p=pos.xz;
 float dist=length(cameraPosition-pos);
 vec3 eye=normalize(cameraPosition-pos);
 float sh=texture2D(shore,p/26000.+.5).r;
 float swell=sin(dot(p,vec2(.034,.071))+1.7*sin(p.x*.025)+time*.91);
 float crosswind=cos(dot(p,vec2(.083,-.029))+1.9*sin(p.y*.042)-time*1.24);
 float len=length(fwidth(p));
 float detail=1.-smoothstep(1.8,12.,len);
 float cap=sin(p.y*.68+p.x*.17+1.9*swell+time*1.7);
 vec3 normal=normalize(vec3(.12*swell+.044*crosswind,1.,.13*crosswind+.055*cap*detail));
 float tint=noise(p*.004)*.7+noise(p*.016)*.3;
 vec3 water=mix(vec3(.053,.245,.32),vec3(.09,.43,.47),tint);
 water=mix(water,vec3(.11,.54,.51),smoothstep(.025,.37,sh)*.69);
 water=mix(water,vec3(.32,.70,.57),smoothstep(.21,.78,sh)*.79);
 float cloudShade=noise((p-vec2(time*8.,time*2.))*.00071);
 water*=.90+.15*smoothstep(.29,.67,cloudShade);
 float ripple=sin(p.y*.30+p.x*.096+2.8*swell+.67*crosswind-time*1.1);
 float breakage=noise(p*vec2(.067,.053)+vec2(0,time*.095));
 // Broken, metre-scale crest lines scroll past through world motion alone.
 vec2 cell=vec2(p.x*.087+p.y*.029,p.y*.21-p.x*.037);
 cell+=vec2(noise(p*.032+17.5)*.81,noise(p*.043)*.68);cell.x+=hash(vec2(floor(cell.y),17.2))*6.7;
 vec2 tile=floor(cell),uv=fract(cell);float pick=hash(tile);
 float arcY=.24+.46*pick+.15*sin(uv.x*3.14159)+.045*sin(time+pick*31.);
 float edge=fwidth(cell.y)*1.25+.016;
 float crest=(1.-smoothstep(.023,.023+edge,abs(uv.y-arcY)))*smoothstep(.05,.23,uv.x)*(1.-smoothstep(.48+pick*.20,.78+pick*.20,uv.x));
 float foam=smoothstep(.75,.98,ripple)*smoothstep(.46,.76,breakage);
 float thin=smoothstep(.91,.995,cap)*smoothstep(.54,.82,breakage);
 water+=vec3(.29,.40,.38)*(foam*.32+thin*.18+crest*smoothstep(.38,.91,pick)*.66*(1.-smoothstep(105.,530.,dist)))*detail;
 float ref=pow(max(0.,1.-abs(eye.y)),4.);
 water=mix(water,vec3(.52,.66,.72),ref*.34);
 vec3 sun=normalize(vec3(-.52,.27,-.76));
 float glint=pow(max(0.,dot(reflect(-sun,normal),eye)),96.);
 water+=vec3(.86,.57,.39)*glint*mix(.26,1.,breakage)*(.3+.7*detail);
 float surf=sin(sh*66.+swell*1.2+noise(p*.042)*3.-time);
 water=mix(water,vec3(.83,.88,.79),smoothstep(.56,.75,sh)*smoothstep(.25,.92,surf)*.66);
 vec2 delta=p-aircraft.xz-vec2(.5,.28)*aircraft.y;
 vec2 local=vec2(dot(delta,vec2(cos(heading),sin(heading))),dot(delta,vec2(sin(heading),-cos(heading))));
 float body=length(local/vec2(1.9,8.)),wing=abs(local.x)/7.+abs(local.y+1.)/3.;
 float silhouette=1.-smoothstep(.7,1.3+aircraft.y*.013,min(body,wing));
 water*=1.-silhouette*clamp(1.-aircraft.y/95.,0.,1.)*.39;
 water=mix(water,vec3(.68,.70,.76),smoothstep(3500.,19000.,dist));
 gl_FragColor=vec4(water,1.);
}`;
