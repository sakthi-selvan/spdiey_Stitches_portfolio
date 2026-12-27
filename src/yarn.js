// Draws one product as instanced yarn stitches, and re-crochets it into the next on the GPU.
import * as T from 'three';
import { shape, NAMES, FIXED, DEFAULT, pictureColour } from './shapes.js';

const COUNT = Math.max(...NAMES.map(n => shape(n).p.length));

// One "V" stitch: two plump yarn lobes meeting at the bottom.
function stitchGeometry(low) {
  const A = low ? 6 : 8, B = low ? 4 : 6, pos = [], nor = [], lobe = [], idx = [];
  for (const side of [-1, 1]) {
    const base = pos.length / 3, tilt = side * -.36, c = Math.cos(tilt), s = Math.sin(tilt);
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
      const t = j / B * Math.PI, a = i / A * 2 * Math.PI;
      const n = [Math.sin(t) * Math.cos(a), -Math.cos(t), Math.sin(t) * Math.sin(a)];
      let x = n[0] * .235, y = n[1] * .66, z = n[2] * .25 + .1 * (1 - n[1] * n[1]);
      pos.push(x * c - y * s + side * .22, x * s + y * c, z);
      const nx = n[0] / .235, ny = n[1] / .66, nz = n[2] / .25, l = Math.hypot(nx, ny, nz);
      nor.push((nx * c - ny * s) / l, (nx * s + ny * c) / l, nz / l);
      lobe.push(a * side, j / B);
    }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) {
      const k = base + j * (A + 1) + i;
      idx.push(k, k + A + 1, k + 1, k + 1, k + A + 1, k + A + 2);
    }
  }
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('lobe', new T.Float32BufferAttribute(lobe, 2));
  g.setIndex(idx);
  g.instanceCount = COUNT;
  return g;
}

const VERT = /* glsl */`
attribute vec4 aP0; attribute vec4 aP1; attribute vec4 aQ0; attribute vec4 aQ1; attribute float aI;
uniform float uMix; uniform vec4 uPoke;
vec3 turn(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
float stitchK(){ return smoothstep(0., 1., clamp((uMix - aI*.62)/.38, 0., 1.)); }
vec4 stitchQ(float k){ vec4 b = dot(aQ0,aQ1) < 0. ? -aQ1 : aQ1; return normalize(mix(aQ0, b, k) + vec4(0.,0.,.0001,0.)); }
vec3 stitchP(vec3 v, float k, vec4 q){
  float air = sin(3.14159*k), h = aI*91.7;
  vec3 c = mix(aP0.xyz, aP1.xyz, k) + air*vec3(sin(h)*.42, cos(h*1.7)*.42, .35+.35*sin(h*2.3));
  vec3 d = c - uPoke.xyz; c += normalize(d+1e-4)*exp(-dot(d,d)*9.)*uPoke.w;
  return c + turn(q, v*mix(aP0.w, aP1.w, k)*(1.-.25*air));
}`;

function stitched(mat, uniforms, colour) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT + (colour ? 'attribute vec3 aC0; attribute vec3 aC1; attribute vec2 lobe; varying vec3 vYarn; varying vec2 vLobe; varying float vDeep;' : ''))
      .replace('#include <begin_vertex>', `float kk = stitchK(); vec3 transformed = stitchP(position, kk, stitchQ(kk));` + (colour ? 'vYarn = mix(aC0, aC1, kk); vLobe = lobe; vDeep = smoothstep(-.2, .3, position.z);' : ''));
    if (!colour) return;
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = turn(stitchQ(stitchK()), normal);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vYarn; varying vec2 vLobe; varying float vDeep; float ply;')
      .replace('#include <color_fragment>', `ply = .5 + .5*sin(vLobe.x*2. + vLobe.y*15.);
        diffuseColor.rgb = vYarn * mix(.42, 1., vDeep) * mix(.8, 1.06, ply);`)
      .replace('#include <normal_fragment_maps>', `{
        vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition);
        vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        vec3 grad = sign(det)*(dFdx(ply)*r1 + dFdy(ply)*r2);
        normal = normalize(max(abs(det),1e-9)*normal + grad*.006);
      }`)
      .replace('#include <opaque_fragment>', `outgoingLight += vYarn*.28*pow(1.-saturate(dot(normal, normalize(vViewPosition))), 2.5);
        #include <opaque_fragment>`);
  };
  return mat;
}

export function yarnMesh(low) {
  const g = stitchGeometry(low), u = { uMix: { value: 0 }, uPoke: { value: new T.Vector4(0, 0, 9, 0) } };
  const attr = (n, size) => { const a = new T.InstancedBufferAttribute(new Float32Array(COUNT * size), size); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  const P = [attr('aP0', 4), attr('aP1', 4)], Q = [attr('aQ0', 4), attr('aQ1', 4)], C = [attr('aC0', 3), attr('aC1', 3)];
  const I = attr('aI', 1);
  let M = COUNT; // stitches in play: the larger of the two products on show

  const mesh = new T.Mesh(g, stitched(new T.MeshLambertMaterial(), u, true));
  mesh.customDepthMaterial = stitched(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), u, false);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;

  const col = new T.Color();
  const paint = (slot, name, colours) => {
    const w = shape(name), n = w.p.length, pal = {};
    const rgb = w.rgb?.map(j => { const [r, g, b] = pictureColour(j); col.setRGB(r / 255, g / 255, b / 255, T.SRGBColorSpace); return [col.r, col.g, col.b]; });
    for (const r of new Set(w.r)) { col.set(r < 3 ? (colours || DEFAULT[name])[r] : FIXED[r]); pal[r] = [col.r, col.g, col.b]; }
    for (let i = 0; i < M; i++) {
      const k = Math.floor(i * n / M), c = w.rgb ? rgb[k] : pal[w.r[k]], v = .93 + .14 * ((k * 7919 % 97) / 97);
      C[slot].array.set([c[0] * v, c[1] * v, c[2] * v], i * 3);
    }
    C[slot].needsUpdate = true;
  };
  const pair = (a, aCol, b, bCol) => {
    M = Math.max(shape(a).p.length, shape(b).p.length); g.instanceCount = M;
    for (let i = 0; i < M; i++) I.array[i] = i / M;
    I.needsUpdate = true; load(0, a, aCol); load(1, b, bCol);
  };
  const load = (slot, name, colours) => {
    const w = shape(name), n = w.p.length;
    let last = -1;
    for (let i = 0; i < M; i++) {
      const k = Math.floor(i * n / M), p = w.p[k], q = w.q[k];
      P[slot].array.set([p.x, p.y, p.z, k === last ? 0 : w.s[k]], i * 4);
      Q[slot].array.set([q.x, q.y, q.z, q.w], i * 4);
      last = k;
    }
    P[slot].needsUpdate = Q[slot].needsUpdate = true;
    paint(slot, name, colours);
  };
  // where the hook is working right now
  const frontier = (mix, out) => {
    const i = Math.min(M - 1, Math.floor(Math.max(0, Math.min(1, (mix - .3) / .62)) * M));
    return out.fromArray(P[1].array, i * 4);
  };
  return { mesh, u, pair, paint, frontier };
}

export function hookMesh() {
  const g = new T.Group(), pt = (...a) => a.map(([x, y]) => new T.Vector2(x, y));
  const wood = new T.Mesh(new T.LatheGeometry(pt([0, .62], [.032, .63], [.045, .75], [.05, 1.1], [.042, 1.5], [0, 1.55]), 16), new T.MeshStandardMaterial({ color: '#8a4a22', roughness: .45 }));
  const steel = new T.MeshStandardMaterial({ color: '#d9dee0', roughness: .25, metalness: .55 });
  const shaft = new T.Mesh(new T.CylinderGeometry(.026, .019, .58, 14), steel); shaft.position.y = .36;
  const tip = new T.Mesh(new T.TorusGeometry(.03, .016, 10, 16, 4.2), steel); tip.position.set(.02, .05, 0); tip.rotation.z = 2.2;
  g.add(wood, shaft, tip);
  g.traverse(o => { o.castShadow = true; });
  return g;
}
