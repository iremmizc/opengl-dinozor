/*
 * gl1.js - Tarayicida eski OpenGL 1.x / GLU / GLUT komutlari
 *
 * dinozor.c icinde kullanilan glBegin/glEnd, matris yigini, isiklar, sis,
 * goruntu listeleri ve hazir GLUT nesneleri WebGL uzerinde taklit edilir.
 * Boylece sahne kodu C surumuyle neredeyse ayni kalir.
 */
"use strict";

/* ------------------------------- Sabitler -------------------------------- */
const GL_POINTS = 0, GL_LINES = 1, GL_LINE_LOOP = 2, GL_LINE_STRIP = 3,
    GL_TRIANGLES = 4, GL_TRIANGLE_STRIP = 5, GL_TRIANGLE_FAN = 6,
    GL_QUADS = 7, GL_QUAD_STRIP = 8, GL_POLYGON = 9;
const GL_COLOR_BUFFER_BIT = 0x4000, GL_DEPTH_BUFFER_BIT = 0x0100, GL_STENCIL_BUFFER_BIT = 0x0400;
const GL_DEPTH_TEST = 0x0B71, GL_BLEND = 0x0BE2, GL_STENCIL_TEST = 0x0B90,
    GL_LIGHTING = 0x0B50, GL_FOG = 0x0B60, GL_NORMALIZE = 0x0BA1, GL_COLOR_MATERIAL = 0x0B57,
    GL_LIGHT0 = 0x4000, GL_LIGHT1 = 0x4001, GL_LIGHT2 = 0x4002, GL_LIGHT3 = 0x4003;
const GL_SRC_ALPHA = 0x0302, GL_ONE_MINUS_SRC_ALPHA = 0x0303, GL_ONE = 1;
const GL_EQUAL = 0x0202, GL_KEEP = 0x1E00, GL_INCR = 0x1E02;
const GL_CW = 0x0900, GL_CCW = 0x0901, GL_TRUE = true, GL_FALSE = false;
const GL_AMBIENT = 0x1200, GL_DIFFUSE = 0x1201, GL_SPECULAR = 0x1202, GL_POSITION = 0x1203,
    GL_LINEAR_ATTENUATION = 0x1208, GL_QUADRATIC_ATTENUATION = 0x1209,
    GL_EMISSION = 0x1600, GL_SHININESS = 0x1601, GL_AMBIENT_AND_DIFFUSE = 0x1602;
const GL_FRONT_AND_BACK = 0x0408, GL_LIGHT_MODEL_AMBIENT = 0x0B53, GL_LIGHT_MODEL_TWO_SIDE = 0x0B52;
const GL_FOG_MODE = 0x0B65, GL_FOG_COLOR = 0x0B66, GL_FOG_START = 0x0B63, GL_FOG_END = 0x0B64,
    GL_LINEAR = 0x2601, GL_SMOOTH = 0x1D01, GL_COMPILE = 0x1300;
const GLU_SMOOTH = 100000;

/* ------------------------------ Matrisler -------------------------------- */
function m4() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; }

function m4Carp(a, b) {               /* a * b, sutun oncelikli */
    const r = new Float32Array(16);
    for (let c = 0; c < 4; c++)
        for (let s = 0; s < 4; s++)
            r[c * 4 + s] = a[s] * b[c * 4] + a[4 + s] * b[c * 4 + 1] +
                           a[8 + s] * b[c * 4 + 2] + a[12 + s] * b[c * 4 + 3];
    return r;
}

/* Normal matrisi: model-gorus matrisinin 3x3 kisminin ters-devrigi */
function normalMatrisi(m) {
    const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
    const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
    let det = a * A + b * B + c * C;
    det = Math.abs(det) < 1e-12 ? 0 : 1 / det;
    return new Float32Array([
        A * det, B * det, C * det,
        -(b * i - c * h) * det, (a * i - c * g) * det, -(a * h - b * g) * det,
        (b * f - c * e) * det, -(a * f - c * d) * det, (a * e - b * d) * det]);
}

function noktaDonustur(m, x, y, z) {
    return [m[0] * x + m[4] * y + m[8] * z + m[12],
            m[1] * x + m[5] * y + m[9] * z + m[13],
            m[2] * x + m[6] * y + m[10] * z + m[14]];
}

function vektorDonustur(n, x, y, z) {
    return [n[0] * x + n[3] * y + n[6] * z,
            n[1] * x + n[4] * y + n[7] * z,
            n[2] * x + n[5] * y + n[8] * z];
}

/* ------------------------------- Durum ----------------------------------- */
let gl = null, program = null;
const U = {};
const st = {
    mv: m4(), p: m4(), yigin: { mv: [], p: [] }, matrisModu: 'mv',
    renk: [1, 1, 1, 1], normal: [0, 0, 1],
    isiklandirma: false, sis: false, ikiYuz: false, onYuz: GL_CCW,
    isiklar: [0, 1, 2, 3].map(() => ({
        acik: false, ortam: [0, 0, 0], yayinik: [0, 0, 0], yansima: [0, 0, 0],
        konum: [0, 0, 1, 0], zayiflama: [1, 0, 0]
    })),
    genelOrtam: [0.2, 0.2, 0.2], malzemeYansima: [0, 0, 0], keskinlik: 0, isima: [0, 0, 0],
    sisRenk: [0, 0, 0], sisBas: 0, sisSon: 1, noktaBoyu: 1, degisti: true
};
let akisTampon = null, kayit = null, listeler = [];
const GL_MODELVIEW = 'mv', GL_PROJECTION = 'p';

const kose = `
attribute vec3 aPos; attribute vec3 aNrm; attribute vec4 aCol;
uniform mat4 uMV, uP; uniform mat3 uNM; uniform float uNokta;
varying vec3 vGoz; varying vec3 vN; varying vec4 vRenk;
void main() {
    vec4 g = uMV * vec4(aPos, 1.0);
    vGoz = g.xyz; vN = uNM * aNrm; vRenk = aCol;
    gl_Position = uP * g; gl_PointSize = uNokta;
}`;

/* Isik hesabi OpenGL 1.x formuluyle, piksel basina yapilir */
const parca = `
precision highp float;
varying vec3 vGoz; varying vec3 vN; varying vec4 vRenk;
uniform bool uIsik, uSis, uIkiYuz;
uniform vec4 uLKonum[4]; uniform vec3 uLYayinik[4], uLYansima[4], uLOrtam[4], uLZayif[4];
uniform float uLAcik[4];
uniform vec3 uGenelOrtam, uMYansima, uIsima; uniform float uKeskin;
uniform vec3 uSisRenk; uniform vec2 uSisAralik;
void main() {
    vec4 c = vRenk;
    if (uIsik) {
        vec3 N = normalize(vN);
        if (uIkiYuz && !gl_FrontFacing) N = -N;
        vec3 r = uIsima + uGenelOrtam * c.rgb;
        for (int i = 0; i < 4; i++) {
            if (uLAcik[i] < 0.5) continue;
            vec3 L; float zayif = 1.0;
            if (uLKonum[i].w == 0.0) L = normalize(uLKonum[i].xyz);
            else {
                vec3 d = uLKonum[i].xyz - vGoz; float u = length(d); L = d / u;
                zayif = 1.0 / (uLZayif[i].x + uLZayif[i].y * u + uLZayif[i].z * u * u);
            }
            float nl = max(dot(N, L), 0.0);
            vec3 t = uLOrtam[i] * c.rgb + nl * uLYayinik[i] * c.rgb;
            if (nl > 0.0) {
                float s = pow(max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 1e-4), max(uKeskin, 1.0));
                t += s * uLYansima[i] * uMYansima;
            }
            r += zayif * t;
        }
        c.rgb = clamp(r, 0.0, 1.0);
    }
    if (uSis) {
        float f = clamp((uSisAralik.y + vGoz.z) / (uSisAralik.y - uSisAralik.x), 0.0, 1.0);
        c.rgb = mix(uSisRenk, c.rgb, f);
    }
    gl_FragColor = c;
}`;

function golgelendiriciDerle(tur, kaynak) {
    const s = gl.createShader(tur);
    gl.shaderSource(s, kaynak);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(s));
    return s;
}

function glBaslat(tuval) {
    gl = tuval.getContext('webgl', { stencil: true, antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL desteklenmiyor');
    program = gl.createProgram();
    gl.attachShader(program, golgelendiriciDerle(gl.VERTEX_SHADER, kose));
    gl.attachShader(program, golgelendiriciDerle(gl.FRAGMENT_SHADER, parca));
    gl.bindAttribLocation(program, 0, 'aPos');
    gl.bindAttribLocation(program, 1, 'aNrm');
    gl.bindAttribLocation(program, 2, 'aCol');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    ['uMV', 'uP', 'uNM', 'uNokta', 'uIsik', 'uSis', 'uIkiYuz', 'uLKonum', 'uLYayinik', 'uLYansima',
     'uLOrtam', 'uLZayif', 'uLAcik', 'uGenelOrtam', 'uMYansima', 'uIsima', 'uKeskin',
     'uSisRenk', 'uSisAralik'].forEach(a => { U[a] = gl.getUniformLocation(program, a); });
    akisTampon = gl.createBuffer();
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
}

/* Isik, malzeme ve sis ayarlari degistiyse golgelendiriciye gonderilir */
function durumGonder() {
    gl.uniformMatrix4fv(U.uMV, false, st.mv);
    gl.uniformMatrix4fv(U.uP, false, st.p);
    gl.uniformMatrix3fv(U.uNM, false, normalMatrisi(st.mv));
    if (!st.degisti) return;
    st.degisti = false;
    const L = st.isiklar;
    gl.uniform1i(U.uIsik, st.isiklandirma);
    gl.uniform1i(U.uSis, st.sis);
    gl.uniform1i(U.uIkiYuz, st.ikiYuz);
    gl.uniform4fv(U.uLKonum, L.flatMap(l => l.konum));
    gl.uniform3fv(U.uLYayinik, L.flatMap(l => l.yayinik));
    gl.uniform3fv(U.uLYansima, L.flatMap(l => l.yansima));
    gl.uniform3fv(U.uLOrtam, L.flatMap(l => l.ortam));
    gl.uniform3fv(U.uLZayif, L.flatMap(l => l.zayiflama));
    gl.uniform1fv(U.uLAcik, L.map(l => l.acik ? 1 : 0));
    gl.uniform3fv(U.uGenelOrtam, st.genelOrtam);
    gl.uniform3fv(U.uMYansima, st.malzemeYansima);
    gl.uniform3fv(U.uIsima, st.isima);
    gl.uniform1f(U.uKeskin, st.keskinlik);
    gl.uniform3fv(U.uSisRenk, st.sisRenk);
    gl.uniform2f(U.uSisAralik, st.sisBas, st.sisSon);
    gl.uniform1f(U.uNokta, st.noktaBoyu);
}

function primitifGL(t) { return t === 'n' ? gl.POINTS : t === 'c' ? gl.LINES : gl.TRIANGLES; }

/* veri: konum(3) + normal(3) + renk(4) seklinde 10'arli float dizisi */
function tamponCiz(tampon, sayi, tur, veriYukle) {
    durumGonder();
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
    if (veriYukle) gl.bufferData(gl.ARRAY_BUFFER, veriYukle, gl.STREAM_DRAW);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24);
    gl.drawArrays(primitifGL(tur), 0, sayi);
}

/* Liste kaydi sirasinda koseler liste koordinatina cevrilip saklanir */
function kayitParcasi(tur) {
    const son = kayit.parcalar[kayit.parcalar.length - 1];
    if (son && son.tur === tur && son.isik === st.isiklandirma && son.sis === st.sis &&
        son.ikiYuz === st.ikiYuz && son.onYuz === st.onYuz)
        return son;
    const p = { tur, isik: st.isiklandirma, sis: st.sis, ikiYuz: st.ikiYuz, onYuz: st.onYuz, veri: [] };
    kayit.parcalar.push(p);
    return p;
}

function koseleriGonder(tur, konum, normal, renk) {
    const n = konum.length / 3;
    if (kayit) {
        const p = kayitParcasi(tur), nm = normalMatrisi(st.mv);
        for (let i = 0; i < n; i++) {
            const k = noktaDonustur(st.mv, konum[i * 3], konum[i * 3 + 1], konum[i * 3 + 2]);
            const v = vektorDonustur(nm, normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]);
            const r = renk ? renk.slice(i * 4, i * 4 + 4) : st.renk;
            p.veri.push(k[0], k[1], k[2], v[0], v[1], v[2], r[0], r[1], r[2], r[3]);
        }
        return;
    }
    const veri = new Float32Array(n * 10);
    for (let i = 0; i < n; i++) {
        veri.set(konum.slice(i * 3, i * 3 + 3), i * 10);
        veri.set(normal.slice(i * 3, i * 3 + 3), i * 10 + 3);
        veri.set(renk ? renk.slice(i * 4, i * 4 + 4) : st.renk, i * 10 + 6);
    }
    tamponCiz(akisTampon, n, tur, veri);
}

/* ---------------------------- glBegin / glEnd ---------------------------- */
let anlik = null;

function glBegin(mod) { anlik = { mod, k: [], n: [], r: [] }; }
function glColor3f(r, g, b) { st.renk = [r, g, b, 1]; }
function glColor4f(r, g, b, a) { st.renk = [r, g, b, a]; }
function glNormal3f(x, y, z) { st.normal = [x, y, z]; }
function glVertex3f(x, y, z) {
    anlik.k.push(x, y, z);
    anlik.n.push(st.normal[0], st.normal[1], st.normal[2]);
    anlik.r.push(st.renk[0], st.renk[1], st.renk[2], st.renk[3]);
}
function glVertex3fv(p) { glVertex3f(p[0], p[1], p[2]); }
function glVertex2f(x, y) { glVertex3f(x, y, 0); }

/* Dortgen, serit ve yelpazeler ucgenlere cevrilir */
function glEnd() {
    const a = anlik, n = a.k.length / 3, sira = [];
    let tur = 'u';
    switch (a.mod) {
    case GL_POINTS: tur = 'n'; for (let i = 0; i < n; i++) sira.push(i); break;
    case GL_LINES: tur = 'c'; for (let i = 0; i + 1 < n; i += 2) sira.push(i, i + 1); break;
    case GL_LINE_STRIP: case GL_LINE_LOOP:
        tur = 'c';
        for (let i = 0; i + 1 < n; i++) sira.push(i, i + 1);
        if (a.mod === GL_LINE_LOOP && n > 2) sira.push(n - 1, 0);
        break;
    case GL_TRIANGLES: for (let i = 0; i + 2 < n; i += 3) sira.push(i, i + 1, i + 2); break;
    case GL_TRIANGLE_STRIP:
        for (let i = 0; i + 2 < n; i++)
            if (i % 2) sira.push(i + 1, i, i + 2); else sira.push(i, i + 1, i + 2);
        break;
    case GL_TRIANGLE_FAN: case GL_POLYGON:
        for (let i = 1; i + 1 < n; i++) sira.push(0, i, i + 1); break;
    case GL_QUADS: for (let i = 0; i + 3 < n; i += 4) sira.push(i, i + 1, i + 2, i, i + 2, i + 3); break;
    case GL_QUAD_STRIP:
        for (let i = 0; i + 3 < n; i += 2) sira.push(i, i + 1, i + 3, i, i + 3, i + 2);
        break;
    }
    const k = [], nr = [], r = [];
    for (const i of sira) {
        k.push(a.k[i * 3], a.k[i * 3 + 1], a.k[i * 3 + 2]);
        nr.push(a.n[i * 3], a.n[i * 3 + 1], a.n[i * 3 + 2]);
        r.push(a.r[i * 4], a.r[i * 4 + 1], a.r[i * 4 + 2], a.r[i * 4 + 3]);
    }
    anlik = null;
    if (k.length) koseleriGonder(tur, k, nr, r);
}

/* ------------------------------ Matris islevleri ------------------------- */
function glMatrixMode(m) { st.matrisModu = m; }
function aktif() { return st[st.matrisModu]; }
function aktifYap(m) { st[st.matrisModu] = m; }
function glLoadIdentity() { aktifYap(m4()); }
function glPushMatrix() { st.yigin[st.matrisModu].push(aktif().slice()); }
function glPopMatrix() { aktifYap(st.yigin[st.matrisModu].pop()); }
function glMultMatrixf(m) { aktifYap(m4Carp(aktif(), new Float32Array(m))); }

function glTranslatef(x, y, z) {
    const m = m4(); m[12] = x; m[13] = y; m[14] = z;
    aktifYap(m4Carp(aktif(), m));
}

function glScalef(x, y, z) {
    const m = m4(); m[0] = x; m[5] = y; m[10] = z;
    aktifYap(m4Carp(aktif(), m));
}

function glRotatef(aci, x, y, z) {
    const u = Math.hypot(x, y, z);
    if (u === 0) return;
    x /= u; y /= u; z /= u;
    const r = aci * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), t = 1 - c;
    const m = new Float32Array([
        t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0,
        t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0,
        t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0,
        0, 0, 0, 1]);
    aktifYap(m4Carp(aktif(), m));
}

function gluPerspective(fovy, oran, yakin, uzak) {
    const f = 1 / Math.tan(fovy * Math.PI / 360), m = new Float32Array(16);
    m[0] = f / oran; m[5] = f;
    m[10] = (uzak + yakin) / (yakin - uzak); m[11] = -1;
    m[14] = 2 * uzak * yakin / (yakin - uzak);
    aktifYap(m4Carp(aktif(), m));
}

function gluLookAt(ex, ey, ez, cx, cy, cz, ux, uy, uz) {
    let f = [cx - ex, cy - ey, cz - ez];
    const fl = Math.hypot(...f); f = f.map(v => v / fl);
    let s = [f[1] * uz - f[2] * uy, f[2] * ux - f[0] * uz, f[0] * uy - f[1] * ux];
    const sl = Math.hypot(...s); s = s.map(v => v / sl);
    const u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
    const m = new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0,
                                s[2], u[2], -f[2], 0, 0, 0, 0, 1]);
    aktifYap(m4Carp(aktif(), m));
    glTranslatef(-ex, -ey, -ez);
}

function glViewport(x, y, w, h) { gl.viewport(x, y, w, h); }

/* --------------------------- Durum islevleri ----------------------------- */
function glEnable(c) { ozellik(c, true); }
function glDisable(c) { ozellik(c, false); }

function ozellik(c, acik) {
    st.degisti = true;
    if (c === GL_LIGHTING) st.isiklandirma = acik;
    else if (c === GL_FOG) st.sis = acik;
    else if (c >= GL_LIGHT0 && c <= GL_LIGHT3) st.isiklar[c - GL_LIGHT0].acik = acik;
    else if (c === GL_DEPTH_TEST || c === GL_BLEND || c === GL_STENCIL_TEST)
        acik ? gl.enable(c) : gl.disable(c);
    /* GL_NORMALIZE ve GL_COLOR_MATERIAL her zaman acik kabul edilir */
}

function glClearColor(r, g, b, a) { gl.clearColor(r, g, b, a); }
function glClearStencil(s) { gl.clearStencil(s); }
function glClear(m) { gl.clear(m); }
function glDepthMask(b) { gl.depthMask(b); }
function glBlendFunc(a, b) { gl.blendFunc(a, b); }
function glStencilFunc(f, r, m) { gl.stencilFunc(f, r, m); }
function glStencilOp(a, b, c) { gl.stencilOp(a, b, c); }
function glFrontFace(m) { st.onYuz = m; gl.frontFace(m); }
function glShadeModel() {}
function glColorMaterial() {}
function glLineWidth() {}
function glPointSize(s) { st.noktaBoyu = s; st.degisti = true; }

function glLightfv(isik, ad, v) {
    const l = st.isiklar[isik - GL_LIGHT0];
    st.degisti = true;
    if (ad === GL_AMBIENT) l.ortam = [v[0], v[1], v[2]];
    else if (ad === GL_DIFFUSE) l.yayinik = [v[0], v[1], v[2]];
    else if (ad === GL_SPECULAR) l.yansima = [v[0], v[1], v[2]];
    else if (ad === GL_POSITION) {         /* konum o anki model-gorus matrisiyle donusur */
        const m = st.mv, w = v[3];
        l.konum = [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12] * w,
                   m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13] * w,
                   m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14] * w, w];
    }
}

function glLightf(isik, ad, v) {
    const l = st.isiklar[isik - GL_LIGHT0];
    st.degisti = true;
    if (ad === GL_LINEAR_ATTENUATION) l.zayiflama[1] = v;
    else if (ad === GL_QUADRATIC_ATTENUATION) l.zayiflama[2] = v;
}

function glLightModelfv(ad, v) {
    if (ad === GL_LIGHT_MODEL_AMBIENT) { st.genelOrtam = [v[0], v[1], v[2]]; st.degisti = true; }
}

function glLightModeli(ad, v) {
    if (ad === GL_LIGHT_MODEL_TWO_SIDE) { st.ikiYuz = !!v; st.degisti = true; }
}

function glMaterialfv(yuz, ad, v) {
    st.degisti = true;
    if (ad === GL_SPECULAR) st.malzemeYansima = [v[0], v[1], v[2]];
    else if (ad === GL_EMISSION) st.isima = [v[0], v[1], v[2]];
}

function glMaterialf(yuz, ad, v) {
    if (ad === GL_SHININESS) { st.keskinlik = v; st.degisti = true; }
}

function glFogi() {}
function glFogfv(ad, v) { if (ad === GL_FOG_COLOR) { st.sisRenk = [v[0], v[1], v[2]]; st.degisti = true; } }
function glFogf(ad, v) {
    st.degisti = true;
    if (ad === GL_FOG_START) st.sisBas = v;
    else if (ad === GL_FOG_END) st.sisSon = v;
}

/* --------------------------- Goruntu listeleri --------------------------- */
function glGenLists() { listeler.push(null); return listeler.length - 1; }

function glNewList(no) {
    kayit = { no, parcalar: [], eskiMv: st.mv };
    st.mv = m4();
}

function glEndList() {
    const parcalar = kayit.parcalar.map(p => {
        const tampon = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p.veri), gl.STATIC_DRAW);
        return { tur: p.tur, isik: p.isik, sis: p.sis, ikiYuz: p.ikiYuz, onYuz: p.onYuz, tampon, sayi: p.veri.length / 10 };
    });
    listeler[kayit.no] = parcalar;
    st.mv = kayit.eskiMv;
    kayit = null;
}

function glCallList(no) {
    const eski = [st.isiklandirma, st.sis, st.ikiYuz];
    for (const p of listeler[no]) {
        if (st.isiklandirma !== p.isik || st.sis !== p.sis || st.ikiYuz !== p.ikiYuz) {
            st.isiklandirma = p.isik; st.sis = p.sis; st.ikiYuz = p.ikiYuz; st.degisti = true;
        }
        gl.frontFace(p.onYuz);
        tamponCiz(p.tampon, p.sayi, p.tur, null);
    }
    [st.isiklandirma, st.sis, st.ikiYuz] = eski;
    gl.frontFace(st.onYuz);
    st.degisti = true;
}

/* ----------------------- Hazir nesneler (GLUT / GLU) --------------------- */
const agOnbellek = {};

/* Ag: konum(3) + normal(3) ucgen listesi; renk o anki glColor'dan gelir */
function agCiz(anahtar, uret) {
    let a = agOnbellek[anahtar];
    if (!a) {
        const veri = uret();
        a = { veri, tampon: gl.createBuffer(), sayi: veri.length / 6 };
        gl.bindBuffer(gl.ARRAY_BUFFER, a.tampon);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(veri), gl.STATIC_DRAW);
        agOnbellek[anahtar] = a;
    }
    if (kayit) {
        const k = [], n = [];
        for (let i = 0; i < a.sayi; i++) {
            k.push(a.veri[i * 6], a.veri[i * 6 + 1], a.veri[i * 6 + 2]);
            n.push(a.veri[i * 6 + 3], a.veri[i * 6 + 4], a.veri[i * 6 + 5]);
        }
        koseleriGonder('u', k, n, null);
        return;
    }
    durumGonder();
    gl.bindBuffer(gl.ARRAY_BUFFER, a.tampon);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.disableVertexAttribArray(2);
    gl.vertexAttrib4fv(2, st.renk);
    gl.drawArrays(gl.TRIANGLES, 0, a.sayi);
}

/* Bir yuzey fonksiyonundan (u,v -> konum, normal) ucgen agi uretir */
function yuzeyAgi(nu, nv, f, ters) {
    const v = [];
    for (let i = 0; i < nu; i++)
        for (let j = 0; j < nv; j++) {
            const a = f(i, j), b = f(i + 1, j), c = f(i + 1, j + 1), d = f(i, j + 1);
            for (const p of ters ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) v.push(...p);
        }
    return v;
}

function glutSolidSphere(r, dilim, kat) {
    glPushMatrix();
    glScalef(r, r, r);
    agCiz('kure' + dilim + '_' + kat, () => yuzeyAgi(dilim, kat, (i, j) => {
        const t = 2 * Math.PI * i / dilim, f = Math.PI * j / kat;
        const x = Math.cos(t) * Math.sin(f), y = Math.sin(t) * Math.sin(f), z = Math.cos(f);
        return [x, y, z, x, y, z];
    }, true));
    glPopMatrix();
}

function glutSolidCube(boy) {
    glPushMatrix();
    glScalef(boy, boy, boy);
    agCiz('kup', () => {
        const v = [];
        const yuzler = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
        for (const n of yuzler) {
            const u = n[0] ? [0, 1, 0] : [1, 0, 0];
            const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
            const p = (a, b) => [0, 1, 2].map(k => 0.5 * (n[k] + a * u[k] + b * w[k]));
            for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]])
                v.push(...p(a, b), ...n);
        }
        return v;
    });
    glPopMatrix();
}

/* +z yonunde, tabani z = 0'da olan koni (GLUT ile ayni) */
function glutSolidCone(taban, boy, dilim) {
    agCiz('koni' + taban + '_' + boy + '_' + dilim, () => {
        const v = [], u = Math.hypot(taban, boy), nz = taban / u, nr = boy / u;
        for (let i = 0; i < dilim; i++) {
            const t1 = 2 * Math.PI * i / dilim, t2 = 2 * Math.PI * (i + 1) / dilim, tm = (t1 + t2) / 2;
            const c1 = Math.cos(t1), s1 = Math.sin(t1), c2 = Math.cos(t2), s2 = Math.sin(t2);
            v.push(taban * c1, taban * s1, 0, c1 * nr, s1 * nr, nz,
                   taban * c2, taban * s2, 0, c2 * nr, s2 * nr, nz,
                   0, 0, boy, Math.cos(tm) * nr, Math.sin(tm) * nr, nz);
            v.push(0, 0, 0, 0, 0, -1, taban * c2, taban * s2, 0, 0, 0, -1, taban * c1, taban * s1, 0, 0, 0, -1);
        }
        return v;
    });
}

function glutSolidIcosahedron() {
    agCiz('ikosa', () => {
        const f = (1 + Math.sqrt(5)) / 2, k = [];
        for (const [a, b] of [[-1, f], [1, f], [-1, -f], [1, -f]]) k.push([a, b, 0], [0, a, b], [b, 0, a]);
        const kn = k.map(p => { const u = Math.hypot(...p); return p.map(x => x / u); });
        const v = [];
        for (let i = 0; i < 12; i++)
            for (let j = i + 1; j < 12; j++)
                for (let m = j + 1; m < 12; m++) {
                    const A = kn[i], B = kn[j], C = kn[m];
                    const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
                    if (d(A, B) > 1.1 || d(B, C) > 1.1 || d(A, C) > 1.1) continue;
                    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
                    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
                    const nu = Math.hypot(...n); n = n.map(x => x / nu);
                    const ters = n[0] * A[0] + n[1] * A[1] + n[2] * A[2] < 0;
                    if (ters) n = n.map(x => -x);
                    for (const p of ters ? [A, C, B] : [A, B, C]) v.push(...p, ...n);
                }
        return v;
    });
}

function gluNewQuadric() { return {}; }
function gluQuadricNormals() {}

/* +z yonunde, uclari acik silindir */
function gluCylinder(q, taban, ust, boy, dilim, kat) {
    agCiz('sil' + taban.toFixed(4) + '_' + ust.toFixed(4) + '_' + boy + '_' + dilim, () => {
        const u = Math.hypot(boy, taban - ust), nz = (taban - ust) / u, nr = boy / u;
        return yuzeyAgi(dilim, kat, (i, j) => {
            const t = 2 * Math.PI * i / dilim, s = j / kat, r = taban + (ust - taban) * s;
            const c = Math.cos(t), si = Math.sin(t);
            return [r * c, r * si, boy * s, c * nr, si * nr, nz];
        });
    });
}
