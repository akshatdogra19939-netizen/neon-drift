import {synth} from './audio.mjs'
import { createDrive, tick, STEP } from './drive.mjs'
import * as T from './engine.js'
import { bindVortex } from './wheels.mjs'
const $ = (id) => document.getElementById(id),
  pi = Math.PI,
  { sin, cos, abs, min, max, floor } = Math
let seed = 7832
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  pick = (a) => a[floor(rand() * a.length)],
  range = (a, b) => a + rand() * (b - a)
const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
document.body.prepend(renderer.domElement)
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(64, 1, 0.11, 1200),
  vec = (...v) => new T.Vector3(...v)
function size() {
  renderer.setSize(innerWidth, innerHeight)
  cam.aspect = innerWidth / innerHeight
  cam.updateProjectionMatrix()
}
size()
addEventListener('resize', size)
scene.background = new T.Color(0x142445)
scene.fog = new T.FogExp2(0x1d3156, 0.0037)
// Independent noise source keeps the generated districts identical to the earlier build.
const noiseData=new Uint8Array(256*256*4)
let noiseSeed=9371
for(let i=0;i<noiseData.length;i++){
 noiseSeed=(Math.imul(noiseSeed,1664525)+1013904223)>>>0
 noiseData[i]=noiseSeed>>>24
}
const noiseTex=new T.DataTexture(noiseData,256,256)
noiseTex.magFilter=T.LinearFilter
noiseTex.minFilter=T.LinearMipMapLinearFilter
noiseTex.generateMipmaps=true
noiseTex.wrapS=noiseTex.wrapT=T.RepeatWrapping
noiseTex.needsUpdate=true
const climate={clock:{value:0},storm:{value:0},twilight:{value:0},grain:{value:noiseTex},haze:{value:scene.fog.color}}
const sky = new T.Mesh(new T.SphereGeometry(960,48,24),new T.ShaderMaterial({
 uniforms:climate,side:T.BackSide,depthWrite:false,
 vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec3 d; uniform float clock,storm,twilight; uniform sampler2D grain; uniform vec3 haze;
 float clouds(vec2 p){
  vec2 wind=vec2(clock*.0013,clock*.00037);
  return texture2D(grain,p+wind).r*.48+texture2D(grain,p*2.18+wind*1.7).g*.28+
   texture2D(grain,p*5.2+wind*3.6).b*.16+texture2D(grain,p*13.+wind*8.).r*.08;
 }
 void main(){
  vec3 v=normalize(d);
  float h=max(v.y,0.);
  vec3 moon=normalize(vec3(.33+.32*sin(clock*.012),.32+.17*twilight,-1.));
  float r=length(v-moon);
  vec3 horizon=haze+vec3(.22,.04,.09)*twilight;
  vec3 col=mix(horizon,vec3(.001,.002,.018)+vec3(.012,.006,.04)*twilight,smoothstep(0.,.62,h));
  col+=vec3(.18,.44,.88)*(.82*exp(-6.*r)+3.*(1.-smoothstep(.032,.034,r)));
  vec2 uv=v.xz/(.075+h)*.018;
  float cloud=smoothstep(.38,.72,clouds(uv)+.15*storm);
  vec3 mist=mix(vec3(.011,.019,.054),vec3(.072,.032,.094),twilight)+vec3(.04,.109,.185)*exp(-3.3*r);
  col=mix(col,mist,cloud*.88);
  gl_FragColor=vec4(mix(haze,col,smoothstep(.0,.115,h)),1.);
 }`
}))
scene.add(sky, new T.HemisphereLight(0xbfe1ff, 0x6871bd, 1.38))
const key = new T.DirectionalLight(0xdceaff, 2.2)
key.position.set(-100, 180, 80)
scene.add(key)
const car = (await new T.GLTFLoader().loadAsync('Vortex.glb')).scene
scene.add(car)
const spin = bindVortex(car)
car.traverse((o) => {
  if (o.isMesh && o.material.metalness > 0.3) o.material.metalness *= 0.51
})
function texture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
const basic = (props) => new T.MeshBasicMaterial(props)
const colors = ['#45edff', '#ff4289', '#996fff', '#ffb15a', '#45aaff', '#eafff9']
const names = [
  'KAIRO  /  09',
  'MIRU MART',
  'NOVA RAMEN',
  'LUMA',
  'NIGHT SHIFT',
  'PIXEL BAY',
  'SORA SOUND',
  'ORBIT 24',
  'MIZU',
  'ZENO CLUB',
  'RAYO',
  'KIRI TEA',
  'PORT 13',
  'TIDEWORKS',
  'QUAY SIX',
  'SALT MOTOR',
  'CINDER',
  'FREIGHT 08',
  'PINE + SKY',
  'ALTO LODGE',
  'AQUA FALLS',
  'VALE',
]
const signs = names.map((name, i) =>
  basic({
    map: texture(768, 144, (c, w, h) => {
      let col = colors[i < 12 ? i % 6 : i < 18 ? 3 : 0]
      c.fillStyle = '#070c21'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = c.fillStyle = col
      c.lineWidth = 6
      c.shadowBlur = 19
      c.shadowColor = col
      c.strokeRect(6, 6, w - 12, h - 12)
      c.font = '900 94px Helvetica,Arial'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(name, w / 2, h * 0.54, w - 64)
    }),
  }),
)
for(const sign of signs)sign.color.setScalar(4.6)
// Soft projected contact footprints, shared across static and moving instances.
const occlusion=basic({map:texture(128,128,(c,w,h)=>{
  const pixels=c.createImageData(w,h)
  for(let i=0;i<w*h;i++){
   const u=Math.abs((i%w)/64-1),v=Math.abs(floor(i/w)/64-1)
   const r=Math.pow(u**4+v**4,.25)
   pixels.data[4*i+3]=215*(1-T.MathUtils.smoothstep(r,.37,.99))
  }
  c.putImageData(pixels,0,0)
}),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.5})
const cube = new T.BoxGeometry(),
  flat = basic({}),
  solid = new T.MeshLambertMaterial(),
  plane = new T.PlaneGeometry(),
  rock = new T.DodecahedronGeometry(1, 0),
  pine = new T.ConeGeometry(1, 1, 8),
  ball = new T.IcosahedronGeometry(1, 0)
const halo = basic({
  map: texture(128, 128, (c) => {
    let g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#ffffffcc')
    g.addColorStop(0.16, '#ffffff4a')
    g.addColorStop(0.48, '#ffffff15')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  }),
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  side: T.DoubleSide,
})
// Each of the twelve prefabs is assembled once. The maps are baked with canvas.
function prefab(id) {
  const district = floor(id / 4),
    variant = id % 4
  const map = texture(512, 1024, (c, w, h) => {
    c.fillStyle = ['#0b1226', '#252039', '#101e35', '#1a1a32'][variant]
    c.fillRect(0, 0, w, h)
    const ny = [32, 7, 5][district],
      nx = [12, 16, 6][district],
      dx = w / nx,
      dy = h / ny
    for (let y = 0; y < ny; y++) {
      let tone = pick(
        district === 1 ? ['#f78f42', '#ffce87'] : ['#5298dc', '#ffce92', '#a2d6ff', '#7573da', '#f49cc6'],
      )
      for (let x = 0; x < nx; x++) {
        c.globalAlpha = range(0.37, 1)
        c.fillStyle = rand() < 0.38 ? tone : pick(['#243858', '#182541', '#11192a'])
        c.fillRect(x * dx + 3, y * dy + 3, dx - 6, dy * 0.7)
        c.fillStyle = '#070e1e'
        c.fillRect(x * dx + 3, y * dy + dy * 0.5, dx - 6, 2)
        c.fillRect(x*dx+dx*.48,y*dy+3,2,dy*.7)
        c.fillStyle='#05082288'
        c.fillRect(x*dx+3,y*dy+3,dx-6,dy*(.13+.23*Math.sin(x*y+id)**2))
      }
    }
    c.globalAlpha = 1
    c.fillStyle = '#0b1122'
    for (let i = 0; i < w; i += variant === 1 ? 64 : 128) c.fillRect(i, 0, 6, h)
    if (district === 1) {
      for (let i = 0; i < w; i += 8) {
        c.fillStyle = '#0004'
        c.fillRect(i, 0, 2, h)
      }
    }
  })
  const parts = []
  function part(x, y, z, w, h, d, color, facade = false) {
    let g = cube.clone().scale(w, h, d).translate(x, y, z),
      uv = g.attributes.uv,
      a = []
    for (let i = 0; i < uv.count; i++) {
      let use = facade && (i < 8 || i >= 16)
      if (!use) uv.setXY(i, 0.001, 0.999)
      a.push(...new T.Color(use ? 'white' : color).toArray())
    }
    g.setAttribute('color', new T.Float32BufferAttribute(a, 3))
    parts.push(g)
  }
  // A white texel patch lets untextured trim share the facade draw.
  map.image.getContext('2d').fillStyle = 'white'
  map.image.getContext('2d').fillRect(0, 0, 12, 12)
  const accent = colors[district === 1 ? 3 : district === 2 ? 0 : variant]
  part(0, 0.47, 0, 1, 0.94, 1, 0, true)
  part(0, 0.95, 0, 1.017, 0.026, 1.017, accent)
  part(0, 0.978, 0, 0.81, 0.05, 0.8, 0x263653)
  if (variant === 0 || variant === 2) part(0.13, 1.038, 0, 0.48, 0.086, 0.52, 0, true)
  if (variant === 1 || variant === 2)
    for (let s of [-1, 1])
      for (let t of [-1, 1]) part(0.49 * s, 0.52, 0.49 * t, 0.033, 0.89, 0.033, accent)
  if (variant === 3 || district === 2)
    for (let i = 1; i < 5; i++) part(0, i * 0.19, 0, 1.04, 0.016, 1.04, 0x435579)
  if (!district) part(0.14, 1.073, 0, 0.009, 0.19, 0.009, 0xff325a)
  return [T.mergeGeometries(parts), basic({ map, vertexColors: true })]
}
const kit = Array.from({ length: 12 }, (_, i) => prefab(i))
// Stream instance matrices in spatial cells. No per-building scene nodes.
const bins = new Map(),
  batches = new Map(),
  temp = new T.Object3D(),
  white = new T.Color(),
  scratch = new T.Color()
function batch(g, m) {
  let key = g.id + ':' + m.id
  if (!batches.has(key)) batches.set(key, { g, m, list: [] })
  return batches.get(key)
}
function put(g, m, x, y, z, w, h, d, c = 0xffffff, ry = 0, rx = 0, rz = 0, far = false) {
  const ix = floor(x / 100),
    iz = floor(z / 100),
    k = ix * 100 + iz
  if (!bins.has(k)) bins.set(k, [])
  temp.position.set(x, y, z)
  temp.scale.set(w, h, d)
  temp.rotation.set(rx, ry, rz, 'YXZ')
  temp.updateMatrix()
  if (!temp.matrix.elements.every(Number.isFinite)) throw Error('Invalid city transform')
  bins.get(k).push([batch(g, m), new Float32Array(temp.matrix.elements), c, far])
}
const box = (x, y, z, w, h, d, c, ...a) => put(cube, solid, x, y, z, w, h, d, c, ...a)
const lit = (x, y, z, w, h, d, c, ...a) => put(cube, flat, x, y, z, w, h, d, c, ...a)
function glow(x, y, z, w, h, col, angle = 0) {
  put(plane, halo, x, y, z, w, h, 1, col, angle)
}
let lastCell = ''
function stream(x, z) {
  let ix = floor(x / 50),
    iz = floor(z / 50),
    id = ix + ',' + iz
  if (lastCell === id) return
  lastCell = id
  for (let b of batches.values()) b.list.length = 0
  for (let i = floor(x / 100) - 6; i <= floor(x / 100) + 6; i++)
    for (let j = floor(z / 100) - 6; j <= floor(z / 100) + 6; j++) {
      let cell = bins.get(i * 100 + j)
      if (!cell) continue
      let r = (i * 100 + 50 - x) ** 2 + (j * 100 + 50 - z) ** 2
      for (let q of cell) if (r < (q[3] ? 375000 : 69000)) q[0].list.push(q)
    }
  for (let b of batches.values()) {
    let n = b.list.length
    if (!b.mesh || b.mesh.instanceMatrix.count < n) {
      if (b.mesh) {
        scene.remove(b.mesh)
        b.mesh.dispose()
      }
      b.mesh = new T.InstancedMesh(b.g, b.m, max(1, Math.ceil(n * 1.35)))
      b.mesh.frustumCulled = false
      scene.add(b.mesh)
    }
    let o = b.mesh
    o.count = n
    o.visible = !!n
    for (let i = 0; i < n; i++) {
      let q = b.list[i]
      o.instanceMatrix.array.set(q[1], 16 * i)
      o.setColorAt(i, scratch.set(q[2]))
    }
    if (n) {
      o.instanceMatrix.needsUpdate = true
      if(o.instanceColor)o.instanceColor.needsUpdate = true
    }
  }
}
const Y = (z) => max(0, min(56, (-600 - z) * 0.14))
const skyZone = (z) => z < -600,
  majorX = (x) => abs(x) % 400 === 200,
  majorZ = (z) => z % 400 === 0
const xs = [],
  zs = [],
  blocks = [],
  roads = [],
  walks = []
for (let a = -1800; a <= 1800; a += 200) {
  if (a) xs.push(a)
  zs.push(a)
}
function deep(x, z) {
  return abs(x) < 180 && z > -600
}
const bridges = [-400, 0, 800, 1600]
function spans(z) {
  return z <= -600 || bridges.includes(z)
}
const wet = { ...T.Reflector.ReflectorShader }
wet.vertexShader =
  'varying vec3 wp;\n' +
  wet.vertexShader.replace('void main() {', 'void main() { wp=(modelMatrix*vec4(position,1.)).xyz;')
wet.fragmentShader = `
varying vec3 wp;
uniform sampler2D tDiffuse,grain;
uniform float clock,storm,stopLight;
uniform vec3 haze;
uniform vec2 driverXZ,heading;
varying vec4 vUv;
void main(){
 if(abs(wp.x)<180.&&wp.z> -594.&&min(min(abs(wp.z),abs(wp.z+400.)),min(abs(wp.z-800.),abs(wp.z-1600.)))>12.) discard;
 vec2 p=wp.xz; float dist=distance(cameraPosition,wp);
 vec2 uv=vUv.xy/vUv.w;
 vec3 asphalt=texture2D(grain,p*.17).rgb-.5;
 vec3 ripples=texture2D(grain,p*.043+vec2(clock*.005,0.)).rgb-.5;
 float pools=smoothstep(.34,.71,texture2D(grain,p*.0013).g*.7+texture2D(grain,p*.004).r*.3+.105*storm);
 vec2 wobble=(asphalt.rg*.67+ripples.gb*.7)*vec2(.005,.023)*(1.-.74*pools);
 vec2 smear=vec2(.0004,.003+.012*(1.-pools));
 vec3 refl=texture2D(tDiffuse,uv+wobble).rgb*.42;
 refl+=(texture2D(tDiffuse,uv+wobble*.58+smear).rgb+texture2D(tDiffuse,uv+wobble*.58-smear).rgb)*.19;
 refl+=(texture2D(tDiffuse,uv+smear*2.4).rgb+texture2D(tDiffuse,uv-smear*2.4).rgb)*.1;
 // Small expanding rings break up the reflection during showers.
 vec2 cell=p*1.44;
 vec3 seed=texture2D(grain,(floor(cell)+.5)/256.).rgb;
 float life=fract(clock*1.9+seed.b);
 float ring=abs(length(fract(cell)-.31-seed.xy*.38)-.31*life);
 float splash=(1.-smoothstep(.003,.018,ring))*(1.-life)*step(seed.x,storm*.56)*storm*(1.-smoothstep(4.,15.,dist));
 refl+=splash*vec3(.096,.17,.275);
 float wetness=.24+.44*pools+.08*storm;
 vec3 col=vec3(.009,.013,.026)*(1.+asphalt.r*.94+ripples.r*.52)+refl*wetness;
 vec2 rel=p-driverXZ;
 float side=abs(dot(rel,vec2(-heading.y,heading.x))),along=dot(rel,heading);
 // Broad light on rough asphalt around the sharp reflected LED strips.
 float tails=exp(-pow(abs(side-.66)*2.8,2.)-abs(along+2.65)*1.28)*smoothstep(2.,2.4,-along);
 float head=exp(-abs(side-.69)/(.36+max(along,0.)*.145)-abs(along-4.)*.135)*smoothstep(2.,3.,along);
 col+=(vec3(.22,.001,.003)*tails*stopLight+vec3(.054,.12,.22)*head)*(1.+asphalt.g+ripples.g*.5);
 col+=vec3(.002,.086,.29)*exp(-abs(side-1.)*5.-max(abs(along)-.76,0.)*5.);
 float fog=1.-exp(-dist*dist*(.000019+storm*.000036));
 gl_FragColor=vec4(mix(col,haze,fog),1.);
}`
const ground = new T.Reflector(new T.PlaneGeometry(4050, 4050), {
  shader: wet,
  textureWidth: 832,
  textureHeight: 520,
  multisample: 0,
})
Object.assign(ground.material.uniforms,climate,{driverXZ:{value:new T.Vector2()},heading:{value:new T.Vector2()},stopLight:{value:1}})
ground.rotation.x = -pi / 2
scene.add(ground)
const ocean = new T.Mesh(new T.PlaneGeometry(6500, 6500), basic({ color: 0x0b2040 }))
ocean.rotation.x = -pi / 2
ocean.position.y = -6
scene.add(ocean)
function tree(x, z, mountain) {
  let y = Y(z),
    h = range(5, 10)
  if (abs(x + 702) < 32 && abs(z + 1214) < 4) return
  put(plane,occlusion,x+.6,y+.26,z+.32,h*.88,h*.65,1,0xffffff,0,-pi/2)
  box(x, y + h * 0.29, z, 0.32, h * 0.58, 0.32, 0x352738)
  for (let j = 0; j < 3; j++)
    put(
      mountain ? pine : ball,
      solid,
      x + (mountain ? 0 : cos(j * 2)),
      y + h * (0.56 + j * 0.15),
      z + (mountain ? 0 : sin(j * 2)),
      h * (0.32 - j * 0.05),
      h * (mountain ? 0.66 : 0.24),
      h * (0.32 - j * 0.05),
      [0x104344, 0x146361, 0x238578][j],
      j,
    )
}
function lamp(x, z, dx, dz) {
  if (abs(x + 666) < 6 && abs(z + 1213) < 3) return
  let y = Y(z),
    c = z < -600 ? 0x80ffff : x > 0 ? 0xffa35a : 0xa2cfff
  put(plane,occlusion,x+.56,y+.255,z+.45,3.2,.84,1,0xffffff,-.64,-pi/2)
  put(plane,halo,x+dx*2,y+.076,z+dz*2,15,15,1,new T.Color(c).multiplyScalar(.18),0,-pi/2)
  box(x, y + 4.4, z, 0.18, 8.8, 0.18, 0x344054)
  box(x + dx, y + 8.8, z + dz, abs(dx) * 2 + 0.24, 0.16, abs(dz) * 2 + 0.24, 0x586174)
  lit(x + dx * 2, y + 8.68, z + dz * 2, 0.88, 0.19, 0.88, new T.Color(c).multiplyScalar(4))
  glow(x + dx * 2, y + 8.63, z + dz * 2, 10, 10, new T.Color(c).multiplyScalar(2.2), dx ? 0 : pi / 2)
  lit(x, y + 1.2, z, 0.21, 0.09, 0.21, c)
}
function street(x, z, end, horiz, main) {
  const start = horiz ? x : z,
    L = end - start,
    half = main ? 12 : 5.6
  roads.push({ x, z, end, horiz, half })
  let slope = horiz ? 0 : (Y(end) - Y(z)) / L
  function stripe(a, b, t, len, col, width = 0.13) {
    const X = horiz ? x + a : x + b,
      Z = horiz ? z + b : z + a
    lit(
      X,
      Y(Z) + 0.038 + t,
      Z,
      horiz ? len : width,
      0.027,
      horiz ? width : len,
      new T.Color(col).multiplyScalar(.58),
      0,
      horiz ? 0 : -Math.atan(slope),
      0,
      true,
    )
  }
  const pad = 15
  for (let s of [-1, 1]) {
    stripe(L / 2, s * (half - 0.5), 0, L - 2 * pad, 0x9aafca, 0.16)
    stripe(L / 2, s * 0.155, 0, L - 2 * pad, 0xffbe57)
    if (main)
      for (let d = pad + 5; d < L - pad; d += 10)
        for (let lane of [4, 8]) stripe(d, s * lane, 0, 4, 0xd0dcf6, 0.17)
    if (main) {
      const a = s < 0 ? pad : L - pad
      for (let b = -10.8; b < 11; b += 1.12) stripe(a, b, 0.018, 3.5, 0xc2ccde, 0.55)
      stripe(a - s * 3, 0, 0.012, 0.31, 0xbbccdf, 22)
    }
    for (let i = 24; i < L - 15; i += main ? 39 : 78) {
      let X = horiz ? x + i : x + s * (half + 1.2),
        Z = horiz ? z + s * (half + 1.2) : z + i
      if (inYard(X, Z)) continue
      lamp(X, Z, horiz ? 0 : -s * 1.32, horiz ? -s * 1.32 : 0)
      if (i + 16 < L - 16 && !deep(X, Z) && (!horiz || z !== -600) && rand() < 0.7)
        tree(X + (horiz ? 16 : 0), Z + (horiz ? 0 : 16), Z < -600)
    }
  }
}
for (let z of zs)
  for (let i = 0; i < xs.length - 1; i++) {
    let x = xs[i]
    if (x === -200 && !spans(z)) continue
    if (z === -800) continue
    street(x, z, xs[i + 1], true, majorZ(z))
  }
for (let x of xs) for (let z of zs.slice(0, -1)) street(x, z, z + 200, false, majorX(x))
function building(x, z, w, d, id, h) {
  let y = Y(z)
  blocks.push({ x, z, w, d, id, h })
  put(...kit[id], x, y + 0.2, z, w, h, d, 0xffffff, 0, 0, 0, true)
}
function shop(x, z, a, district) {
  let idx =
    district === 0 ? floor(rand() * 12) : district === 1 ? 12 + floor(rand() * 6) : 18 + floor(rand() * 4)
  let col = colors[idx < 12 ? idx % 6 : idx < 18 ? 3 : 0]
  function local(u, v, h) {
    return [x + u * cos(a) + v * sin(a), Y(z) + h, z - u * sin(a) + v * cos(a)]
  }
  put(plane,occlusion,...local(0,2.15,.27),29,3.2,1,0xffffff,a,-pi/2)
  box(...local(0, 0, 3.35), 26, 6.3, 4, 0x10152a, a)
  lit(...local(0, 2.06, 2.25), 24, 3.9, 0.08, 0x183259, a)
  for (let i = -12; i <= 12; i += 4) box(...local(i, 2.13, 2.35), 0.19, 4.2, 0.18, 0x090e22, a)
  lit(...local(0, 2.21, 4.32), 25, 0.13, 0.15, col, a)
  put(plane, signs[idx], ...local(0, 2.18, 5.7), 13, 2.42, 1, 0xffffff, a)
  glow(...local(0, 2.42, 5.3), 30, 8, col, a)
  const neon=new T.Color(col).multiplyScalar(3)
  for(let side of [-1,1]){
    lit(...local(12.5*side,2.18,3.16),.105,5.95,.11,neon,a)
    lit(...local(8.5*side,2.15,2.35),.06,3.2,.11,neon,a)
  }
  put(plane,halo,...local(0,5,.3),37,13,1,new T.Color(col).multiplyScalar(.62),a,-pi/2)
  if(district===0 && idx%2===0){
   box(...local(10,2.6,10.3),2.45,8.3,.41,0x060a1f,a)
   put(plane,signs[idx],...local(10,2.83,10.3),8,2.14,1,0xffffff,a,0,pi/2)
   glow(...local(10,3,10.3),10,18,col,a)
  }
}
for (let x of xs.slice(0, -1))
  for (let z of zs.slice(0, -1)) {
    if (x === -200 && z >= -600) continue
    if (x === 400 && z === 200) {
      // An open asphalt training area. Concentric broken paint rings mark drift radii.
      for (let radius of [25, 47, 69]) {
        for (let i = 0; i < 96; i++) {
          let a = (i * pi) / 48
          lit(
            500 + radius * sin(a),
            0.03,
            300 + radius * cos(a),
            radius * 0.042,
            0.02,
            0.24,
            radius === 47 ? 0xffba41 : 0xa7daeb,
            a,
          )
        }
      }
      for (let i = -1; i <= 1; i += 2)
        for (let j = -1; j <= 1; j += 2)
          for (let k = 0; k < 5; k++) {
            const X = 500 + i * (72 - 4 * k),
              Z = 300 + j * 75
            lit(X, 0.03, Z, 2.9, 0.02, 0.46, 0xfacc6e, i * j * 0.6)
          }
      continue
    }
    let a = x + (majorX(x) ? 12 : 5.6),
      b = x + (x === -200 ? 400 : 200) - (majorX(x + 200) ? 12 : 5.6)
    let c = z + (majorZ(z) ? 12 : 5.6),
      d = z + 200 - (majorZ(z + 200) ? 12 : 5.6),
      cx = (a + b) / 2,
      cz = (c + d) / 2
    let region = cz < -600 ? 2 : cx > 0 ? 1 : 0
    if (cz < -600 && cz > -1000) continue
    box(cx, Y(cz) - 0.04, cz, b - a, 0.54, d - c, region === 2 ? 0x24434a : 0x394256, 0, 0, 0, true)
    if (x === -800 && z === -1400) continue
    if (region === 0) {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          if (i * j > 0 && i < 3 && j < 3 && rand() < 0.56) continue
          let X = a + 8 + ((i + 0.5) * (b - a - 16)) / 4,
            Z = c + 8 + ((j + 0.5) * (d - c - 16)) / 4
          building(
            X,
            Z,
            range(33, 39),
            range(33, 39),
            floor(rand() * 4),
            range(36, rand() < 0.25 ? 225 : 115),
          )
        }
    } else {
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          let X = a + 30 + (i * (b - a - 60)) / 2,
            Z = c + 30 + (j * (d - c - 60)) / 2
          if (region === 2 && rand() < 0.52) {
            put(rock, solid, X, 53, Z, 31, range(18, 85), 29, 0x233451, rand() * 6, 0, 0, true)
            for (let k = 0; k < 7; k++) tree(X + range(-24, 24), Z + range(-24, 24), true)
          } else
            building(
              X,
              Z,
              region === 1 ? 46 : 33,
              region === 1 ? 48 : 28,
              region * 4 + floor(rand() * 4),
              region === 1 ? range(9, 28) : range(5, 14),
            )
        }
    }
    for (let i = 0; i < 4; i++) {
      let along = i === 0 || i === 2,
        side = i < 2 ? 1 : -1
      let X = along ? cx : side > 0 ? a + 7 : b - 7,
        Z = along ? (side > 0 ? c + 7 : d - 7) : cz
      if (region !== 2 || rand() < 0.48)
        for (let k = -2; k <= 2; k++)
          if (rand() < 0.74)
            shop(
              X + (along ? k * 32 : 0),
              Z + (along ? 0 : k * 32),
              along ? (side > 0 ? pi : 0) : (-side * pi) / 2,
              region,
            )
      walks.push({ X: X - (along ? 0 : side * 4), Z: Z - (along ? side * 4 : 0), along })
    }
  }
// Graded northern approach and summit
function deck(z1, z2) {
  let m = new T.Mesh(
    new T.PlaneGeometry(4050, Math.hypot(z2 - z1, Y(z2) - Y(z1))),
    basic({ color: 0x18243a }),
  )
  m.rotation.x = -pi / 2 - Math.atan((Y(z2) - Y(z1)) / (z2 - z1))
  m.position.set(0, (Y(z1) + Y(z2)) / 2 - 0.006, (z1 + z2) / 2)
  scene.add(m)
}
deck(-1000, -600)
deck(-2025, -1000)
function surface(z) {
  const high = z <= -1000
  ground.position.set(0, high ? 56 : 0, high ? -1512.5 : 0)
  ground.scale.y = high ? 1025 / 4050 : 1
}
for (let x of xs)
  for (let s of [-1, 1])
    for (let i = 0; i < 16; i++) {
      let z = -610 - i * 25
      tree(x + 22 * s, z, true)
      put(rock, solid, x + s * 64, Y(z) - 6, z, 38, range(19, 70), 33, 0x253a53, rand() * pi)
    }
for (let s of [-1, 1]) {
  box(s * 189, -3, 700, 18, 6, 2600, 0x203249, 0, 0, 0, true)
  for (let x = -1800; x < 2000; x += 60)
    put(rock, solid, x, 45, -1930, 100, range(90, 215), 110, 0x20324b, rand() * pi, 0, 0, true)
}
// Port Zero
function beam(x, y, z, X, H, Z, r, color, light = false) {
  let v = vec(X - x, H - y, Z - z),
    e = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), v.clone().normalize()),
      'YXZ',
    )
  ;(light ? lit : box)(
    (x + X) / 2,
    (y + H) / 2,
    (z + Z) / 2,
    r,
    v.length(),
    r,
    color,
    e.y,
    e.x,
    e.z,
    true,
  )
}
for (let z of bridges)
  for (let s of [-1, 1]) {
    box(0, -1, z + s * 11.87, 360, 3.6, 0.54, 0x424862, 0, 0, 0, true)
    lit(0, 0.91, z + s * 11.87, 360, 0.14, 0.18, 0xff8c42, 0, 0, 0, true)
    for (let x of [-89, 89]) {
      let Z = z + s * 12.9
      box(x, 22, Z, 3, 68, 2.4, 0xb4392c, 0, 0, 0, true)
      lit(x - 1.51, 27, Z, 0.12, 56, 0.34, 0xff9760, 0, 0, 0, true)
      box(x, 43, z, 3, 2.5, 28, 0xad3625, 0, 0, 0, true)
      for (let k = 1; k <= 9; k++)
        for (let sign of [-1, 1])
          beam(x, 55 - k * 1.58, Z, x + sign * (9 + k * 8), 1, Z, 0.29, k % 3 ? 0xeb9668 : 0xff4428, true)
      glow(x, 56, Z, 12, 12, 0xff2a10, pi / 2)
    }
  }
for (let z = -520; z < 1800; z += 145) {
  if (abs(z % 400) < 35) continue
  let x = 164
  for (let s of [-1, 1]) {
    beam(x - 9, -7, z + s * 6, x, 29, z + s * 5, 1.7, 0xe66729)
    beam(x + 9, -7, z + s * 6, x, 29, z + s * 5, 1.7, 0xe66729)
    beam(x, 48, z, x - 47, 29, z + s * 4, 0.37, 0xff8735)
  }
  box(x, 35, z, 2, 28, 2, 0xe76c29, 0, 0, 0, true)
  box(x - 16, 29, z, 71, 2, 8, 0xea582b, 0, 0, 0, true)
  box(x - 27, 25, z, 6, 6, 4, 0xffb248, 0, 0, 0, true)
  lit(x - 27, 25, z, 6.2, 2, 4.2, 0xe3ffff, 0, 0, 0, true)
  for (let j = 0; j < 4; j++)
    for (let k = 0; k < 4; k++)
      box(
        181,
        1.4 + k * 2.84,
        z + 26 + j * 3,
        12,
        2.76,
        2.9,
        pick([0xbb402f, 0x167790, 0xf79049, 0x334a75]),
      )
}
// Falls above a stepped basalt escarpment
for (let i = 0; i < 130; i++) {
  let x = range(-780, -625),
    z = range(-1370, -1268)
  put(
    rock,
    solid,
    x,
    61,
    z,
    range(9, 23),
    range(24, 82),
    range(10, 20),
    pick([0x345067, 0x355675, 0x25384b]),
    rand() * 6,
    0,
    0,
    true,
  )
}
for (let i = 0; i < 45; i++) {
  let x = range(-778, -631)
  if (abs(x + 702) > 25) {
    tree(x, range(-1251, -1219), true)
    put(rock, solid, x, 56, -1247, 9, range(4, 32), 12, 0x294059, rand() * 6)
  }
}
box(-702, 56.28, -1241, 81, 0.25, 40, 0x137790)
box(-702, 77, -1261, 48, 43, 16, 0x22415b)
const waterfall = new T.Mesh(
  new T.PlaneGeometry(39, 44, 80, 24),
  new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
varying vec2 v;void main(){v=uv;vec3 p=position;p.z+=sin(p.x*1.9)*.54+pow(1.-v.y,3.)*5.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `
varying vec2 v;uniform float time;
void main(){float x=v.x*83.;float f=v.y+time*.54;float c=.48+.18*sin(x*2.)+.12*sin(x*7.+f*12.)+.15*cos(x*12.+f*9.)+.1*sin(x*42.+f*45.);gl_FragColor=vec4(mix(vec3(.02,.38,.54),vec3(.75,1.,1.),c+pow(1.-v.y,5.)),1.);
#include <colorspace_fragment>
}`,
  }),
)
waterfall.position.set(-702, 78.4, -1251)
scene.add(waterfall)
for (let i = 0; i < 50; i++) {
  let x = range(-723, -681),
    z = range(-1247, -1239)
  glow(x, range(57, 61), z, range(6, 16), range(4, 10), 0x79e6ff)
  put(ball, flat, x, 56.55, z, 2, range(0.3, 1.4), 1.6, 0x91eaff)
}
for (let x = -740; x <= -665; x += 5) box(x, 56.88, -1218, 0.19, 1.5, 0.19, 0x162137)
lit(-702, 57.65, -1218, 76, 0.1, 0.16, 0x3acae6)
shop(-758, -1222, 0, 2)
// Animated road users share one solid and one illuminated instance buffer
const contacts=new T.InstancedMesh(plane,occlusion,1000)
contacts.frustumCulled=false;scene.add(contacts)
function contact(w,d,offset){
 temp.position.copy(origin);temp.position.y+=offset
 temp.scale.set(w,d,1);temp.rotation.set(-pi/2,theta,0,'YXZ')
 temp.updateMatrix();contacts.setMatrixAt(contacts.count++,temp.matrix)
}
// Chamfered panels and tapered glass for the closer street traffic.
function shell(taper){
 const shape=new T.BoxGeometry(1,1,1,4,3,4),p=shape.attributes.position
 for(let i=0;i<p.count;i++){
  const v=vec().fromBufferAttribute(p,i)
  const inner=v.clone().clampScalar(-.34,.34)
  const q=v.sub(inner).normalize().multiplyScalar(.16).add(inner)
  const k=q.y+.5
  p.setXYZ(i,q.x*(1-k*.18*taper),q.y,q.z*(1-k*.38*taper)-k*.026*taper)
 }
 shape.computeVertexNormals()
 return new T.InstancedMesh(shape,solid,500)
}
const bodywork=shell(0),windshield=shell(1)
const tires=new T.InstancedMesh(new T.CylinderGeometry(.5,.5,1,12).rotateZ(pi/2),solid,2000)
for(const o of [bodywork,windshield,tires]){o.frustumCulled=false;scene.add(o)}
const actors = new T.InstancedMesh(cube, solid, 9500),
  lights = new T.InstancedMesh(cube, basic({color:new T.Color(2.9,2.9,2.9)}), 3500)
for (let o of [actors, lights]) {
  scene.add(o)
  o.frustumCulled = false
}
let origin = vec(),
  theta = 0
function part(u, v, t, w, h, d, c, bright = false, angle = 0, mesh=null) {
  let o = mesh || (bright ? lights : actors)
  temp.position.set(
    origin.x + u * cos(theta) + t * sin(theta),
    origin.y + v,
    origin.z - u * sin(theta) + t * cos(theta),
  )
  temp.scale.set(w, h, d)
  temp.rotation.set(angle, theta, 0, 'YXZ')
  temp.updateMatrix()
  o.setMatrixAt(o.count, temp.matrix)
  o.setColorAt(o.count++, scratch.set(c))
}
// Vehicles traverse whole corridors. Crossing streams arrive ten seconds apart.
const traffic = []
function corridor(horiz, line, start, end, wide) {
  const len = end - start,
    r = { horiz, x: horiz ? start : line, z: horiz ? line : start }
  for (let s of [-1, 1])
    for (let offset of wide ? [2, 10] : [2.65]) {
      for (let k = 0; k < len / 200; k++) {
        const phase = 200 * k + (horiz ? 120 : 20) + range(0, 42)
        traffic.push({
          r,
          s,
          offset,
          phase,
          speed: 10,
          len,
          color: pick([0xc2485c, 0x1858b5, 0xf2ae30, 0x30a789, 0xe9effc, 0x777898, 0x8c48ba]),
        })
      }
    }
}
for (let x of xs) corridor(false, x, -1800, 1800, majorX(x))
for (let z of zs)
  if (z !== -800) {
    if (spans(z)) corridor(true, z, -1800, 1800, majorZ(z))
    else for (let a of [-1800, 200]) corridor(true, z, a, a + 1600, majorZ(z))
  }
// Populate the plaza by the starting intersection and the falls lookout.
walks.push({ X: -584.5, Z: 89, along: false }, { X: -687, Z: -1215, along: true })
const people = walks.flatMap((w) =>
  Array.from({ length: w.Z < -600 ? 2 : 5 }, () => ({
    ...w,
    phase: rand() * 280,
    speed: range(0.8, 1.7),
    coat: pick([0x32b3bd, 0xee5544, 0xffbd56, 0x9150d1, 0xd4dddd]),
    skin: pick([0x945e4a, 0xeca986, 0xc6855d]),
  })),
)
for (let i = 0; i < 5; i++)
  people.push({ ...people[i], X: -584.8, Z: 72, along: false, phase: 85 + i * 3, speed: 1 })

function animate(t, x, z) {
  passers.length=0
  contacts.count=bodywork.count=windshield.count=tires.count=actors.count = lights.count = 0
  for (let a of traffic) {
    let { r, s, offset, phase, speed, len, color } = a
    if (abs(r.horiz ? r.z - z : r.x - x) > 275) continue
    let distance = (phase + (t + 8) * speed) % len
    let X = r.x + (r.horiz ? (s > 0 ? distance : len - distance) : -s * offset),
      Z = r.z + (r.horiz ? s * offset : s > 0 ? distance : len - distance)
    if ((X - x) ** 2 + (Z - z) ** 2 > 260 ** 2) continue
    const dx=X-x,dz=Z-z,d2=dx*dx+dz*dz
    if(menu&&d2<140)continue
    if(d2<50*50){
     const distanceToCar=Math.sqrt(d2+1),lateral=dx*cos(yaw)+dz*sin(yaw)
     const listener=touring?0:state.u*(dx*sin(yaw)-dz*cos(yaw))+state.v*lateral
     passers.push({d2,pan:lateral/distanceToCar,approach:(listener-(r.horiz?dx:dz)*s*speed)/distanceToCar})
    }
    origin.set(X, Y(Z), Z)
    theta = r.horiz ? (s * pi) / 2 : s > 0 ? 0 : pi
    contact(3.2,6.3,.068)
    part(0, .61, 0, 1.94,.73,4.36,color,false,0,bodywork)
    part(0,.35,0,1.83,.17,4.28,0x0d1227)
    part(0,.65,-2.171,1.76,.28,.043,0x111425)
    part(0,.51,-2.198,.4,.116,.02,0x73869b)
    part(0,.54,2.17,1.47,.24,.04,0x101725)
    part(0, 1.115, -0.14, 1.79, 0.68, 2.9, 0x15223a,false,0,windshield)
    part(0, 1.414, -0.14, 1.49, .094, 1.94, color,false,0,bodywork)
    for (let j of [-1, 1]) {
      part(j * 0.63, 0.738, 2.19, 0.57, 0.172, 0.05, 0xf7fffd, true)
      part(j * 0.62, 0.758, -2.19, 0.62, 0.185, 0.05, 0xff1435, true)
      part(j*.97,1.02,.71,.24,.105,.215,color)
      for (let k of [-1,1]){
       part(j*.893,.344,k*1.44,.27,.69,.69,0x080b14,false,0,tires)
       part(j*1.035,.344,k*1.44,.024,.46,.46,0x526385,false,0,tires)
      }
    }
  }
  for (let p of people) {
    if (abs(p.X - x) > 214 || abs(p.Z - z) > 214) continue
    let progress = (p.phase + t * p.speed) % 280,
      delta = abs(progress - 140) - 70
    let X = p.X + (p.along ? delta : 0),
      Z = p.Z + (p.along ? 0 : delta)
    if ((X - x) ** 2 + (Z - z) ** 2 > 145 ** 2) continue
    origin.set(X, Y(Z) + 0.23, Z)
    theta = (p.along ? pi / 2 : 0) + (progress < 140 ? pi : 0)
    contact(1.28,1.64,.048)
    part(0, 1.143, 0, 0.46, 0.662, 0.28, p.coat)
    part(0, 1.634, 0, 0.295, 0.313, 0.285, p.skin)
    part(0, 1.78, -0.024, 0.32, 0.12, 0.31, 0x191228)
    if (p.speed < 1.16) {
      part(0.235, 1.66, 0.18, 0.027, 0.92, 0.027, 0x8894a3)
      part(0, 2.01, 0.095, 1.17, 0.105, 1.13, p.coat)
      part(0, 2.11, 0.095, 0.78, 0.12, 0.76, p.coat)
    }
    for (let j of [-1, 1]) {
      let f = sin(progress * 4) * j
      part(j * 0.13, 0.455, f * 0.125, 0.18, 0.844, 0.204, 0x151d32, false, -f * 0.31)
      part(j * 0.13, 0.095, f * 0.246 + 0.04, 0.199, 0.143, 0.313, 0x080c19)
      part(j * 0.291, 1.113, -f * 0.112, 0.128, 0.65, 0.184, p.coat, false, f * 0.36)
    }
  }
  contacts.instanceMatrix.needsUpdate=true
  for (let o of [actors, lights,bodywork,windshield,tires]) {
    o.instanceMatrix.needsUpdate = true
    if(o.instanceColor)o.instanceColor.needsUpdate = true
  }
  waterfall.material.uniforms.time.value = t
}
// World-anchored rain wraps at the edges of the moving volume, never at the eye.
const rainGeo=new T.BufferGeometry(),drops=new Float32Array(12500*6)
for(let i=0;i<drops.length;i+=6){
 let px=rand()*54,py=rand()*24,pz=rand()*54
 drops.set([px,py,pz,px,py,pz],i)
}
rainGeo.setAttribute('position',new T.BufferAttribute(drops,3))
const rain=new T.LineSegments(rainGeo,new T.ShaderMaterial({
 uniforms:{...climate,eye:{value:cam.position},velocity:{value:new T.Vector2()}},
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`
 uniform float clock,storm;
 uniform vec3 eye;
 uniform vec2 velocity;
 varying float alpha;
 void main(){
  float k=fract(position.x*13.);
  float tip=float(gl_VertexID%2);
  vec3 box=vec3(54.,24.,54.);
  vec3 fall=vec3(1.4+1.2*storm,-14.-7.*k,1.);
  vec3 delta=mod(position+clock*fall-eye+box*.5,box)-box*.5;
  vec3 pt=eye+delta+(fall-vec3(velocity.x,0.,velocity.y))*(.013+.014*k)*tip;
  alpha=(.06+.22*k)*(.46+.54*storm)*smoothstep(1.7,4.,length(delta))*(1.-smoothstep(12.,26.,length(delta)))*(.4+.6*tip);
  gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
 }`,
 fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.36,.61,1.,alpha);}`
}))
rain.frustumCulled=false
scene.add(rain)
const shadow = new T.Mesh(
  new T.PlaneGeometry(6.9, 3.5),
  occlusion,
)
shadow.rotation.x = -pi / 2
scene.add(shadow)
const light = new T.PointLight(0x337fff, 2.4, 4)
scene.add(light)
const guides = {}
// Intersection blades and hanging avenue signs
for (let X of [-600, -1000, -1400])
  for (let Z of [0, 400, 800, 1200]) {
    for (let s of [-1, 1]) {
      box(X + s * 13, 4.15, Z - s * 13, 0.25, 8.3, 0.25, 0x20273d)
      box(X + s * 8.8, 8.25, Z - s * 13, 8.5, 0.22, 0.22, 0x20273d)
      box(X + s * 7, 7.27, Z - s * 13, 6.2, 1.8, 0.21, 0x0d455c)
      const guide = (guides[s] ??= basic({
        map: texture(512, 128, (c) => {
          c.fillStyle = '#124264'
          c.fillRect(0, 0, 512, 128)
          c.fillStyle = '#c0fbff'
          c.font = 'bold 48px Helvetica'
          c.fillText(s > 0 ? 'PORT ZERO  →' : '←  NEON CORE', 24, 82)
        }),
      }))
      put(plane, guide, X + s * 7, 7.27, Z - s * 13 + 0.13, 6, 1.53, 1)
    }
  }
const spots = [
  [-594, 35, 0],
  [-169, 6, pi / 2],
  [-650, -1206, -pi / 2],
  [458, 365, 0],
]
let x,
  z,
  yaw,
  speed = 0,
  view = 0,
  chosen = 0,
  map = false,
  hide = false,
  t = 0
const keys = new Set()
function jump(i) {
  chosen = i
  ;[x, z, yaw] = spots[i]
  speed = 0
  view = 0
  droplets.length = 0
  state = createDrive(x, z, yaw)
  old = { ...state }
  acc = travel = 0
  follow = yaw
  map = false
  updateHUD()
}
// Four setups on the shared wheel rig, with shaped bodywork and individual aero parts.
const fleet=[
 {name:'Vortex GT',paint:'Glacier silver',color:'#bfd2e5',style:'Balanced',power:1,grip:1,pitch:1,top:265},
 {name:'Phantom R',paint:'Signal red',color:'#ff1b32',style:'Supercar',power:1.42,grip:1.16,pitch:1.23,top:340},
 {name:'Titan V8',paint:'Solar orange',color:'#ff8816',style:'Muscle',power:1.19,grip:.91,pitch:.71,top:295},
 {name:'Spectre S',paint:'Ultraviolet',color:'#963aff',style:'Drift',power:.98,grip:.78,pitch:1.09,top:245}
]
const skies=['Auto','Clear','Drizzle','Storm']
let choice=0,weatherMode=0,menu=true,muted=false,audio=null,touring=false,tourTime=0,returnMenu=false
const passers=[]
const paintMeshes=[],panelsByCar=fleet.map(()=>new T.Group())
car.updateMatrixWorld(true)
car.traverse(o=>{
 if(!o.isMesh||o.parent.name!=='Vortex_GT')return
 if(o.material.name==='Glacier titanium')paintMeshes.push(o.material)
 // Warp in vehicle space so adjoining meshes retain matching seams.
 const source=o.geometry,positions=source.attributes.position
 const variants=[source]
 for(let i=1;i<4;i++){
  const g=source.clone(),p=g.attributes.position
  const undo=o.matrixWorld.clone().invert()
  for(let j=0;j<p.count;j++){
   const v=vec().fromBufferAttribute(positions,j).applyMatrix4(o.matrixWorld)
   const nose=T.MathUtils.smoothstep(-v.x,1.52,2.34)
   const roof=T.MathUtils.smoothstep(v.y,.84,1.26)
   const wing=v.x>1.77&&v.y>.79
   if(i===1){
    v.x-=nose*.17;v.y-=nose*.104+roof*.085
    if(wing)v.y=.8+(v.y-.8)*.45
    v.z*=1+.045*T.MathUtils.smoothstep(Math.abs(v.z),.68,1.)
   }else if(i===2){
    v.x-=nose*.18;v.y+=nose*.14
    if(wing)v.y=.8+(v.y-.8)*.23
    v.z*=1+.048*T.MathUtils.smoothstep(Math.abs(v.z),.68,1.)
   }else{
    if(wing){v.y+=Math.max(0,v.y-.805)*.48;v.z*=1.09}
    v.x+=nose*.08
   }
   v.applyMatrix4(undo);p.setXYZ(j,v.x,v.y,v.z)
  }
  g.computeBoundingSphere()
  variants.push(g)
 }
 o.userData.shapes=variants
})
const carbon=new T.MeshStandardMaterial({color:0x101522,roughness:.35,metalness:.45})
function trim(i,xyz,whd,angle=0,material=carbon){
 const o=new T.Mesh(new T.BoxGeometry(...whd),material)
 o.position.set(...xyz);o.rotation.z=angle;panelsByCar[i].add(o)
}
panelsByCar.forEach(g=>car.add(g))
for(const s of [-1,1]){
 trim(1,[.06,.15,s*1.02],[1.92,.068,.095])
 trim(1,[-2.24,.16,s*.83],[.65,.052,.22],.13)
 trim(1,[.73,.51,s*.989],[.26,.35,.046],.38)
 trim(2,[-1.712,.831,s*.177],[.73,.044,.138],-.034)
 trim(2,[.244,1.263,s*.176],[.703,.022,.136])
 trim(2,[2.26,.405,s*.704],[.12,.043,.43])
 trim(3,[.02,.195,s*.982],[1.99,.141,.074],0,new T.MeshStandardMaterial({color:0x6621dc}))
 trim(3,[-2.14,.18,s*.912],[.31,.075,.108])
 for(let j=0;j<4;j++)trim(3,[.48+j*.08,.536,s*.953],[.042,.33,.019],-.42)
}
trim(2,[-1.55,.82,0],[.628,.12,.386],-.025)
trim(2,[-1.873,.838,0],[.035,.062,.34],0,basic({color:0x040613}))
trim(1,[-2.434,.087,0],[.27,.062,1.96])
trim(3,[1.968,1.18,0],[.186,.033,2.08])
function selectCar(i){
 choice=i
 const a=fleet[i]
 paintMeshes.forEach(m=>m.color.set(a.color))
 car.traverse(o=>{if(o.userData.shapes)o.geometry=o.userData.shapes[i]})
 panelsByCar.forEach((g,k)=>g.visible=k===i)
 $('model').textContent=a.name
 $('paint').textContent=a.paint+'   /   '+a.style
 Array.from($('cars').children).forEach((o,k)=>o.setAttribute('aria-pressed',i===k))
}
function setWeather(i){
 weatherMode=i
 Array.from($('weather').children).forEach((o,k)=>o.setAttribute('aria-pressed',i===k))
 $('weatherName').textContent=skies[i].toUpperCase()
}
fleet.forEach((a,i)=>{
 const btn=document.createElement('button')
 btn.innerHTML='<i style="--paint:'+a.color+'"></i><span>'+a.name+'</span><small>'+a.style+'</small>'
 btn.onclick=()=>{selectCar(i);btn.blur()};$('cars').append(btn)
})
skies.forEach((label,i)=>{
 const btn=document.createElement('button')
 btn.textContent=label;btn.onclick=()=>{setWeather(i);btn.blur()};$('weather').append(btn)
})
function unlock(){
 if(!muted&&window.AudioContext){
  audio??=synth()
  audio.resume()
 }
}
function mute(){
 muted=!muted
 if(muted)audio?.silence();else unlock()
 $('muteBtn').textContent='V　Sound '+(muted?'off':'on')
 $('soundName').textContent=muted?'  /  MUTED':''
}
function start(){
 unlock();keys.clear();menu=false
 $('go').textContent='Resume drive   →'
 document.activeElement?.blur()
 updateHUD()
}
function garage(){
 keys.clear();map=false;menu=true;audio?.silence()
 updateHUD()
}
function toggleTour(){
 keys.clear();map=false
 if(!touring){
  unlock();returnMenu=menu;menu=false;tourTime=0;touring=true;droplets.length=0
 }else{
  touring=false;menu=returnMenu;$('fade').style.opacity=0
 }
 document.activeElement?.blur()
 updateHUD()
}
$('go').onclick=start
$('tourBtn').onclick=toggleTour
$('muteBtn').onclick=mute
selectCar(0);setWeather(0)
function updateHUD() {
 $('garage').hidden=!menu
 $('hud').hidden=hide||map||menu||touring
 $('atlas').style.display=map?'block':'none'
 if(map)drawMap()
}
addEventListener('keydown',e=>{
 if(e.repeat)return
 if(e.code==='KeyV'){mute();return}
 if(e.code==='KeyT'){toggleTour();return}
 if(e.code==='KeyB'){setWeather((weatherMode+1)%4);return}
 if(touring){if(e.code==='Escape')toggleTour();return}
 if(e.code==='Escape'){if(menu)start();else if(map){map=false;updateHUD()}else garage();return}
 if(menu){
  if(e.code==='Enter'&&e.target.tagName!=='BUTTON')start()
  if(e.code==='ArrowLeft'||e.code==='ArrowRight')selectCar((choice+(e.code==='ArrowLeft'?3:1))%4)
  if(/^[1-4]$/.test(e.key))selectCar(+e.key-1)
  return
 }
 if(e.code==='KeyM'){map=!map;keys.clear();if(map)audio?.silence();updateHUD();return}
 if(map)return
 keys.add(e.code)
 if(/^[1-4]$/.test(e.key))jump(+e.key-1)
 if(e.code==='KeyC')view=(view+1)%4
 if(e.code==='KeyR')jump(chosen)
 if(e.code==='KeyH'){hide=!hide;updateHUD()}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden){audio?.silence();keys.clear()}})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => keys.clear())
const down = (a, b) => +(keys.has(a) || keys.has(b))
function inYard(X, Z) {
  return X > 400 && X < 600 && Z > 200 && Z < 400
}
function roadOK(X, Z) {
  if (inYard(X, Z)) return true
  if (max(abs(X), abs(Z)) > 1810) return false
  let q = Math.round(X / 200) * 200,
    r = Math.round(Z / 200) * 200
  return (
    (q !== 0 && abs(X - q) < (majorX(q) ? 11.1 : 4.8)) ||
    (r !== -800 && abs(Z - r) < (majorZ(r) ? 11.1 : 4.8) && (abs(X) >= 200 || spans(r)))
  )
}
// Water spray from the spinning rear tires. Particles stay in world space.
const sprayPositions = new Float32Array(180 * 3)
const sprayGeo = new T.BufferGeometry()
sprayGeo.setAttribute('position', new T.BufferAttribute(sprayPositions, 3))
const spray = new T.Points(
  sprayGeo,
  new T.PointsMaterial({
    map: halo.map,
    size: 1.28,
    color: 0x99dcff,
    opacity: 0.37,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
)
scene.add(spray)
spray.frustumCulled = false
const droplets = []
function tireSpray(dt) {
  if (state.drifting || (state.lock > 0.38 && speed > 5)) {
    for (let i = 0; i < Math.round(dt * 260); i++) {
      const pos = car.localToWorld(vec(1.5, 0.1, (i % 2 ? 1 : -1) * 0.87))
      droplets.push({ pos, age: 0, v: vec(range(-2, 2), range(0.35, 1.95), range(-2, 2)) })
    }
  }
  while (droplets.length > 180 || droplets[0]?.age > 0.55) droplets.shift()
  droplets.forEach((d, i) => {
    d.age += dt
    d.pos.addScaledVector(d.v, dt)
    d.v.y -= dt * 4.6
    d.pos.toArray(sprayPositions, i * 3)
  })
  sprayGeo.setDrawRange(0, droplets.length)
  sprayGeo.attributes.position.needsUpdate = true
}
const wheel = car.getObjectByName('SteeringWheel')
const grip = new T.MeshStandardMaterial({ color: 0x16253b, roughness: 0.69 })
const panels = new T.MeshStandardMaterial({ color: 0x344765, roughness: 0.55 })
const trimGlove = basic({ color: 0x5ceaff })
const soft = new T.SphereGeometry(1, 14, 10)
const arms = []
for (let s of [-1, 1]) {
  const hand = new T.Group()
  wheel.add(hand)
  hand.position.set(0, 0.032, s * 0.174)
  hand.rotation.x = -s * 0.18
  function pad(m, x, y, z, w, h, d, angle = 0) {
    const o = new T.Mesh(soft, m)
    o.position.set(x, y, z * s)
    o.scale.set(w, h, d)
    o.rotation.x = s * angle
    hand.add(o)
  }
  pad(grip, 0.024, 0, 0.012, 0.044, 0.057, 0.037)
  pad(panels, 0.054, 0.003, 0.016, 0.018, 0.042, 0.03)
  for (let j = 0; j < 4; j++) {
    const y = 0.038 - j * 0.023
    pad(grip, -0.002, y, 0.017, 0.036, 0.014, 0.026)
    pad(grip, -0.025, y, -0.004, 0.016, 0.013, 0.024)
    pad(panels, 0.022, y, 0.036, 0.02, 0.01, 0.01)
  }
  pad(panels, 0.02, 0.034, -0.021, 0.023, 0.035, 0.017, 0.74)
  pad(trimGlove, 0.071, 0.008, 0.014, 0.002, 0.004, 0.021)
  pad(grip, 0.076, -0.029, 0.017, 0.045, 0.04, 0.04)
  const sleeve = new T.Mesh(new T.CylinderGeometry(0.042, 0.067, 1, 18), grip)
  const cuff = new T.Mesh(new T.CylinderGeometry(0.045, 0.046, 0.018, 18), trimGlove)
  car.add(sleeve, cuff)
  arms.push({ s, hand, sleeve, cuff })
}
const panelMap = texture(256, 128, () => {})
const panel = new T.Mesh(new T.PlaneGeometry(0.108, 0.054), basic({ map: panelMap }))
panel.rotation.y = pi / 2
panel.position.set(-0.396, 0.694, 0.416)
car.add(panel)
let readout = -1
function driver(kmh) {
  if (kmh !== readout) {
    readout = kmh
    const c = panelMap.image.getContext('2d')
    c.fillStyle = '#070a10'
    c.fillRect(0, 0, 256, 128)
    c.fillStyle = '#c5faff'
    c.font = 'bold 90px Arial'
    c.textAlign = 'center'
    c.fillText(kmh, 128, 96)
    panelMap.needsUpdate = true
  }
  for (const { s, hand, sleeve, cuff } of arms) {
    hand.visible = sleeve.visible = cuff.visible = view === 2&&!menu&&!touring
    if (view !== 2) continue
    const elbow = vec(0.19, 0.48, 0.416 + s * 0.264)
    const wrist = car.worldToLocal(hand.localToWorld(vec(0.078, -0.034, 0.017 * s)))
    const axis = wrist.clone().sub(elbow)
    sleeve.scale.y = axis.length()
    sleeve.position.lerpVectors(elbow, wrist, 0.5)
    sleeve.quaternion.setFromUnitVectors(vec(0, 1, 0), axis.normalize())
    cuff.quaternion.copy(sleeve.quaternion)
    cuff.position.copy(wrist).addScaledVector(axis, -0.035)
  }
}
let state,
  old,
  acc = 0,
  travel = 0,
  follow = 0
const views = ['CHASE', 'HOOD', 'COCKPIT', 'CINEMA']
function move(dt) {
  const input = {
    setup:fleet[choice],
    gas: down('KeyW', 'ArrowUp'),
    reverse: down('KeyS', 'ArrowDown'),
    turn: down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'),
    hand: +keys.has('Space'),
  }
  acc += dt
  while (acc >= STEP) {
    Object.assign(old, state)
    tick(state, input, roadOK, 0.5 * (Y(state.z - 1) - Y(state.z + 1)) * cos(state.yaw))
    acc -= STEP
  }
  const sample = (k) => old[k] + ((state[k] - old[k]) * acc) / STEP
  x = sample('x')
  z = sample('z')
  yaw = sample('yaw')
  speed = Math.hypot(state.u, state.v)
  const distance = sample('distance')
  spin(distance - travel, sample('steer') * (0.37 + 0.63 / (1 + (speed / 14) ** 2)))
  travel = distance
  const y = Y(z),
    pitch = (Y(z - 1) - Y(z + 1)) * 0.5 * cos(yaw)
  car.position.set(x, y + 0.058, z)
  car.rotation.set(sample('roll'), -yaw - pi / 2, -pitch - sample('pitch'), 'YXZ')
  shadow.position.set(x, y + 0.072, z)
  shadow.rotation.set(-pi / 2, pi / 2 - yaw, 0, 'YXZ')
  light.position.set(x, y + 1.6, z)
  driver(Math.round(speed * 3.6))
  tireSpray(dt)
  follow += (yaw + (state.u > 3 ? state.slip * 0.62 : 0) - follow) * (1 - Math.exp(-dt * 6.5))
  const boost = min(1, speed / 55)
  cam.fov = [61 + boost * 9, 68 + boost * 7, 81, 71 + boost * 6][view]
  cam.near = view === 2 ? 0.035 : 0.14
  cam.updateProjectionMatrix()
  if (view === 1 || view === 2) {
    let hood = view === 1
    cam.position.copy(car.localToWorld(hood ? vec(-0.93, 1.038, 0) : vec(0.273, 1.058, 0.416)))
    cam.lookAt(car.localToWorld(hood ? vec(-11, 0.16, 0) : vec(-4.73, -0.04, 0.416)))
  } else {
    const wide = view === 3
    const look = follow + (wide ? 0.26 * sin(t * 0.29) + 0.23 : 0)
    let behind = wide ? 12.8 + boost * 2 : 7.65 + boost * 0.95
    cam.position.set(x - sin(look) * behind, 0, z + cos(look) * behind)
    cam.position.y = Y(cam.position.z) + (wide ? 4.7 + 0.69 * sin(t * 0.47) : 2.5)
    cam.lookAt(x + sin(follow) * 4, y + 1.48 + pitch * 4, z - cos(follow) * 4)
  }
  sky.position.copy(cam.position)

  if(!menu&&!touring){surface(z);stream(x,z)}
}
function instruments() {
  const kmh = Math.round(speed * 3.6)
  $('speed').textContent = kmh
  $('camera').textContent = views[view]
  $('drift').textContent = String(floor(state.score)).padStart(5, '0')
  $('combo').textContent =
    state.chain >= 1
      ? '+' + floor(state.chain) + '   /   ' + Math.round((abs(state.slip) * 180) / pi) + '°'
      : ''
  $('gear').textContent =
    state.u < -0.1
      ? 'R'
      : kmh < 1
        ? 'N'
        : String(1 + [52, 90, 132, 174, 219].filter((n) => kmh >= n).length)
  const c = $('dial').getContext('2d')
  c.save()
  c.clearRect(0, 0, 400, 400)
  c.translate(200, 200)
  const start = 0.77 * pi,
    sweep = 1.46 * pi,
    fraction = min(1, kmh / 280)
  const circle = (r, a, b, w, col) => {
    c.beginPath()
    c.strokeStyle = col
    c.lineWidth = w
    c.arc(0, 0, r, a, b)
    c.stroke()
  }
  circle(174, start, start + sweep, 10, '#d8edff44')
  circle(174, start, start + fraction * sweep, 10, state.drifting ? '#ff6caa' : '#64f9ff')
  for (let i = 0; i <= 56; i++) {
    const a = start + (sweep * i) / 56
    circle(i % 4 ? 156 : 150, a, a + 0.012, i % 4 ? 8 : 19, i > 47 ? '#ff6186' : '#e1f2ff')
    if (!(i % 8)) {
      c.font = 'bold 20px Arial'
      c.textAlign = 'center'
      c.fillStyle = '#cae8ff'
      c.fillText(i * 5, 125 * cos(a), 125 * sin(a) + 7)
    }
  }
  c.rotate(start + sweep * fraction)
  c.fillStyle = '#fff'
  c.beginPath()
  c.moveTo(132, 0)
  c.lineTo(189, -6)
  c.lineTo(189, 6)
  c.fill()
  c.restore()
}
function chart(ctx) {
  ctx.fillStyle = '#071831'
  ctx.fillRect(-2050, -2050, 4100, 4100)
  ctx.fillStyle = '#103449'
  ctx.fillRect(-2000, -2000, 4000, 1400)
  ctx.fillStyle = '#231e3d'
  ctx.fillRect(-2000, -600, 1820, 2600)
  ctx.fillStyle = '#332536'
  ctx.fillRect(180, -600, 1820, 2600)
  ctx.strokeStyle = '#ffbb55'
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.arc(500, 300, 69, 0, 2 * pi)
  ctx.stroke()
  for (let b of blocks) {
    ctx.fillStyle = ['#433460', '#623f41', '#20535d'][floor(b.id / 4)]
    ctx.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
  }
  for (let r of roads) {
    ctx.lineWidth = r.half === 12 ? 15 : 6
    ctx.strokeStyle = r.half === 12 ? '#89c6d9' : '#536587'
    ctx.beginPath()
    ctx.moveTo(r.x, r.z)
    ctx.lineTo(r.horiz ? r.end : r.x, r.horiz ? r.z : r.end)
    ctx.stroke()
  }
  for (let z of bridges) {
    ctx.fillStyle = '#ffac60'
    ctx.fillRect(-180, z - 10, 360, 20)
  }
}
const plan = document.createElement('canvas')
plan.width = plan.height = 2048
const pen = plan.getContext('2d')
pen.translate(1024, 1024)
pen.scale(0.512, 0.512)
chart(pen)
function drawMap() {
  const canvas = $('atlas'),
    W = (canvas.width = innerWidth),
    H = (canvas.height = innerHeight),
    c = canvas.getContext('2d')
  c.fillStyle = '#060d1e'
  c.fillRect(0, 0, W, H)
  let a = min(H * 0.9, W * 0.62),
    X = (W - a - W * 0.27) / 2,
    Z = (H - a) / 2
  c.drawImage(plan, X, Z, a, a)
  c.save()
  c.translate(X + a / 2, Z + a / 2)
  c.scale(a / 4000, a / 4000)
  function label(txt, x, z, color) {
    c.textAlign = 'center'
    c.font = 'bold 78px Arial'
    c.lineWidth = 26
    c.strokeStyle = '#080f22'
    c.strokeText(txt, x, z)
    c.fillStyle = color
    c.fillText(txt, x, z)
  }
  label('SKYLINE HEIGHTS', 510, -1310, '#6bffde')
  label('NEON CORE', -1030, 520, '#ff9eed')
  label('PORT ZERO', 1020, 510, '#ffb46d')
  label('≈', -701, -1231, '#64f8ff')
  c.translate(x, z)
  c.rotate(yaw)
  c.fillStyle = 'white'
  c.strokeStyle = '#009fff'
  c.lineWidth = 16
  c.beginPath()
  c.moveTo(0, -72)
  c.lineTo(45, 45)
  c.lineTo(0, 25)
  c.lineTo(-45, 45)
  c.closePath()
  c.stroke()
  c.fill()
  c.restore()
  c.translate(X + a + W * 0.038, H * 0.143)
  function text(s, y, h, col = '#edfbff', weight = 'bold') {
    c.font = weight + ' ' + W * h + 'px Arial'
    c.fillStyle = col
    c.fillText(s, 0, H * y)
  }
  text('NEON   /   DRIFT', 0, 0.011, '#5ef1ff')
  text('City map', 0.079, 0.034)
  text('4 × 4 KM     /     NORTH ↑', 0.133, 0.011, '#9fbacf')
  ;[
    ['01    Neon Core', '#ff9eed', 'Shops and high-rises'],
    ['02    Port Zero', '#ffb46d', 'Bridges and container docks'],
    ['03    Skyline Heights', '#6bffde', 'Villas and the waterfall'],
  ].forEach(([name, col, desc], i) => {
    text(name, 0.244 + i * 0.117, 0.016, col)
    text(desc, 0.28 + i * 0.117, 0.011, '#b7cbe0', 'normal')
  })
  text('≈   Waterfall      ▬   Bridge', 0.618, 0.011, '#abdaea')
  text('1–3   TRAVEL    4   YARD    M   CLOSE', 0.716, 0.011, '#60f6ff')
}
function mini() {
  let c = $('mini').getContext('2d')
  c.save()
  c.translate(70, 70)
  c.rotate(-yaw)
  c.drawImage(plan, -(2000 + x) * 0.22, -(2000 + z) * 0.22, 880, 880)
  c.restore()
  c.fillStyle = '#fff'
  c.beginPath()
  c.moveTo(70, 58)
  c.lineTo(78, 78)
  c.lineTo(70, 74)
  c.lineTo(62, 78)
  c.fill()
}
// Linear HDR pipeline. A quarter-resolution mip chain spreads small lamps and broad halos.
const frame=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:2,depthTexture:new T.DepthTexture(1,1)})
const bloom=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
const screenCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
const postQuad=new T.Mesh(new T.PlaneGeometry(2,2))
postQuad.frustumCulled=false
const postScene=new T.Scene()
postScene.add(postQuad)
const uniforms={...climate,src:{value:frame.texture},depthMap:{value:frame.depthTexture},glare:{value:bloom.texture},pixel:{value:new T.Vector2()},blur:{value:0},nearPlane:{value:.14}}
function pass(fragmentShader){
 return new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader})
}
const highlights=pass(`
 varying vec2 v;uniform sampler2D src;uniform vec2 pixel;
 vec3 extractAt(vec2 uv){
  vec3 s=texture2D(src,uv).rgb;
  float a=max(s.r,max(s.g,s.b));
  return s*smoothstep(.23,1.02,a);
 }
 void main(){
  vec2 p=vec2(pixel.x,-pixel.y);
  vec3 c=extractAt(v+pixel)+extractAt(v-pixel)+extractAt(v+p)+extractAt(v-p);
  gl_FragColor=vec4(c*.25,1.);
 }`)
const finish=pass(`
 varying vec2 v;
 uniform sampler2D src,glare,depthMap,grain;
 uniform float clock,storm,twilight,blur,nearPlane;
 uniform vec3 haze;
 vec3 haloAt(float level,float radius){
  vec2 d=vec2(.00059,.00094)*radius;
  return .25*(textureLod(glare,v+d,level).rgb+textureLod(glare,v-d,level).rgb+
   textureLod(glare,v+vec2(d.x,-d.y),level).rgb+textureLod(glare,v+vec2(-d.x,d.y),level).rgb);
 }
 void main(){
  vec2 delta=v-vec2(.5,.535);
  float edge=dot(delta,delta);
  float z=texture2D(depthMap,v).r;
  float dist=nearPlane/(1.-z*(1.-nearPlane/1200.));
  vec3 c=texture2D(src,v).rgb;
  if(blur>.001 && dist>2.){
   vec2 stepUV=delta*blur*smoothstep(.018,.31,edge)*.008;
   c=(c*2.+texture2D(src,v-stepUV).rgb+texture2D(src,v-2.*stepUV).rgb+
    texture2D(src,v+stepUV).rgb+texture2D(src,v+2.*stepUV).rgb)/6.;
  }
  float wisps=texture2D(grain,v*vec2(.016,.03)+vec2(clock*.00096,.03)).g;
  float fog=smoothstep(14.,130.,dist)*(1.-smoothstep(190.,480.,dist));
  c=mix(c,haze*1.6,fog*(.15+.42*storm)*wisps);
  vec3 bloom=haloAt(.7,3.)*.46+haloAt(2.2,9.)*.61+haloAt(3.8,25.)*.71+haloAt(5.2,65.)*.52;
  c+=bloom*.58;
  c*=vec3(1.05,.98,1.11)*1.04*(1.-.86*edge);
  c=mix(vec3(dot(c,vec3(.22,.68,.1))),c,1.13);
  c=max(vec3(0.),c-.0025);
  c=c*(1.+c*.14)/(.93+c);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`)
let scale=1,count=0,total=0,good=0
function drawFrame(dt){
 const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale)
 if(frame.width!==w||frame.height!==h){
  frame.setSize(w,h);bloom.setSize(Math.ceil(w/4),Math.ceil(h/4))
  uniforms.pixel.value.set(1/w,1/h)
  renderer.domElement.dataset.internal=w+'x'+h
 }
 uniforms.nearPlane.value=cam.near
 uniforms.blur.value=T.MathUtils.smoothstep(speed,26,54)
 renderer.setRenderTarget(frame);renderer.render(scene,cam)
 postQuad.material=highlights
 renderer.setRenderTarget(bloom);renderer.render(postScene,screenCam)
 postQuad.material=finish
 renderer.setRenderTarget(null);renderer.render(postScene,screenCam)
 // Reduce internal pixel cost if sustained frame times approach 20 ms.
 if(t<1.5||document.hidden)return
 total+=dt;count++
 if(total>1.25){
  if(count/total<54){scale=max(.65,scale-.1);good=0}
  else if(count/total>59&&++good>=8){scale=min(1,scale+.05);good=0}
  count=total=0
 }
}
let ruby
car.traverse(o=>{if(o.material?.name==='Ruby')ruby=o})
const rim=new T.PointLight(0xff248d,14,9)
scene.add(rim)
const dawn=new T.Color(0x934f87), midnight=new T.Color(0x283c79)
function weather(){
 const wet=climate.storm.value=[.5-.5*cos(t*.235),0,.18,1][weatherMode]
 const skyMix=climate.twilight.value=.5+.5*sin(t*.039-.62)
 climate.clock.value=t
 scene.fog.color.copy(midnight).lerp(dawn,.75*skyMix).multiplyScalar(.68+.55*wet)
 scene.fog.density=.0039+.00365*wet
 key.color.setRGB(.57+.4*skyMix,.66,.98)
 key.intensity=1.75-.6*wet
 rainGeo.setDrawRange(0,weatherMode===1?0:2*floor(1300+11200*wet))
 rain.material.uniforms.velocity.value.set(sin(yaw)*state.u+cos(yaw)*state.v,-cos(yaw)*state.u+sin(yaw)*state.v)
 ground.material.uniforms.heading.value.set(sin(yaw),-cos(yaw))
 ground.material.uniforms.driverXZ.value.set(x,z)
 if(touring){ground.material.uniforms.driverXZ.value.set(9000,9000)}
 if(touring||menu)rain.material.uniforms.velocity.value.set(0,0)
 const brake=menu?1:1+1.8*max(state.brake,state.lock)
 ground.material.uniforms.stopLight.value=brake
 rim.position.set(x-3.4,Y(z)+2.2,z-.75)
 rim.intensity=6+11*(.5+.5*sin((x+z)*.22))
 if(ruby)ruby.material.emissiveIntensity=3.9*brake
}

// Each shot stays in a clear avenue or above open water. Fade at the cut.
const shots=[
 [[-600,3,93],[-600,7,-24],[-600,8,3],[-600,18,-126]],
 [[-164,8,0],[-19,4,0],[-49,30,0],[92,11,0]],
 [[-21,21,-48],[87,18,-131],[158,20,-76],[176,25,-193]],
 [[-600,77,-1030],[-600,64,-1171],[-600,75,-1175],[-600,65,-1280]],
 [[-630,61,-1203],[-744,64,-1198],[-701,76,-1250],[-705,78,-1250]],
 [[-828,112,0],[-703,72,0],[-720,8,0],[-582,19,0]]
]
function stage(dt){
 const preview=menu||touring
 car.visible=shadow.visible=!touring; spray.visible=!preview
 light.visible=rim.visible=!touring
 if(!preview){move(dt);return}
 speed=0
 if(touring){
  tourTime=(tourTime+dt)%(shots.length*12)
  const shot=shots[floor(tourTime/12)],u=tourTime%12/12
  const point=(i)=>vec(...shot[i]).lerp(vec(...shot[i+1]),u)
  cam.position.copy(point(0));cam.lookAt(point(2))
  x=cam.position.x;z=cam.position.z
  yaw=Math.atan2(point(2).x-x,z-point(2).z)
  cam.fov=54
  $('fade').style.opacity=1-T.MathUtils.smoothstep(min(u,1-u),0,.048)
 }else{
  ;[x,z,yaw]=spots[0]
  car.position.set(x,Y(z)+.058,z);car.rotation.set(0,-yaw-pi/2,0,'YXZ')
  shadow.position.set(x,Y(z)+.072,z);shadow.rotation.set(-pi/2,pi/2-yaw,0,'YXZ')
  light.position.set(x,Y(z)+1.6,z);spin(0,0);driver(0)
  const theta=yaw+.73+.16*sin(t*.25)
  const dist=9.43*max(1,1.6/cam.aspect)
  cam.position.set(x+sin(theta)*dist,Y(z)+1.94+.16*sin(t*.44),z-cos(theta)*dist)
  cam.lookAt(x+cos(theta)*1.48,Y(z)+.64,z+sin(theta)*1.48)
  cam.fov=36
 }
 cam.near=.1;cam.updateProjectionMatrix()
 sky.position.copy(cam.position);surface(z);stream(x,z)
}
function mixSound(){
 if(!audio)return
 passers.sort((a,b)=>a.d2-b.d2)
 audio.update({speed,throttle:state.throttle,slide:state.drifting?min(1,abs(state.slip)*2.8):0,
  rain:weatherMode===1?0:.19+climate.storm.value*.81,traffic:passers,pitch:fleet[choice].pitch,
  enabled:!muted&&!menu&&!document.hidden,driving:!touring,interior:view===2&&!touring})
}

let prev = 0,
  frames = 0,
  then = 0
jump(0)
$('load').remove()
function loop(now) {
  let dt = min(0.1, (now - prev) / 1000)
  prev = now
  if (!map) {
    t += dt
    stage(dt)
    animate(t, x, z)
    weather();mixSound();drawFrame(dt)
    if (!hide&&!menu&&!touring) {
      mini()
      instruments()
      $('zone').textContent = inYard(x, z)
        ? 'DRIFT YARD'
        : z < -600
          ? 'SKYLINE HEIGHTS'
          : x > 0
            ? 'PORT ZERO'
            : 'NEON CORE'
    }
  }
  if (!then) then = now
  if (now - then >= 1000) {
    $('stats').textContent = Math.round((frames * 1000) / (now - then)) + ' FPS'
    frames = 0
    then = now
  }
  frames++
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
