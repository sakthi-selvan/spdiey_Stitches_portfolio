// Every product is a list of crochet stitches: position, facing, size and a colour role.
// Roles 0 main, 1 flower, 2 centre can be recoloured by the visitor; higher roles are fixed.
import { Matrix4, Quaternion, Vector3, CatmullRomCurve3, Euler } from 'three';

export const FIXED = {
  3: '#3f8f45', 4: '#c9966b', 5: '#a9b89a', 6: '#b9a2d8', 7: '#f7a9bd', 8: '#fff3d6', 9: '#f5b21a', 10: '#1b1114', 11: '#e8768f', 12: '#ffffff'
};
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const { PI, sin, cos, max, min, round, abs, sqrt } = Math;

class Work {
  constructor() { this.p = []; this.q = []; this.s = []; this.r = []; this.m = new Matrix4(); }
  within(pos, rot, scale, fn) {
    const keep = this.m.clone();
    this.m.multiply(new Matrix4().compose(pos, new Quaternion().setFromEuler(new Euler(...rot)), V(scale, scale, scale)));
    fn(); this.m = keep;
  }
  // one stitch, facing n, growing toward up
  add(pos, n, up, size, role) {
    const z = n.clone().normalize();
    const y = up.clone().addScaledVector(z, -up.dot(z));
    if (y.lengthSq() < 1e-6) y.set(z.y, z.z, z.x).addScaledVector(z, -(z.y * z.x + z.z * z.y + z.x * z.z));
    y.normalize();
    const m = new Matrix4().makeBasis(V().crossVectors(y, z), y, z).setPosition(pos).premultiply(this.m);
    const P = V(), Q = new Quaternion(), S = V();
    m.decompose(P, Q, S);
    this.p.push(P); this.q.push(Q); this.s.push(size * S.x); this.r.push(role);
  }
  disc(R, dome, step, role, back = false, scallop = 0) {
    const rings = round(R / step), f = back ? -1 : 1;
    for (let j = 0; j <= rings; j++) {
      const r = j * step, n = j ? max(6, round(2 * PI * r / step)) : 1;
      for (let i = 0; i < n; i++) {
        const a = (i + (j % 2) * .5) / n * 2 * PI;
        const rr = j >= rings - 1 && scallop ? r + (j === rings ? .035 : .015) * abs(sin(a * scallop / 2)) : r;
        const d = V(cos(a), sin(a), 0);
        this.add(V(d.x * rr, d.y * rr, f * dome * (1 - (r / R) ** 2)), V(d.x * r * dome * 2 / (R * R), d.y * r * dome * 2 / (R * R), f), d, step * 1.42, role);
      }
    }
  }
  blob(rx, ry, rz, step, role) {
    const R = (rx + ry + rz) / 3, rows = max(3, round(PI * R / step));
    for (let j = 0; j <= rows; j++) {
      const t = j / rows * PI, n = max(1, round(2 * PI * R * sin(t) / step));
      for (let i = 0; i < n; i++) {
        const a = (i + (j % 2) * .5) / n * 2 * PI, u = V(sin(t) * cos(a), sin(t) * sin(a), cos(t));
        const role_ = typeof role === 'function' ? role(u) : role;
        this.add(V(u.x * rx, u.y * ry, u.z * rz), V(u.x / rx, u.y / ry, u.z / rz), V(cos(t) * cos(a), cos(t) * sin(a), -sin(t)), step * 1.2, role_);
      }
    }
  }
  // grows along +y from the origin and curls toward +z
  petal(L, W, step, role, lift = .1, cup = .08) {
    const rows = max(2, round(L / step));
    for (let j = 0; j <= rows; j++) {
      const u = j / rows, w = W * sqrt(1 - ((u - .58) / .63) ** 2), n = max(2, round(2 * w / step) + 1);
      for (let i = 0; i < n; i++) {
        const v = n > 1 ? i / (n - 1) * 2 - 1 : 0;
        this.add(V(v * w * .9, u * L, lift * sin(u * PI * .75) + cup * v * v), V(-v * cup * 5, -lift * cos(u * PI * .75) * 2, 1), V(v * (.15 + u * .5), 1, lift), step * 1.42, role);
      }
    }
  }
  flower({ n, r0, L, W, step, petal, core, coreR, dome = .12, lift = .1, cup = .08, layers = 1 }) {
    this.disc(coreR, dome, step * .92, core);
    for (let l = 0; l < layers; l++) for (let i = 0; i < n; i++) {
      const a = (i + l * .5) / n * 2 * PI;
      this.within(V(-sin(a) * r0, cos(a) * r0, -.03 - l * .05), [0, 0, a], 1, () => this.petal(L * (1 + l * .1), W, step, petal, lift, cup));
    }
  }
  chain(pts, size, role, wide = 1, n = V(0, 0, 1)) {
    const c = new CatmullRomCurve3(pts.map(p => V(...p))), count = round(c.getLength() / (size * .78));
    for (let i = 0; i <= count; i++) {
      const p = c.getPointAt(i / count), t = c.getTangentAt(i / count), side = V().crossVectors(t, n).normalize();
      for (let k = 0; k < wide; k++) this.add(p.clone().addScaledVector(side, (k - (wide - 1) / 2) * size * .85), n, t, size, role);
    }
  }
  stem(pts, rad, step, role) {
    const c = new CatmullRomCurve3(pts.map(p => V(...p))), count = round(c.getLength() / step);
    for (let i = 0; i <= count; i++) {
      const p = c.getPointAt(i / count), t = c.getTangentAt(i / count);
      const a = V().crossVectors(t, abs(t.z) > .9 ? V(0, 1, 0) : V(0, 0, 1)).normalize(), b = V().crossVectors(t, a);
      for (let k = 0; k < 5; k++) {
        const g = (k + (i % 2) * .5) / 5 * 2 * PI, d = a.clone().multiplyScalar(cos(g)).addScaledVector(b, sin(g));
        this.add(p.clone().addScaledVector(d, rad), d, t, step * 1.25, role);
      }
    }
  }
}

const cache = {};
// The customer's picture, one stitch per colour sample, worked in rows like real crochet.
let picture = null;
export function setPicture(p) { picture = p; delete cache.photo; }
export const pictureColour = i => picture.rgb[i];

const make = {
  photo(w) {
    const { cols, rows } = picture || { cols: 53, rows: 54 }, st = 1.9 / Math.max(cols, rows);
    w.rgb = [];
    for (let j = 0; j < rows; j++) for (let k = 0; k < cols; k++) {
      const i = j % 2 ? cols - 1 - k : k, x = (i - (cols - 1) / 2) * st, y = (j - (rows - 1) / 2) * st;
      w.add(V(x, y, .035 * sin(x * 3.1 + y * 1.3)), V(-.11 * cos(x * 3.1 + y * 1.3), 0, 1), V(0, 1, 0), st * 1.3, 0);
      w.rgb.push(j * cols + i);
    }
  },
  bag(w) {
    w.within(V(0, -.33, 0), [0, 0, 0], 1, () => {
      w.within(V(0, 0, .1), [0, 0, 0], .82, () => w.flower({ n: 12, r0: .3, L: .38, W: .088, step: .058, petal: 1, core: 2, coreR: .36, dome: .17, lift: .17, cup: .06, layers: 2 }));
      w.disc(.65, .05, .06, 0, false, 18);
      w.disc(.65, .09, .06, 0, true, 18);
    });
    w.chain([[-.58, -.13, 0], [-.68, .2, .02], [-.42, .62, .05], [.08, .93, 0], [.42, .82, -.05], [.36, .58, -.02], [.1, .62, .06], [.2, .86, .1], [.55, .7, .06], [.68, .25, .02], [.58, -.13, 0]], .085, 0, 2);
  },
  tote(w) {
    const st = .064, cols = 21, rows = 19;
    w.within(V(0, -.42, .13), [-.06, 0, .05], .8, () => w.flower({ n: 13, r0: .24, L: .28, W: .085, step: .054, petal: 1, core: 2, coreR: .28, dome: .1, lift: .13, layers: 2 }));
    for (const f of [1, -1]) for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const u = i / (cols - 1) * 2 - 1, v = j / (rows - 1), x = u * (.6 + .1 * v), y = -1 + v * 1.17;
      const z = f * .1 * sqrt(max(0, 1 - u ** 4)) * (1 - v * .55);
      // printed leaf sprigs in the corners of the canvas
      const leaf = [[-.44, -.02, .5], [.42, -.05, -.5], [-.42, -.78, -.6], [.44, -.8, .6], [0, .06, .2]].some(([a, b, t]) => {
        const dx = x - a, dy = y - b, X = dx * cos(t) + dy * sin(t), Y = -dx * sin(t) + dy * cos(t);
        return Y > -.14 && Y < .16 && abs(abs(X) - (.05 - abs(Y) * .1)) < .034;
      });
      w.add(V(x, y, z), V(u ** 3 * .8, 0, f), V(0, 1, 0), st * 1.22, leaf ? 5 : 0);
    }
    for (const z of [.09, -.09]) w.chain([[-.36, .02, z], [-.35, .5, z * .8], [-.2, .88, z * .5], [.05, .97, z * .3], [.27, .8, z * .5], [.36, .45, z * .8], [.36, .02, z]], .066, 4, 3);
  },
  clip(w) {
    w.within(V(0, .08, .05), [0, 0, .12], 1, () => w.flower({ n: 8, r0: .26, L: .52, W: .205, step: .064, petal: 1, core: 2, coreR: .3, dome: .17, lift: .2, cup: .12 }));
    for (const [a, x] of [[2.15, -.2], [-2.2, .2]]) w.within(V(x, -.12, -.12), [0, 0, a], 1, () => w.petal(.86, .15, .062, 0, -.08, .05));
    w.within(V(0, .02, -.24), [0, 0, .5], 1, () => w.chain([[-1, 0, 0], [0, 0, -.03], [1, 0, 0]], .075, 4, 3));
  },
  band(w) {
    const R = .92, rows = [[0, .068], [2, .072], [1, .098], [0, .068]], g0 = 1.32, g1 = g0 + 2 * PI - .5, n = 84;
    let y = -.15;
    w.within(V(0, .42, 0), [.38, 0, -.1], 1, () => {
      for (const [role, s] of rows) {
        const m = role === 1 ? round(n * .62) : n;
        for (let i = 0; i < m; i++) {
          const a = g0 + .25 + (g1 - g0) * (i + .5) / m, d = V(cos(a), 0, sin(a));
          const wave = role === 2 ? .018 * sin(i * PI) + (i % 2) * .028 : 0;
          for (const f of role === 1 ? [1] : [1, -1]) w.add(V(d.x * R, y + wave, d.z * R).addScaledVector(d, f * .014), d.clone().multiplyScalar(f), V(role ? 0 : -d.z, role ? 1 : 0, role ? 0 : d.x), s * 1.2, role);
        }
        y += s * 1.04;
      }
      const end = a => [cos(a) * R, -.02, sin(a) * R];
      const A = end(g0 + .2), B = end(g1 + .28);
      w.chain([A, [A[0] - .02, -.35, A[2] + .12], [A[0] - .16, -.55, A[2] + .08], [A[0] - .1, -.8, A[2]]], .06, 0);
      w.chain([B, [B[0] + .04, -.3, B[2] + .12], [B[0] + .1, -.5, B[2] + .1], [B[0] + .04, -.72, B[2] + .06]], .06, 0);
      for (const [x, yy, z] of [[A[0] - .1, -.88, A[2] + .03], [B[0] + .04, -.78, B[2] + .09]])
        w.within(V(x, yy, z), [-.3, 0, 0], .5, () => w.flower({ n: 6, r0: .1, L: .28, W: .13, step: .075, petal: 0, core: 1, coreR: .13, dome: .08, lift: .1 }));
    });
  },
  bouquet(w) {
    const heads = [
      [-.12, .52, .2, .72, { n: 11, r0: .2, L: .34, W: .11, step: .062, petal: 1, core: 2, coreR: .24, layers: 1, dome: .1 }],
      [.42, .3, .2, .5, { n: 6, r0: .16, L: .36, W: .17, step: .08, petal: 6, core: 8, coreR: .18 }],
      [-.55, .2, .15, .48, { n: 6, r0: .16, L: .36, W: .17, step: .08, petal: 6, core: 8, coreR: .18 }],
      [.26, .74, -.02, .5, { n: 6, r0: .16, L: .36, W: .17, step: .08, petal: 12, core: 2, coreR: .18 }],
      [-.46, .72, -.08, .44, { n: 6, r0: .16, L: .36, W: .17, step: .08, petal: 7, core: 8, coreR: .18 }]
    ];
    for (const [x, y, z, s, f] of heads) {
      w.within(V(x, y, z), [-.25 + y * .1, x * .7, x], s, () => w.flower({ lift: .14, cup: .08, ...f }));
      w.stem([[x * .9, y - .05, z - .1], [x * .5, -.1, z * .3 - .05], [0, -.7, 0]], .022, .05, 3);
    }
    // a pink rose
    w.within(V(.08, .2, .34), [-.3, .1, -.1], 1, () => {
      w.blob(.12, .14, .12, .055, 7);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; w.within(V(sin(a) * .1, -.12, cos(a) * .1), [.18, a, 0], 1, () => w.petal(.28, .12, .055, 7, .05, -.05)); }
    });
    for (const [x, y, a] of [[-.36, .3, .7], [.3, .42, -.55], [.02, .72, .1], [.62, .42, -.9]]) w.within(V(x * .7, y - .3, .02), [0, 0, a], 1, () => w.petal(.5, .09, .055, 3, .08, .05));
    // wrap, lower at the front
    for (let j = 0; j < 20; j++) {
      const v = j / 19, r = .09 + .5 * v ** 1.15, n = max(8, round(2 * PI * r / .066));
      for (let i = 0; i < n; i++) {
        const a = (i + (j % 2) * .5) / n * 2 * PI, front = max(0, sin(a));
        if (v > 1 - front * .3) continue;
        const d = V(cos(a), 0, sin(a) * .75), role = v > .93 - front * .3 ? 7 : 0;
        w.add(V(d.x * r, -.78 + v * 1.0, d.z * r), V(d.x, -.45, d.z), V(d.x * .5, 1, d.z * .5), .08, role);
      }
    }
    w.within(V(.03, -.66, .16), [-.05, 0, .2], .42, () => w.flower({ n: 5, r0: .16, L: .4, W: .2, step: .085, petal: 8, core: 9, coreR: .2, dome: .12 }));
    w.chain([[.02, -.68, .1], [-.16, -.78, .16], [-.22, -.99, .12]], .064, 11, 2);
    w.chain([[.04, -.68, .1], [.2, -.76, .16], [.3, -.96, .14]], .064, 11, 2);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI; w.stem([[cos(a) * .04, -.76, sin(a) * .04], [cos(a) * .09, -1, sin(a) * .09]], .015, .06, 3); }
  },
  ball(w) {
    // wound yarn: great-circle wraps in several directions
    const dirs = [[0, 0, 0], [1.1, .3, 0], [-.9, .5, .4], [.4, 1.2, 0], [1.6, -.6, .3], [.2, -.9, 1]];
    dirs.forEach((rot, k) => w.within(V(0, .05, 0), rot, 1, () => {
      for (let b = -4; b <= 4; b++) {
        const h = b * .075, r = sqrt(.74 ** 2 - h * h) + k * .006, n = round(2 * PI * r / .085);
        for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, d = V(cos(a), 0, sin(a)); w.add(V(d.x * r, h, d.z * r), V(d.x * r, h, d.z * r), V(-d.z, 0, d.x), .1, k === 3 ? 1 : 0); }
      }
    }));
    w.chain([[.4, -.55, .4], [.7, -.72, .45], [.9, -.62, .3], [1.02, -.76, .2], [.8, -.9, .3], [.45, -.86, .5]], .075, 0);
  },
  spider(w) {
    w.within(V(0, -.12, 0), [.15, 0, 0], 1, () => w.blob(.36, .42, .34, .062, u => abs(sin(u.y * 6 + u.x * 1.6 + .9)) < .3 ? 1 : 0));
    w.within(V(0, -.56, .12), [0, 0, 0], 1, () => w.blob(.24, .21, .22, .055, 0));
    for (const x of [-1, 1]) {
      w.within(V(x * .1, -.54, .33), [0, x * .3, 0], 1, () => w.blob(.062, .072, .03, .034, 12));
      w.within(V(x * .092, -.55, .365), [0, x * .3, 0], 1, () => w.blob(.032, .038, .02, .026, 10));
      [[.75, .5, .95, -.02], [.92, .22, 1.02, -.45], [.86, -.1, .92, -.76], [.6, -.36, .62, -.99]].forEach(([kx, ky, fx, fy], i) =>
        w.stem([[x * .24, -.3 - i * .06, .06], [x * kx * .7, ky * .9, .16], [x * kx, ky - .12, .14], [x * fx, fy, .1]], .026, .052, 0));
    }
    w.chain([[0, .28, 0], [0, .6, 0], [0, 1.02, 0]], .05, 2);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; w.add(V(cos(a) * .07 + .06, .55 + sin(a) * .07, .02), V(0, 0, 1), V(-sin(a), cos(a), 0), .05, 2); }
  }
};

export const DEFAULT = {
  bag: ['#8d1029', '#ffb007', '#fff0cc'], tote: ['#fbf4e4', '#ffae0a', '#5c3520'], clip: ['#2f8a48', '#ffffff', '#ffbf1f'],
  band: ['#fff8ea', '#f2749b', '#0f7d47'], bouquet: ['#f3b61f', '#ffe98a', '#f59f0a'], ball: ['#8d1029', '#b01c3a', '#fff0cc'], spider: ['#1f7a80', '#8fd0cb', '#fff3d6'], photo: ['#f8b9c7', '#ffb007', '#5c3520']
};

export function shape(name) {
  if (!cache[name]) { const w = new Work(); make[name](w); cache[name] = w; }
  return cache[name];
}
export const NAMES = Object.keys(make);
