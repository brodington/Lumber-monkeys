// Tiny WebGL engine: vector math, low-poly meshes, flat cartoon shading.
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  len: a => Math.hypot(a[0], a[1], a[2]),
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
const Q = {
  axis: (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; },
  mul: (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  rot: (q, v) => { const t = V.mul(V.cross(q, v), 2); return V.add(V.add(v, V.mul(t, q[3])), V.cross(q, t)); },
};
const M = {
  trs(p, q = [0, 0, 0, 1], s = [1, 1, 1]) {
    const x = Q.rot(q, [s[0], 0, 0]), y = Q.rot(q, [0, s[1], 0]), z = Q.rot(q, [0, 0, s[2]]);
    return new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1]);
  },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2), n = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * n, -1, 0, 0, 2 * far * near * n, 0]);
  },
};

// Guess a surface from its colour: 1 leaves and grass, 2 bark and fur, 3 cut wood, 4 stone, 5 unlit, 0 cloth
function materialOf([r, g, b]) {
  if ((r === .55 && g === .82 && b === .98) || (r === 1 && g === .15) || g === 1.001) return 5; // unlit: mirror sky, glowing eyes and arrows
  if (g > r * 1.2 && g > b * 1.2) return 1;
  if (r > g && g > b && r < .75 && g < r * .75) return 2;
  if (r > .85 && g > .55 && g < .82 && b < .55) return 3;
  if (Math.max(r, g, b) - Math.min(r, g, b) < .14 && r < .75 && r > .25) return 4;
  return 0;
}
// Geometry: flat list of x,y,z, nx,ny,nz, r,g,b, material per vertex
class Geo {
  constructor() { this.v = []; }
  tri(a, b, c, col, p, q, normals) {
    const pts = [a, b, c].map(v => V.add(Q.rot(q, v), p));
    const flat = V.norm(V.cross(V.sub(pts[1], pts[0]), V.sub(pts[2], pts[0])));
    const mat = this.mat ?? materialOf(col);
    pts.forEach((v, i) => this.v.push(...v, ...(normals ? V.norm(Q.rot(q, normals[i])) : flat), ...col, mat));
  }
  // cylinder along +Y from y=0 to h; r1 = 0 makes a cone. Sides are shaded smoothly.
  cyl(col, p, r0, r1, h, n = 8, q = [0, 0, 0, 1]) {
    const slope = (r0 - r1) / (h || 1);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2;
      const at = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r];
      const na = [Math.cos(a), slope, Math.sin(a)], nb = [Math.cos(b), slope, Math.sin(b)];
      this.tri(at(a, r0, 0), at(b, r1, h), at(b, r0, 0), col, p, q, [na, nb, nb]);
      if (r1 > 0) {
        this.tri(at(a, r0, 0), at(a, r1, h), at(b, r1, h), col, p, q, [na, na, nb]);
        this.tri([0, h, 0], at(b, r1, h), at(a, r1, h), col, p, q);
      }
      this.tri([0, 0, 0], at(a, r0, 0), at(b, r0, 0), col, p, q);
    }
    return this;
  }
  ball(col, p, sx, sy = sx, sz = sx, n = 9, q = [0, 0, 0, 1]) {
    const m = 6, at = (i, j) => {
      const a = i / n * Math.PI * 2, b = j / m * Math.PI - Math.PI / 2;
      return [Math.cos(a) * Math.cos(b) * sx, Math.sin(b) * sy, Math.sin(a) * Math.cos(b) * sz];
    };
    const tri = (...v) => this.tri(...v, col, p, q, v.map(u => [u[0] / (sx * sx), u[1] / (sy * sy), u[2] / (sz * sz)]));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      if (j < m - 1) tri(at(i, j), at(i + 1, j + 1), at(i + 1, j));
      if (j > 0) tri(at(i, j), at(i, j + 1), at(i + 1, j + 1));
      if (j === 0) tri(at(i, 0), at(i, 1), at(i + 1, 1));
    }
    return this;
  }
  box(col, c, w, h, d, q = [0, 0, 0, 1]) {
    const x = w / 2, y = h / 2, z = d / 2;
    const P = [[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]];
    for (const [a, b, cc, dd] of [[4, 5, 6, 7], [1, 0, 3, 2], [0, 4, 7, 3], [5, 1, 2, 6], [7, 6, 2, 3], [0, 1, 5, 4]]) {
      this.tri(P[a], P[b], P[cc], col, c, q); this.tri(P[a], P[cc], P[dd], col, c, q);
    }
    return this;
  }
}

class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl', { antialias: true, stencil: true, xrCompatible: true });
    const prog = (vs, fs) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p); return p;
    };
    this.solid = prog(
      `attribute vec3 p,n,c; attribute float t; uniform mat4 vp,m; uniform float time; varying vec3 col,q,nrm,raw,wp; varying float mat;
       void main(){ vec4 w=m*vec4(p,1.); raw=n;
       if(t>.5&&t<1.5){ float a=clamp(p.y-.1,0.,5.)*.006; w.x+=sin(time*1.6+w.x*.7+w.z*.5+w.y)*a; w.z+=cos(time*1.3+w.z*.8)*a*.7; } // breeze
       nrm=mat3(m)*n; col=c; mat=t; wp=w.xyz;
       q=p*vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz)); gl_Position=vp*w; }`,
      `#ifdef GL_FRAGMENT_PRECISION_HIGH
       precision highp float;
       #else
       precision mediump float;
       #endif
       varying vec3 col,q,nrm,raw,wp; varying float mat;
       uniform float clipZ, time, stars, cloudiness; uniform vec2 fogRange; uniform vec3 eye, sky, zenith, sunDir, sunCol, ambUp, ambDown;
       uniform vec4 lamps[4]; uniform vec3 lampCols[4];
       float hash(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
       float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
         return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y), f.z); }
       void main(){ if(wp.z>clipZ) discard;
         if(mat>6.5&&mat<7.5){ // the sky
           vec3 d=normalize(raw); float up=max(d.y,0.);
           vec3 c=mix(sky,zenith,pow(up,.55));
           float s=max(dot(d,sunDir),0.); c+=sunCol*(smoothstep(.9990,.9994,s)*1.6+pow(s,12.)*.28);
           if(stars>0.) c+=vec3(stars)*step(.994,hash(floor(d*130.)))*smoothstep(.05,.3,d.y);
           if(d.y>0.){ vec3 u=vec3(d.xz/(d.y+.22)*1.7+time*.006, 0.);
             float n=noise(u)*.55+noise(u*2.3+4.)*.3+noise(u*5.1+9.)*.15;
             c=mix(c, mix(sky,vec3(1.),.75)*(.35+sunCol*1.3), smoothstep(.52,.78,n)*cloudiness*smoothstep(0.,.18,d.y)); }
           gl_FragColor=vec4(c,1.); return; }
         float dist=length(wp-eye), fog=clamp((dist-fogRange.x)/fogRange.y,0.,.92);
         if(mat>5.5&&mat<6.5){ // soft shadows and glows
           gl_FragColor=vec4(col, raw.y*(1.-smoothstep(0.,1.,length(raw.xz)))*(1.-fog)); return; }
         if(mat>4.5&&mat<5.5){ gl_FragColor=vec4(col,1.); return; }
         vec3 N=normalize(nrm), V=normalize(eye-wp);
         if(mat>7.5&&mat<8.5){ // water
           vec2 a=wp.xz*1.3+vec2(time*.35,time*.22), b=wp.xz*3.1-vec2(time*.3,-time*.4);
           float n=noise(vec3(a,0.))*.6+noise(vec3(b,1.))*.4;
           vec3 c=mix(col*.75, mix(sky,zenith,.5), .25+.5*(1.-abs(V.y)))+vec3(.5)*smoothstep(.68,.8,n);
           gl_FragColor=vec4(mix(c*(.45+.55*ambUp+.3*sunCol),sky,fog),.58+.25*(1.-abs(V.y))); return; }
         float d; vec3 tint=vec3(1.);
         // each octave is turned a different way, so the noise doesn't line up into squares
         mat3 turn=mat3(.00,.80,.60, -.80,.36,-.48, -.60,-.48,.64);
         vec3 r=turn*q, s=turn*r;
         if(mat<.5) d=(noise(r*38.)-.5)*.09;
         else if(mat<1.5){ d=(noise(r*11.)-.5)*.2+(noise(s*27.)-.5)*.16+(noise(r*2.3)-.5)*.18;
           tint=mix(vec3(.93,1.,.9),vec3(1.13,1.04,.82),smoothstep(.35,.7,noise(s*.45)));
           if(N.y>.9&&wp.y<.02) tint*=.82+.36*noise(vec3(wp.xz*.16,3.)); } // meadow patches
         else if(mat<2.5) d=(noise(q*vec3(19.,3.,19.))-.5)*.34+(noise(r*31.)-.5)*.14+(noise(s*5.)-.5)*.14;
         else if(mat<3.5) d=sin(length(q.xz)*90.+noise(r*6.)*5.)*.05+(noise(s*22.)-.5)*.1;
         else d=(noise(r*5.)-.5)*.2+(noise(s*19.)-.5)*.14;
         d*=1.-clamp((dist-8.)/22.,0.,.75); // calmer far away, so it doesn't shimmer
         vec3 light=mix(ambDown,ambUp,N.y*.5+.5)+sunCol*max(dot(N,sunDir),0.);
         for(int i=0;i<4;i++){ vec3 L=lamps[i].xyz-wp; float l=length(L), k=max(1.-l/max(lamps[i].w,.001),0.);
           light+=lampCols[i]*k*k*(.45+.55*max(dot(N,L/max(l,.001)),0.)); }
         vec3 shade=col*tint*light*(1.+d);
         float rim=1.-max(dot(N,V),0.); shade+=sky*rim*rim*rim*.16*step(wp.y,9.)*(1.-step(.95,abs(N.y)));
         float dark=smoothstep(92.,106.,-wp.z)*step(abs(wp.x),70.); // the Dark Forest
         shade*=mix(vec3(1.),vec3(.45,.42,.64),dark);
         shade=mix(vec3(dot(shade,vec3(.3,.6,.1))),shade,1.12); // richer colour
         if(mat>8.5) fog*=.5; // mountains stay solid far away
         gl_FragColor=vec4(mix(shade,sky,fog),1.); }`);
    this.text = prog(
      `attribute vec2 p; uniform mat4 vp,m; varying vec2 uv;
       void main(){ uv=vec2(p.x+.5,.5-p.y); gl_Position=vp*m*vec4(p,0.,1.); }`,
      `precision mediump float; uniform sampler2D t; varying vec2 uv; void main(){ gl_FragColor=texture2D(t,uv); }`);
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    this.sky = [.55, .82, .98];
    this.eye = [0, 1.3, 0];
    this.env = { zenith: [.24, .5, .92], sun: [.55, .47, .32], dir: V.norm([.45, .75, .35]), up: [.66, .72, .84], down: [.5, .45, .4],
      fog: [28, 75], stars: 0, clouds: 1, lamps: [] };
  }
  mesh(geo) {
    const gl = this.gl, buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.v), gl.STATIC_DRAW);
    return { buf, count: geo.v.length / 10 };
  }
  // a soft see-through mesh: shadows and glows
  soft(geo) { const m = this.mesh(geo); m.blend = true; return m; }
  label(w, h, ch = 256) {
    const gl = this.gl, c = document.createElement('canvas'); c.width = 512; c.height = ch;
    const tex = gl.createTexture();
    let last = null;
    const upload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    };
    return {
      tex, w, h,
      paint(key, fn) { // custom drawing, redone only when key changes
        if (key === last) return; last = key;
        c.width = 1024; c.height = Math.round(1024 * h / w);
        fn(c.getContext('2d'), c.width, c.height);
        upload();
      },
      set: lines => {
        if (lines.join('|') === last) return; last = lines.join('|');
        const g = c.getContext('2d');
        g.fillStyle = '#5b3a1e'; g.fillRect(0, 0, 512, ch); g.fillStyle = '#f3d9a4'; g.fillRect(12, 12, 488, ch - 24);
        g.fillStyle = '#3b2412'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const gap = Math.min(54, (ch - 40) / lines.length);
        lines.forEach((s, i) => { g.font = `bold ${i ? 38 : 54}px sans-serif`; g.fillText(s, 256, ch / 2 + (i - (lines.length - 1) / 2) * gap, 470); });
        upload();
      },
    };
  }
  draw(vp, items, labels, mirror) {
    const gl = this.gl;
    const attr = (p, name, size, stride, off) => {
      const a = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, size, gl.FLOAT, false, stride, off); return a;
    };
    let p = this.solid; gl.useProgram(p);
    gl.uniformMatrix4fv(gl.getUniformLocation(p, 'vp'), false, vp);
    const um = gl.getUniformLocation(p, 'm'), used = [];
    const uc = gl.getUniformLocation(p, 'clipZ'), uvp = gl.getUniformLocation(p, 'vp');
    const paint = list => {
      for (const [mesh, m] of list) {
        if (mesh.blend) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
        used[0] = attr(p, 'p', 3, 40, 0); used[1] = attr(p, 'n', 3, 40, 12); used[2] = attr(p, 'c', 3, 40, 24); used[3] = attr(p, 't', 1, 40, 36);
        gl.uniformMatrix4fv(um, false, m); gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      }
    };
    const E = this.env, loc = n => gl.getUniformLocation(p, n);
    for (const [n, v] of [['sky', this.sky], ['eye', this.eye], ['zenith', E.zenith], ['sunDir', E.dir], ['sunCol', E.sun], ['ambUp', E.up], ['ambDown', E.down]])
      gl.uniform3fv(loc(n), v);
    gl.uniform2fv(loc('fogRange'), E.fog); gl.uniform1f(loc('stars'), E.stars); gl.uniform1f(loc('cloudiness'), E.clouds);
    gl.uniform1f(loc('time'), performance.now() / 1000 % 3600);
    const lamps = new Float32Array(16), cols = new Float32Array(12);
    E.lamps.slice(0, 4).forEach((l, i) => { lamps.set([...l.p, l.r], i * 4); cols.set(l.c, i * 3); });
    gl.uniform4fv(loc('lamps[0]'), lamps); gl.uniform3fv(loc('lampCols[0]'), cols);
    gl.uniform1f(uc, 1e6); paint(items);
    if (mirror) {
      const pane = [[mirror.pane, M.trs([0, 0, 0])]];
      // 1. mark the visible mirror pixels
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
      gl.colorMask(false, false, false, false); gl.depthMask(false); paint(pane);
      // 2. fill them with sky and reset their depth
      gl.colorMask(true, true, true, true); gl.depthMask(true); gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      gl.depthFunc(gl.ALWAYS); gl.depthRange(1, 1); paint(pane); gl.depthRange(0, 1); gl.depthFunc(gl.LESS);
      // 3. draw the flipped world inside the mirror
      const flip = M.trs([0, 0, 2 * mirror.z], undefined, [1, 1, -1]);
      gl.uniformMatrix4fv(uvp, false, M.mul(vp, flip)); gl.uniform1f(uc, mirror.z); paint(mirror.items);
      gl.disable(gl.STENCIL_TEST); gl.uniformMatrix4fv(uvp, false, vp);
    }
    // see-through things go last
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (const [mesh, m] of items) if (mesh.blend) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
      used[0] = attr(p, 'p', 3, 40, 0); used[1] = attr(p, 'n', 3, 40, 12); used[2] = attr(p, 'c', 3, 40, 24); used[3] = attr(p, 't', 1, 40, 36);
      gl.uniformMatrix4fv(um, false, m); gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }
    gl.disable(gl.BLEND); gl.depthMask(true);
    used.forEach(a => gl.disableVertexAttribArray(a));
    p = this.text; gl.useProgram(p);
    gl.uniformMatrix4fv(gl.getUniformLocation(p, 'vp'), false, vp);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    const a = attr(p, 'p', 2, 8, 0);
    for (const [label, m] of labels) {
      gl.bindTexture(gl.TEXTURE_2D, label.tex);
      gl.uniformMatrix4fv(gl.getUniformLocation(p, 'm'), false, M.mul(m, M.trs([0, 0, 0], undefined, [label.w, label.h, 1])));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disableVertexAttribArray(a);
  }
}
