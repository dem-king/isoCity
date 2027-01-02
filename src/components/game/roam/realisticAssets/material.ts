import * as THREE from 'three';

// One opaque material per LOD. View-dependent glazing avoids transparency sorting between
// apartments. Room lights are deterministic for the same window and lot, even across LODs.
export function createRealisticMaterial(night: THREE.IUniform<number> = { value: 0 }, far = false) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
  mat.name = far ? 'IsoCity distant' : 'IsoCity architectural';
  mat.customProgramCacheKey = () => 'isocity-realistic-1-' + Number(far);
  mat.onBeforeCompile = shader => {
    shader.uniforms.uDusk = night;
    shader.vertexShader = /* glsl */ `
      attribute vec4 surface;
      #ifdef USE_INSTANCING
        attribute float electric;
      #endif
      varying vec4 vSkin;
      varying vec3 vLot;
      varying vec3 vPlan;
    ` + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */ `
      #include <begin_vertex>
      vSkin = surface;
      vPlan = position*20.;
      vLot = vec3(position.y,1.,0.);
      #ifdef USE_INSTANCING
        vLot.y = electric;
        vLot.z = dot(instanceMatrix[3].xz, vec2(.37,.27));
      #endif
    `);
    shader.fragmentShader = /* glsl */ `
      uniform float uDusk;
      varying vec4 vSkin;
      varying vec3 vLot;
      varying vec3 vPlan;
      float fleck(vec2 p) {
        vec3 a = fract(p.xyx * vec3(.1031,.1030,.0973));
        a += dot(a,a.yzx + 33.33);
        return fract((a.x + a.y) * a.z);
      }
      float joint(vec2 q,float s) {
        vec2 d = .5-abs(fract(q)-.5);
        vec2 aa = clamp(fwidth(q),.001,.25);
        vec2 shade = smoothstep(vec2(s)-aa*.5,vec2(s)+aa*.5,d);
        return 1.-min(shade.x,shade.y);
      }
    ` + shader.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */ `
      #include <emissivemap_fragment>
      int skin = int(vSkin.z+.5);
      vec2 st = vSkin.xy;
      float night = clamp(uDusk,0.,1.);
      float power = night*vLot.y;
      float px = max(fwidth(st.x),fwidth(st.y));
      float fine = 1. - smoothstep(.064,.27,px);
      vec3 paint = diffuseColor.rgb;
      if (skin == 1 || skin == 17 || skin == 15 || skin == 11) {
        vec3 eyeDir = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
        vec3 ray = inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
        float fresnel = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        vec3 sky = mix(vec3(.71,.81,.85),vec3(.17,.37,.61),smoothstep(.0,.68,ray.y));
        float bearing = (ray.x+ray.z)*6.+dot(vPlan.xz,vec2(.31,-.23));
        float skyline = .18*fleck(vec2(floor(bearing),55.));
        float parallax = ray.y + .018*vPlan.y;
        sky *= .21+.79*smoothstep(skyline-.028,skyline+.028,parallax);
        sky = mix(sky,vec3(.18,.37,.56),.55*smoothstep(-.4,.51,parallax));
        sky += .085*smoothstep(.15,.95,sin(bearing*1.7+parallax*6.))*vec3(.7,.82,.95);
        float glint = smoothstep(.982,.999,dot(ray,normalize(vec3(-.6,.72,.36))));
        totalEmissiveRadiance += (sky*(.19+.44*fresnel)+.38*glint)*(1.-.84*night);
        metalnessFactor = .19;
        roughnessFactor = .25;
        if (skin == 1 || skin == 17) {
          vec2 moduleUV = st / vec2(2.4,3.35);
          vec2 pane = floor(moduleUV);
          if (skin == 1) pane = floor(st / vec2(3.55,3.98));
          float suite = fleck(pane+vec2(floor(vSkin.w*13.+vLot.z),12.));
          float blind = step(.58 + .28*suite,fract(st.y/3.8));
          float shade = .35+.65*suite + .16*blind;
          vec2 inner=fract(moduleUV+vec2(ray.x*.25,ray.y*.14));
          float interior=mix(.63,1.,smoothstep(.028,.115,inner.y));
          interior*=1.-.24*step(.81,inner.x);
          float warmth=step(.766,suite);
          totalEmissiveRadiance*= .64+.36*interior;
          totalEmissiveRadiance+=vec3(.27,.16,.06)*warmth*interior*(.4+.6*power);
          float blinds = .9+.1*cos(st.y*36.);
          float curtain = .85+.15*sin(st.x*14.+suite);
          float lamp = step(.57,suite);
          if (skin == 17) {
            float bar = joint(moduleUV,.024);
            lamp *= (1.-bar) * (.58+.42*step(.14,inner.y));
            paint *= 1.-.56*bar;
          }
          paint *= shade * interior * mix(1.,mix(curtain,blinds,blind),fine);
          totalEmissiveRadiance += power*lamp*mix(vec3(1.,.51,.19),vec3(.9,.86,.67),smoothstep(.8,1.,suite))
              *(.24+.32*suite)*(.35+.65*curtain)*interior*(1.-.46*blind);
        } else if (skin == 11) {
          float caustic = sin(st.x*3.+sin(st.y*4.))+cos(st.y*6.+sin(st.x*3.));
          paint *= 1.+.18*caustic;
          totalEmissiveRadiance += paint*power*.53;
        } else {
          paint *= .84+.7*joint(st*vec2(1.7,2.4),.022)*fine;
        }
      } else if (skin == 2) {
        totalEmissiveRadiance += (paint+vec3(.025,.013,.004))*(.12+power*2.15);
      } else if (skin == 7) {
        metalnessFactor = .42;
        roughnessFactor = .38;
        paint *= 1.08;
      }
      ${far ? '' : finishes}
      diffuseColor.rgb = paint * (.78+.22*smoothstep(.0,.09,vLot.x));
    `);
  };
  return mat;
}

// Metered face coordinates keep joints and grain at a constant scale on differently sized walls.
const finishes = /* glsl */ `
  if (skin >= 3 && skin <= 16 && skin != 11 && skin != 15) {
    float grain = fleck(floor(st*30.))-.5;
    float mottling = fleck(floor(st*4.))-.5;
    if (skin == 3 || skin == 4 || skin == 12) {
      bool clay = skin == 3;
      vec2 q = st / (clay ? vec2(.43,.18) : skin==4 ? vec2(1.35,.67) : vec2(.87,.86));
      q.x += (skin==12 ? 0. : .5)*mod(floor(q.y),2.);
      float gap = joint(q,clay ? .044 : .015);
      paint *= 1.+fine*(.17*grain+.05*mottling+(.24*fleck(floor(q))-.12));
      paint = mix(paint, clay ? vec3(.49,.39,.33) : paint*.41, gap*fine*.67);
    } else if (skin == 6 || skin == 13) {
      vec2 q = st/vec2(.36,.43);
      q.x += skin == 6 ? 0. : .5*mod(floor(q.y),2.);
      float rib = skin == 6 ? .15*cos(6.283*q.x) : .03*grain;
      paint *= 1.+fine*(rib+.17*fleck(floor(q))-.1-.44*joint(q,.036));
    } else if (skin == 8) {
      float line = sin(st.y*48.+3.*sin(st.x*1.7+st.y*4.));
      paint *= 1.+fine*(.09*line+.15*grain-.27*joint(st*vec2(.26,3.5),.016));
    } else if (skin == 16) {
      paint *= 1.+fine*(.37*cos(st.y*42.));
    } else if (skin == 10 || skin == 9) {
      float flecks = fleck(floor(vPlan.xz*4.8 + vPlan.y*4.4));
      float ripple = fleck(floor(vPlan.zy*2.7 + vPlan.x*2.6));
      paint *= .8 + .35*ripple + (.26*grain+.16*mottling+.46*(flecks-.5))*max(.27,fine);
    } else {
      paint *= 1.+fine*(.1*grain+.04*mottling);
      if (skin == 14) paint *= 1.-.16*fine*joint(st/2.5,.008);
    }
  }`;
