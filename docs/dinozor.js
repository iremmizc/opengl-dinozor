/*
 * 3B DINOZOR (T-REX) SAHNESI - tarayici surumu
 *
 * dinozor.c dosyasinin JavaScript'e aktarilmis halidir. Fonksiyon adlari ve
 * yapisi C surumuyle aynidir; OpenGL komutlari gl1.js tarafindan saglanir.
 */
"use strict";

const PI = Math.PI;
const RAD = d => d * PI / 180;
const sinf = Math.sin, cosf = Math.cos, powf = Math.pow, sqrtf = Math.sqrt, fabsf = Math.abs, atan2f = Math.atan2;

const SINIR = 40;
const LAV_SAYISI = 70, DUMAN_SAYISI = 26;
const YX = -7, YZ = -88, YBOY = 30;          /* yanardag */
const GX = 8, GZ = -5, GR = 2.6;             /* lav golu */

/* ---------------------------- Durum degiskenleri ------------------------- */
let dinoX = 0, dinoY = 0, dinoZ = 0, dinoAci = 62, ziplamaHizi = 0;
let adimFazi = 0, yurumeMiktari = 0, donusMiktari = 0, basAci = 0;
let kukremeSuresi = 0, kuyrukSuresi = 0, kolSuresi = 0, kosuyor = 0;
let kameraAci = -8, kameraUzaklik = 11.5;
let zaman = 0, pencereEn = 1100, pencereBoy = 650;
const isikAcik = [1, 1, 1, 1];
let golgeModu = 0;
const tus = {};
let yonIleri = 0, yonGeri = 0, yonSol = 0, yonSag = 0;

let quad, zeminListe, yanardagListe, palmiyeListe, egreltiListe, dagListe;
const gunesYon = [0.50, 0.62, -0.60, 0.0];

const lav = [], duman = [];

const palmiye = [
    [-7.5, -8.0, 1.15, 20], [-11.0, -4.0, 0.90, 140], [14.0, -12.0, 1.25, 200], [18.0, -3.0, 1.00, 70],
    [-17.0, -15.0, 1.30, 300], [5.0, -24.0, 1.10, 10], [-22.0, 6.0, 1.10, 250], [23.0, 12.0, 1.20, 110],
    [-9.0, 19.0, 1.00, 60], [10.0, 23.0, 1.20, 170], [27.0, -22.0, 1.20, 320], [-29.0, -8.0, 1.00, 90]
];

const kaya = [
    [-5.0, -13.0, 1.3], [11.5, -8.0, 0.9], [-13.0, 3.0, 1.1], [4.5, -9.0, 0.6], [16.0, 6.0, 1.5],
    [-6.0, 12.0, 0.9], [-24.0, -20.0, 2.2], [22.0, -14.0, 1.8], [0.0, 28.0, 1.6]
];

/* ---------------------------- Yardimci fonksiyonlar ---------------------- */

/* Sabit sahne yerlesimi icin tohumlu rastgele sayi (C'deki srand/rand gibi) */
let tohum = 1;
function srand(s) { tohum = s >>> 0 || 1; }
function rastgele(a, b) {
    tohum = (Math.imul(tohum, 1103515245) + 12345) >>> 0;
    return a + (b - a) * ((tohum >>> 8) / 16777215);
}
/* Parcaciklar her seferinde farkli olsun diye ayri uretec */
function parcacikRastgele(a, b) { return a + (b - a) * Math.random(); }

function sinirla(v, a, b) { return v < a ? a : (v > b ? b : v); }
function yaklas(v, hedef, hiz, dt) { return v + (hedef - v) * sinirla(hiz * dt, 0, 1); }

function renk(r, g, b) { if (!golgeModu) glColor3f(r, g, b); }

function parlaklik(yansima, keskinlik) {
    glMaterialfv(GL_FRONT_AND_BACK, GL_SPECULAR, [yansima, yansima, yansima, 1]);
    glMaterialf(GL_FRONT_AND_BACK, GL_SHININESS, keskinlik);
}

function isima(r, g, b) { glMaterialfv(GL_FRONT_AND_BACK, GL_EMISSION, [r, g, b, 1]); }

function kure(x, y, z, rx, ry, rz) {
    glPushMatrix();
    glTranslatef(x, y, z);
    glScalef(rx, ry, rz);
    glutSolidSphere(1.0, 24, 18);
    glPopMatrix();
}

function kup(x, y, z, en, boy, derinlik) {
    glPushMatrix();
    glTranslatef(x, y, z);
    glScalef(en, boy, derinlik);
    glutSolidCube(1.0);
    glPopMatrix();
}

function silindir(r1, r2, boy) { gluCylinder(quad, r1, r2, boy, 18, 3); }

function uzuv(r1, r2, boy) {
    glutSolidSphere(r1, 16, 12);
    glPushMatrix();
    glRotatef(90, 1, 0, 0);
    silindir(r1, r2, boy);
    glPopMatrix();
    glTranslatef(0, -boy, 0);
}

function koni(x, y, z, egim, r, boy) {
    glPushMatrix();
    glTranslatef(x, y, z);
    glRotatef(-90 + egim, 1, 0, 0);
    glutSolidCone(r, boy, 10, 3);
    glPopMatrix();
}

/* --------------------------------- DINOZOR ------------------------------- */

function deriRengi() { renk(0.30, 0.52, 0.20); }
function karinRengi() { renk(0.78, 0.72, 0.44); }
function desenRengi() { renk(0.16, 0.32, 0.13); }
function dikenRengi() { renk(0.80, 0.33, 0.12); }
function penceRengi() { renk(0.93, 0.89, 0.76); }

const UYLUK = 1.10, BALDIR = 1.00, BILEK = 0.60, TABAN = 0.13;

function bacakAcilari(faz) {
    const kalkis = cosf(faz) > 0 ? cosf(faz) * yurumeMiktari : 0;
    const genlik = kosuyor ? 31 : 24;
    const havada = dinoY > 0.01 ? 1 : 0;
    const a = -35 - genlik * sinf(faz) * yurumeMiktari - 18 * havada;
    const b = a + 65 + 34 * kalkis + 20 * havada;
    const c = b - 50 - 14 * kalkis;
    return [a, b, c];
}

function bacakBoyu(faz) {
    const [a, b, c] = bacakAcilari(faz);
    return UYLUK * cosf(RAD(a)) + BALDIR * cosf(RAD(b)) + BILEK * cosf(RAD(c)) + TABAN;
}

function bacakCiz(yon, faz) {
    const [a, b, c] = bacakAcilari(faz);

    glPushMatrix();
    glTranslatef(yon * 0.60, 0, 0);
    deriRengi();

    glRotatef(a, 1, 0, 0);                       /* uyluk */
    kure(0, -0.35, 0, 0.40, 0.75, 0.52);
    desenRengi();
    kure(yon * 0.30, -0.22, 0.02, 0.13, 0.25, 0.13);
    deriRengi();
    glTranslatef(0, -UYLUK, 0);

    glRotatef(b - a, 1, 0, 0);                   /* baldir */
    kure(0, -0.28, -0.05, 0.23, 0.42, 0.27);
    uzuv(0.24, 0.14, BALDIR);

    glRotatef(c - b, 1, 0, 0);                   /* bilek */
    uzuv(0.15, 0.14, BILEK);

    glRotatef(-c, 1, 0, 0);                      /* ayak */
    kure(0, 0, 0.08, 0.24, TABAN, 0.30);
    for (let i = -1; i <= 1; i++) {
        glPushMatrix();
        glRotatef(i * 24, 0, 1, 0);
        deriRengi();
        kure(0, -0.02, 0.38, 0.10, 0.10, 0.27);
        penceRengi();
        koni(0, -0.03, 0.58, 95, 0.065, 0.24);
        glPopMatrix();
    }
    glPopMatrix();
}

function kolCiz(yon) {
    let sallanma = 7 * sinf(zaman * 2.2 + yon);
    let dirsek = -75 + 8 * sinf(zaman * 2.7);

    if (kolSuresi > 0) {
        sallanma = -45 + 40 * sinf(zaman * 13 + yon * 1.2);
        dirsek = -45 + 25 * sinf(zaman * 13);
    }
    if (kukremeSuresi > 0) sallanma -= 30;

    glPushMatrix();
    glTranslatef(yon * 0.52, -0.22, 1.45);
    glRotatef(yon * 14, 0, 0, 1);
    glRotatef(sallanma + 12, 1, 0, 0);
    deriRengi();
    uzuv(0.15, 0.10, 0.42);
    glRotatef(dirsek, 1, 0, 0);
    uzuv(0.105, 0.075, 0.36);
    glutSolidSphere(0.10, 12, 10);
    penceRengi();
    for (let i = -1; i <= 1; i += 2)
        koni(i * 0.05, -0.05, 0, 180, 0.04, 0.20);
    glPopMatrix();
}

function kuyrukCiz() {
    const n = 9, boy = 0.50;
    let genlik = 3 + 3 * yurumeMiktari, hiz = 1.8 + 2.5 * yurumeMiktari, r = 0.60;

    if (kuyrukSuresi > 0) { genlik = 15; hiz = 8; }

    glPushMatrix();
    glTranslatef(0, 0.10, -0.55);
    glRotatef(180, 0, 1, 0);
    for (let i = 0; i < n; i++) {
        const r2 = 0.60 * (1 - (i + 1) / (n + 0.4));
        glRotatef(genlik * sinf(zaman * hiz - i * 0.55) - donusMiktari * 5, 0, 1, 0);
        glRotatef(i < 4 ? 4 : -5, 1, 0, 0);
        deriRengi();
        glutSolidSphere(r, 20, 14);
        silindir(r, r2, boy);
        desenRengi();
        kure(0, r * 0.62, boy * 0.5, r * 0.62, r * 0.36, 0.13);
        dikenRengi();
        koni(0, r * 0.86, boy * 0.5, 18, 0.10 * (1 - i * 0.06), 0.36 - i * 0.025);
        glTranslatef(0, 0, boy);
        r = r2;
    }
    deriRengi();
    glutSolidSphere(r, 12, 10);
    glPopMatrix();
}

function basCiz() {
    let agiz = 5 + 3 * sinf(zaman * 1.6), kalkma = 2 * sinf(zaman * 1.6);

    if (kukremeSuresi > 0) {
        const k = sinf(PI * sinirla(kukremeSuresi / 1.8, 0, 1));
        agiz = 5 + 36 * k + 3 * sinf(zaman * 45) * k;
        kalkma = -22 * k;
    }

    glPushMatrix();
    glTranslatef(0, 1.42, 2.15);
    glRotatef(basAci, 0, 1, 0);
    glRotatef(kalkma + 4, 1, 0, 0);

    deriRengi();                                 /* kafatasi ve burun */
    kure(0, 0.06, 0.15, 0.42, 0.42, 0.56);
    kure(0, 0.05, 0.72, 0.31, 0.26, 0.62);
    kup(0, -0.06, 0.70, 0.50, 0.16, 0.80);
    desenRengi();
    kure(0, 0.25, 0.62, 0.15, 0.10, 0.42);
    renk(0.05, 0.05, 0.05);
    kure(0.12, 0.16, 1.24, 0.035, 0.03, 0.04);
    kure(-0.12, 0.16, 1.24, 0.035, 0.03, 0.04);

    for (let yon = -1; yon <= 1; yon += 2) {     /* gozler ve kaslar */
        if (!golgeModu) isima(0.35, 0.25, 0.0);
        renk(1.0, 0.80, 0.10);
        kure(yon * 0.33, 0.22, 0.38, 0.10, 0.11, 0.11);
        if (!golgeModu) isima(0, 0, 0);
        renk(0.02, 0.02, 0.02);
        kure(yon * 0.405, 0.22, 0.42, 0.035, 0.085, 0.04);
        desenRengi();
        kure(yon * 0.32, 0.35, 0.36, 0.12, 0.06, 0.20);
    }

    penceRengi();                                /* ust disler */
    for (let yon = -1; yon <= 1; yon += 2)
        for (let i = 0; i < 6; i++)
            koni(yon * 0.215, -0.12, 0.42 + i * 0.125, 180, 0.038, (i % 2) ? 0.13 : 0.18);
    koni(0.08, -0.10, 1.14, 180, 0.035, 0.15);
    koni(-0.08, -0.10, 1.14, 180, 0.035, 0.15);

    glPushMatrix();                              /* alt cene */
    glTranslatef(0, -0.17, 0.08);
    glRotatef(agiz, 1, 0, 0);
    deriRengi();
    kure(0, -0.06, 0.08, 0.34, 0.17, 0.26);
    kure(0, -0.10, 0.55, 0.26, 0.12, 0.58);
    renk(0.62, 0.10, 0.12);
    kup(0, 0.00, 0.52, 0.36, 0.05, 0.72);
    renk(0.90, 0.35, 0.38);                      /* dil */
    kure(0, 0.04, 0.55, 0.11, 0.04, 0.36);
    penceRengi();
    for (let yon = -1; yon <= 1; yon += 2)
        for (let i = 0; i < 5; i++)
            koni(yon * 0.175, 0.0, 0.42 + i * 0.12, 0, 0.032, 0.12);
    glPopMatrix();

    glPopMatrix();
}

function govdeCiz() {
    const nefes = 1 + 0.015 * sinf(zaman * 1.6);

    deriRengi();
    kure(0, 0.10, -0.15, 0.74, 0.78, 0.95);                       /* kalca */
    kure(0, 0.10, 0.80, 0.72 * nefes, 0.78 * nefes, 1.05);        /* gogus */
    karinRengi();
    kure(0, -0.10, 0.62, 0.60 * nefes, 0.66 * nefes, 1.20);       /* karin */

    deriRengi();                                                  /* boyun */
    kure(0, 0.55, 1.50, 0.47, 0.55, 0.50);
    kure(0, 0.92, 1.76, 0.40, 0.48, 0.42);
    kure(0, 1.25, 1.98, 0.36, 0.40, 0.40);
    karinRengi();
    kure(0, 0.55, 1.68, 0.34, 0.50, 0.40);
    kure(0, 0.95, 1.94, 0.28, 0.42, 0.32);

    desenRengi();
    for (let yon = -1; yon <= 1; yon += 2)
        for (let i = 0; i < 4; i++)
            kure(yon * (0.55 - 0.02 * i), 0.46, -0.45 + i * 0.48, 0.12, 0.26, 0.10);

    dikenRengi();
    for (let i = 0; i < 5; i++)
        koni(0, 0.80, -0.45 + i * 0.40, 12, 0.12, 0.42);
    koni(0, 0.98, 1.38, 30, 0.11, 0.38);
    koni(0, 1.30, 1.58, 35, 0.10, 0.34);
    koni(0, 1.58, 1.82, 30, 0.09, 0.30);
}

function dinozorCiz() {
    const kalca = Math.max(bacakBoyu(adimFazi), bacakBoyu(adimFazi + PI));

    parlaklik(0.22, 24);
    glPushMatrix();
    glTranslatef(dinoX, dinoY + kalca, dinoZ);
    glRotatef(dinoAci, 0, 1, 0);

    bacakCiz(1, adimFazi);
    bacakCiz(-1, adimFazi + PI);

    glPushMatrix();
    glRotatef(2.5 * sinf(adimFazi) * yurumeMiktari, 0, 0, 1);
    glRotatef((kosuyor ? 7 : 2) * yurumeMiktari, 1, 0, 0);
    govdeCiz();
    kuyrukCiz();
    kolCiz(1);
    kolCiz(-1);
    basCiz();
    glPopMatrix();

    glPopMatrix();
    parlaklik(0, 1);
}

/* -------------------------------- ARKA PLAN ------------------------------ */

const gokTon = [
    [-12, 0.88, 0.50, 0.30], [2, 0.98, 0.60, 0.30], [12, 0.90, 0.40, 0.32],
    [28, 0.52, 0.24, 0.42], [52, 0.22, 0.13, 0.36], [90, 0.07, 0.06, 0.20]
];

function gokyuzuCiz(kx, ky, kz) {
    const R = 300, yatay = atan2f(gunesYon[0], gunesYon[2]);

    glDisable(GL_LIGHTING);
    glDisable(GL_FOG);
    glDepthMask(GL_FALSE);
    glPushMatrix();
    glTranslatef(kx, ky, kz);

    for (let i = 0; i < 5; i++) {
        glBegin(GL_QUAD_STRIP);
        for (let j = 0; j <= 36; j++) {
            const t = j * 2 * PI / 36;
            for (let k = 1; k >= 0; k--) {
                const e = RAD(gokTon[i + k][0]);
                glColor3f(gokTon[i + k][1], gokTon[i + k][2], gokTon[i + k][3]);
                glVertex3f(R * cosf(e) * sinf(t), R * sinf(e), R * cosf(e) * cosf(t));
            }
        }
        glEnd();
    }

    srand(7);                                    /* yildizlar */
    glPointSize(1.6 * (window.devicePixelRatio || 1));
    glBegin(GL_POINTS);
    for (let i = 0; i < 220; i++) {
        const t = rastgele(0, 2 * PI), e = RAD(rastgele(26, 88));
        const p = sinirla((e - RAD(22)) * 1.3, 0, 0.9);
        glColor3f(0.35 + p * 0.6, 0.25 + p * 0.65, 0.40 + p * 0.5);
        glVertex3f(290 * cosf(e) * sinf(t), 290 * sinf(e), 290 * cosf(e) * cosf(t));
    }
    glEnd();

    glRotatef(yatay * 180 / PI, 0, 1, 0);        /* gunes */
    glRotatef(-9, 1, 0, 0);
    glTranslatef(0, 0, 280);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE);
    glBegin(GL_TRIANGLE_FAN);
    glColor4f(1.0, 0.55, 0.20, 0.55);
    glVertex3f(0, 0, 0);
    glColor4f(1.0, 0.40, 0.15, 0.0);
    for (let i = 0; i <= 40; i++)
        glVertex3f(75 * cosf(i * PI / 20), 75 * sinf(i * PI / 20), 0);
    glEnd();
    glDisable(GL_BLEND);
    glColor3f(1.0, 0.90, 0.62);
    glBegin(GL_TRIANGLE_FAN);
    glVertex3f(0, 0, -1);
    for (let i = 0; i <= 40; i++)
        glVertex3f(17 * cosf(i * PI / 20), 17 * sinf(i * PI / 20), -1);
    glEnd();

    glPopMatrix();
    glDepthMask(GL_TRUE);
    glEnable(GL_FOG);
    glEnable(GL_LIGHTING);
}

function zeminKonum(i, n) {
    const u = 2 * i / n - 1, v = 170 * powf(fabsf(u), 1.8);
    return u < 0 ? -v : v;
}

function zeminRengi(x, z) {
    const g = 0.5 + 0.25 * sinf(x * 0.55 + sinf(z * 0.4) * 1.7) + 0.25 * sinf(z * 0.75 + cosf(x * 0.31) * 2.1);
    const uzak = sqrtf((x - GX) * (x - GX) + (z - GZ) * (z - GZ));
    const yanik = sinirla((uzak - GR) / 2.5, 0.25, 1);
    glColor3f((0.46 + 0.14 * g) * yanik, (0.38 + 0.08 * g) * yanik, (0.22 + 0.04 * g) * yanik);
}

function zeminOlustur() {
    const n = 110;
    glNormal3f(0, 1, 0);
    for (let i = 0; i < n; i++) {
        const x1 = zeminKonum(i, n), x2 = zeminKonum(i + 1, n);
        glBegin(GL_QUAD_STRIP);
        for (let j = 0; j <= n; j++) {
            const z = zeminKonum(j, n);
            zeminRengi(x2, z); glVertex3f(x2, 0, z);
            zeminRengi(x1, z); glVertex3f(x1, 0, z);
        }
        glEnd();
    }

    srand(21);                                   /* kuru otlar */
    glBegin(GL_LINES);
    for (let i = 0; i < 420; i++) {
        const t = rastgele(0, 2 * PI), r = rastgele(3, 42);
        const x = r * cosf(t), z = r * sinf(t);
        if ((x - GX) * (x - GX) + (z - GZ) * (z - GZ) < 14) continue;
        for (let j = -2; j <= 2; j++) {
            glColor3f(0.34, 0.38, 0.12);
            glVertex3f(x + j * 0.04, 0, z);
            glColor3f(0.66, 0.62, 0.24);
            glVertex3f(x + j * 0.13, rastgele(0.25, 0.5), z + rastgele(-0.1, 0.1));
        }
    }
    glEnd();
}

function yanardagNokta(t, a, disari, p) {
    let r = 4.5 + 33 * powf(1 - t, 1.7);
    r *= 1 + (0.07 * sinf(a * 7) + 0.05 * sinf(a * 13 + 1 + t * 4)) * (1 - 0.5 * t);
    r += disari;
    p[0] = r * sinf(a);
    p[1] = YBOY * t - 0.2 + 0.7 * t * sinf(a * 5);
    p[2] = r * cosf(a);
}

function yanardagVertex(t, a, disari) {
    const p = [], q = [], s = [], u = [], v = [];
    yanardagNokta(t, a, disari, p);
    yanardagNokta(t + 0.02 > 1 ? t : t + 0.02, a, disari, q);
    if (t + 0.02 > 1) yanardagNokta(t - 0.02, a, disari, p);
    yanardagNokta(t, a + 0.03, disari, s);
    for (let i = 0; i < 3; i++) u[i] = q[i] - p[i];
    yanardagNokta(t, a, disari, p);
    for (let i = 0; i < 3; i++) v[i] = s[i] - p[i];
    glNormal3f(v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]);
    glVertex3fv(p);
}

function yanardagOlustur() {
    const akinti = [-0.75, -0.12, 0.42, 1.10], uzunluk = [0.45, 0.12, 0.38, 0.30];
    const dilim = 72, kat = 20;

    for (let i = 0; i < kat; i++) {
        glBegin(GL_QUAD_STRIP);
        for (let j = 0; j <= dilim; j++) {
            const a = j * 2 * PI / dilim;
            for (let k = 1; k >= 0; k--) {
                const t = (i + k) / kat;
                glColor3f(0.36 - 0.16 * t, 0.25 - 0.12 * t, 0.22 - 0.09 * t);
                yanardagVertex(t, a, 0);
            }
        }
        glEnd();
    }

    glDisable(GL_LIGHTING);
    glColor3f(1.0, 0.55, 0.10);
    glBegin(GL_TRIANGLE_FAN);
    glVertex3f(0, YBOY + 0.3, 0);
    for (let j = 0; j <= dilim; j++) {
        const p = [];
        yanardagNokta(1, j * 2 * PI / dilim, 0, p);
        glVertex3f(p[0], p[1], p[2]);
    }
    glEnd();
    for (let k = 0; k < 4; k++) {
        glBegin(GL_QUAD_STRIP);
        for (let i = 0; i <= 50; i++) {
            const s = i / 50, t = 1 - s * (1 - uzunluk[k]);
            const a = akinti[k] + 0.07 * sinf(s * 9 + k);
            const en = (0.17 - 0.13 * s) * (1 - 0.3 * sinf(s * 20) * s);
            const p = [];
            glColor3f(1.0 - 0.25 * s, 0.52 - 0.40 * s, 0.10 - 0.06 * s);
            yanardagNokta(t, a - en, 0.60, p);
            glVertex3fv(p);
            yanardagNokta(t, a + en, 0.60, p);
            glVertex3fv(p);
        }
        glEnd();
    }
    glEnable(GL_LIGHTING);
}

function daglarOlustur() {
    glDisable(GL_LIGHTING);
    glDisable(GL_FOG);
    for (let kat = 0; kat < 2; kat++) {
        const R = 165 - kat * 14;
        glBegin(GL_QUAD_STRIP);
        for (let i = 0; i <= 180; i++) {
            const a = i * 2 * PI / 180;
            const h = 11 - kat * 4 + 4 * sinf(a * 9 + kat * 2) + 2.5 * sinf(a * 23 + kat) + 1.3 * sinf(a * 41);
            if (kat === 0) glColor3f(0.58, 0.30, 0.32);
            else glColor3f(0.44, 0.23, 0.27);
            glVertex3f(R * sinf(a), h, R * cosf(a));
            glColor3f(0.80, 0.46, 0.32);
            glVertex3f(R * sinf(a), -2, R * cosf(a));
        }
        glEnd();
    }
    glEnable(GL_FOG);
    glEnable(GL_LIGHTING);
}

function yaprak(boy, en, kalkis, sarkma) {
    for (let yon = -1; yon <= 1; yon += 2) {
        glFrontFace(yon > 0 ? GL_CW : GL_CCW);
        glBegin(GL_QUAD_STRIP);
        for (let i = 0; i <= 10; i++) {
            const s = i / 10, z = boy * s, y = kalkis * s - sarkma * s * s;
            const g = en * sinf(PI * (0.12 + 0.88 * s)) * ((i % 2) ? 1.0 : 0.72);
            glNormal3f(yon * 0.45, 0.85, 0.2 * s);
            if (!golgeModu) glColor3f(0.14, 0.36 + 0.12 * s, 0.12);
            glVertex3f(0, y, z);
            glVertex3f(yon * g, y - g * 0.45, z + g * 0.3);
        }
        glEnd();
    }
    glFrontFace(GL_CCW);
}

function palmiyeOlustur() {
    glPushMatrix();
    for (let i = 0; i < 8; i++) {
        const r = 0.30 - i * 0.018;
        glColor3f((i % 2) ? 0.42 : 0.34, (i % 2) ? 0.28 : 0.22, 0.15);
        glPushMatrix();
        glRotatef(-90, 1, 0, 0);
        silindir(r, r * 1.12, 0.62);
        glPopMatrix();
        glTranslatef(0, 0.60, 0);
        glRotatef(2.2, 0, 0, 1);
    }
    for (let i = 0; i < 11; i++) {
        glPushMatrix();
        glRotatef(i * 360 / 11, 0, 1, 0);
        yaprak(2.7, 0.34, (i % 2) ? 1.5 : 0.8, (i % 2) ? 2.5 : 2.4);
        glPopMatrix();
    }
    glColor3f(0.32, 0.18, 0.08);
    for (let i = 0; i < 3; i++)
        kure(0.24 * cosf(i * 2.1), -0.12, 0.24 * sinf(i * 2.1), 0.16, 0.18, 0.16);
    glPopMatrix();
}

function egreltiOlustur() {
    for (let i = 0; i < 9; i++) {
        glPushMatrix();
        glRotatef(i * 40, 0, 1, 0);
        yaprak(1.0, 0.13, 1.3, 1.2);
        glPopMatrix();
    }
}

function palmiyelerCiz() {
    palmiye.forEach((p, i) => {
        glPushMatrix();
        glTranslatef(p[0], 0, p[1]);
        glRotatef(0.9 * sinf(zaman * 0.9 + i), 0, 0, 1);
        glRotatef(p[3], 0, 1, 0);
        glScalef(p[2], p[2], p[2]);
        glCallList(palmiyeListe);
        glPopMatrix();
    });
}

function kayalarCiz() {
    kaya.forEach((k, i) => {
        const s = k[2];
        renk(0.40, 0.35, 0.33);
        glPushMatrix();
        glTranslatef(k[0], s * 0.35, k[1]);
        glRotatef(i * 47, 0.3, 1, 0.1);
        glScalef(s * 1.2, s * 0.85, s);
        glutSolidIcosahedron();
        glPopMatrix();
        glPushMatrix();
        glTranslatef(k[0] + s, s * 0.12, k[1] + s * 0.5);
        glRotatef(i * 71, 0.2, 1, 0.4);
        glScalef(s * 0.5, s * 0.4, s * 0.45);
        glutSolidIcosahedron();
        glPopMatrix();
    });
}

function egreltilerCiz() {
    srand(5);
    for (let i = 0; i < 34; i++) {
        const t = rastgele(0, 2 * PI), r = rastgele(5, 36), s = rastgele(0.6, 1.2);
        const x = r * cosf(t), z = r * sinf(t);
        if ((x - GX) * (x - GX) + (z - GZ) * (z - GZ) < 16) continue;
        glPushMatrix();
        glTranslatef(x, 0, z);
        glScalef(s, s, s);
        glCallList(egreltiListe);
        glPopMatrix();
    }
}

function lavGoluCiz() {
    const p = 0.5 + 0.5 * sinf(zaman * 2.3);

    glDisable(GL_LIGHTING);
    glBegin(GL_TRIANGLE_FAN);
    glColor3f(1.0, 0.78 + 0.1 * p, 0.25);
    glVertex3f(GX, 0.05, GZ);
    glColor3f(0.92, 0.25 + 0.08 * p, 0.04);
    for (let i = 0; i <= 40; i++) {
        const a = -i * 2 * PI / 40;
        const r = GR * (1 + 0.10 * sinf(a * 3) + 0.06 * sinf(a * 5 + 1));
        glVertex3f(GX + r * cosf(a), 0.05, GZ + r * sinf(a));
    }
    glEnd();

    for (let i = 0; i < 5; i++) {
        const f = (zaman * 0.6 + i * 0.37) % 1.0, b = 0.24 * sinf(PI * f);
        glColor3f(1.0, 0.60, 0.15);
        kure(GX + 1.5 * cosf(i * 2.4), 0.04, GZ + 1.3 * sinf(i * 2.4), b, b, b);
    }
    glEnable(GL_LIGHTING);

    for (let i = 0; i < 18; i++) {
        const a = i * 2 * PI / 18, s = 0.26 + 0.10 * sinf(i * 2.7);
        glColor3f(0.20, 0.16, 0.16);
        glPushMatrix();
        glTranslatef(GX + 2.95 * cosf(a), 0.08, GZ + 2.95 * sinf(a));
        glRotatef(i * 53, 0.4, 1, 0.2);
        glScalef(s * 1.3, s, s);
        glutSolidIcosahedron();
        glPopMatrix();
    }
}

/* ------------------------- Yanardag parcaciklari ------------------------- */

function lavBaslat(p) {
    const a = parcacikRastgele(0, 2 * PI), h = parcacikRastgele(0.5, 4.5);
    p.x = YX; p.y = YBOY; p.z = YZ;
    p.vx = h * cosf(a); p.vz = h * sinf(a);
    p.vy = parcacikRastgele(9, 19);
    p.omur = parcacikRastgele(2, 4.5);
}

function dumanBaslat(p) {
    p.x = YX + parcacikRastgele(-2, 2); p.y = YBOY + 1; p.z = YZ + parcacikRastgele(-2, 2);
    p.vx = parcacikRastgele(-2.2, -0.8); p.vy = parcacikRastgele(2.6, 4.0); p.vz = parcacikRastgele(-0.5, 0.5);
    p.omur = 0;
}

function parcaciklariGuncelle(dt) {
    for (const p of lav) {
        p.vy -= 9 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.omur -= dt;
        if (p.omur <= 0) lavBaslat(p);
    }
    for (const p of duman) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.omur += dt;
        if (p.omur > 9) dumanBaslat(p);
    }
}

function parcaciklariCiz() {
    glDisable(GL_LIGHTING);
    glDisable(GL_FOG);
    lav.forEach((p, i) => {
        const s = 0.18 + 0.09 * (i % 3);
        glColor3f(1.0, sinirla(0.15 + p.omur * 0.16, 0, 0.8), 0.05);
        kure(p.x, p.y, p.z, s, s, s);
    });
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glDepthMask(GL_FALSE);
    for (const p of duman) {
        const t = p.omur / 9, s = 1.6 + 6 * t;
        glColor4f(0.42 - 0.16 * t, 0.22 - 0.02 * t, 0.22 + 0.04 * t, 0.30 * (1 - t));
        kure(p.x, p.y, p.z, s, s * 0.85, s);
    }
    glDepthMask(GL_TRUE);
    glDisable(GL_BLEND);
    glEnable(GL_FOG);
    glEnable(GL_LIGHTING);
}

function pteranodonCiz(yaricap, yukseklik, faz) {
    const a = zaman * 0.28 + faz, kanat = 26 * sinf(zaman * 5 + faz);

    glPushMatrix();
    glTranslatef(yaricap * sinf(a), yukseklik + sinf(zaman + faz), -22 + yaricap * cosf(a));
    glRotatef(a * 180 / PI + 90, 0, 1, 0);
    glRotatef(-14, 0, 0, 1);
    glColor3f(0.42, 0.27, 0.24);
    kure(0, 0, 0, 0.26, 0.24, 0.75);
    kure(0, 0.18, 0.85, 0.15, 0.16, 0.26);
    koni(0, 0.16, 1.0, 90, 0.10, 0.80);
    koni(0, 0.26, 0.80, -65, 0.09, 0.65);
    for (let yon = -1; yon <= 1; yon += 2) {
        const x = yon;
        glPushMatrix();
        glFrontFace(yon > 0 ? GL_CCW : GL_CW);
        glRotatef(yon * kanat, 0, 0, 1);
        glNormal3f(0, 1, 0);
        glColor3f(0.58, 0.36, 0.28);
        glBegin(GL_QUADS);
        glVertex3f(x * 0.1, 0, 0.45);
        glVertex3f(x * 1.5, 0, 0.60);
        glVertex3f(x * 1.5, 0, -0.25);
        glVertex3f(x * 0.1, 0, -0.55);
        glEnd();
        glTranslatef(x * 1.5, 0, 0);
        glRotatef(yon * kanat * 0.8, 0, 0, 1);
        glBegin(GL_TRIANGLES);
        glVertex3f(0, 0, 0.60);
        glVertex3f(x * 2.0, 0, -0.35);
        glVertex3f(0, 0, -0.25);
        glEnd();
        glPopMatrix();
    }
    glFrontFace(GL_CCW);
    glPopMatrix();
}

/* ---------------------------- Isik ve golge ------------------------------ */

function isikAyarla(isik, r, g, b, yansima) {
    glLightfv(isik, GL_AMBIENT, [0, 0, 0, 1]);
    glLightfv(isik, GL_DIFFUSE, [r, g, b, 1]);
    glLightfv(isik, GL_SPECULAR, [r * yansima, g * yansima, b * yansima, 1]);
}

function isiklariGuncelle() {
    const titreme = 0.80 + 0.14 * sinf(zaman * 7) + 0.10 * sinf(zaman * 17.3);
    const titreme2 = 0.88 + 0.12 * sinf(zaman * 4.1);

    isikAyarla(GL_LIGHT0, 1.00, 0.66, 0.36, 1);                  /* gunes */
    glLightfv(GL_LIGHT0, GL_POSITION, gunesYon);

    isikAyarla(GL_LIGHT1, 1.5 * titreme, 0.28 * titreme, 0.08 * titreme, 0.6);   /* yanardag */
    glLightfv(GL_LIGHT1, GL_POSITION, [YX + 6, YBOY + 6, YZ + 14, 1]);
    glLightf(GL_LIGHT1, GL_LINEAR_ATTENUATION, 0.012);

    isikAyarla(GL_LIGHT2, 0.50, 0.43, 0.56, 0.2);                /* gokyuzu */
    glLightfv(GL_LIGHT2, GL_POSITION, [-0.45, 0.65, 0.80, 0]);

    isikAyarla(GL_LIGHT3, 2.6 * titreme2, 1.0 * titreme2, 0.20 * titreme2, 0.5);  /* lav golu */
    glLightfv(GL_LIGHT3, GL_POSITION, [GX, 1.3, GZ, 1]);
    glLightf(GL_LIGHT3, GL_LINEAR_ATTENUATION, 0.12);
    glLightf(GL_LIGHT3, GL_QUADRATIC_ATTENUATION, 0.07);

    for (let i = 0; i < 4; i++) {
        if (isikAcik[i]) glEnable(GL_LIGHT0 + i);
        else glDisable(GL_LIGHT0 + i);
    }
}

function golgeCiz() {
    const m = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.03, 0, 1];
    m[4] = -gunesYon[0] / gunesYon[1];
    m[6] = -gunesYon[2] / gunesYon[1];

    if (!isikAcik[0]) return;
    glDisable(GL_LIGHTING);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glEnable(GL_STENCIL_TEST);
    glStencilFunc(GL_EQUAL, 0, 0xFF);
    glStencilOp(GL_KEEP, GL_KEEP, GL_INCR);
    glDepthMask(GL_FALSE);
    glColor4f(0.06, 0.02, 0.08, 0.50);

    golgeModu = 1;
    glPushMatrix();
    glMultMatrixf(m);
    dinozorCiz();
    kayalarCiz();
    glPopMatrix();
    golgeModu = 0;

    glDepthMask(GL_TRUE);
    glDisable(GL_STENCIL_TEST);
    glDisable(GL_BLEND);
    glEnable(GL_LIGHTING);
}

/* ------------------------------ Cizim ve guncelleme ---------------------- */

function ciz() {
    const kx = dinoX + kameraUzaklik * sinf(RAD(kameraAci));
    const ky = 1.6 + kameraUzaklik * 0.20;
    const kz = dinoZ + kameraUzaklik * cosf(RAD(kameraAci));
    const sarsinti = kukremeSuresi > 0 ? 0.04 * sinf(zaman * 60) : 0;

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT | GL_STENCIL_BUFFER_BIT);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    gluLookAt(kx, ky + sarsinti, kz, dinoX, 2.7 + sarsinti, dinoZ, 0, 1, 0);

    isiklariGuncelle();
    gokyuzuCiz(kx, ky, kz);
    glCallList(dagListe);
    glCallList(zeminListe);
    golgeCiz();

    glPushMatrix();
    glTranslatef(YX, 0, YZ);
    glCallList(yanardagListe);
    glPopMatrix();

    lavGoluCiz();
    kayalarCiz();
    palmiyelerCiz();
    egreltilerCiz();
    pteranodonCiz(16, 13, 0);
    pteranodonCiz(24, 17, 2.4);
    dinozorCiz();
    parcaciklariCiz();
}

function engelVar(x, z) {
    if (x * x + z * z > SINIR * SINIR) return true;
    for (const p of palmiye) {
        const dx = x - p[0], dz = z - p[1];
        if (dx * dx + dz * dz < 1.4 * 1.4) return true;
    }
    for (const k of kaya) {
        const dx = x - k[0], dz = z - k[1], r = k[2] + 1.0;
        if (dx * dx + dz * dz < r * r) return true;
    }
    const dx = x - GX, dz = z - GZ, r = GR + 1.2;
    return dx * dx + dz * dz < r * r;
}

function guncelle(dt) {
    let hiz = 0;
    const donus = yonSol - yonSag;

    zaman += dt;

    if (yonIleri) hiz = kosuyor ? 6.5 : 3.0;
    if (yonGeri) hiz -= 2.0;
    dinoAci += donus * 95 * dt;
    donusMiktari = yaklas(donusMiktari, donus, 5, dt);

    if (hiz !== 0) {
        const nx = dinoX + sinf(RAD(dinoAci)) * hiz * dt;
        const nz = dinoZ + cosf(RAD(dinoAci)) * hiz * dt;
        if (!engelVar(nx, dinoZ)) dinoX = nx;
        if (!engelVar(dinoX, nz)) dinoZ = nz;
    }
    if (hiz === 0 && donus !== 0) hiz = 1.5;
    yurumeMiktari = yaklas(yurumeMiktari, hiz !== 0 ? 1 : 0, 8, dt);
    adimFazi = (adimFazi + hiz * (kosuyor ? 1.25 : 1.6) * dt) % (2 * PI);

    if (dinoY > 0 || ziplamaHizi > 0) {
        dinoY += ziplamaHizi * dt;
        ziplamaHizi -= 16 * dt;
        if (dinoY <= 0) { dinoY = 0; ziplamaHizi = 0; }
    }

    basAci = yaklas(basAci, 50 * ((tus.q ? 1 : 0) - (tus.e ? 1 : 0)), 5, dt);

    if (kukremeSuresi > 0) kukremeSuresi -= dt;
    if (kuyrukSuresi > 0) kuyrukSuresi -= dt;
    if (kolSuresi > 0) kolSuresi -= dt;

    kameraAci += ((tus.d ? 1 : 0) - (tus.a ? 1 : 0)) * 70 * dt;
    kameraUzaklik = sinirla(kameraUzaklik + ((tus.s ? 1 : 0) - (tus.w ? 1 : 0)) * 9 * dt, 6, 24);

    parcaciklariGuncelle(dt);
}

/* ------------------------------ Klavye ----------------------------------- */

function klavye(k) {
    tus[k] = 1;
    switch (k) {
    case ' ': if (kukremeSuresi <= 0) kukremeSuresi = 1.8; break;
    case 'z': if (dinoY <= 0) ziplamaHizi = 7.0; break;
    case 't': kuyrukSuresi = 2.0; break;
    case 'f': kolSuresi = 2.0; break;
    case 'r': kosuyor = kosuyor ? 0 : 1; break;
    case '1': case '2': case '3': case '4':
        isikAcik[k - 1] = isikAcik[k - 1] ? 0 : 1; break;
    }
    durumGuncellendi();
}

function klavyeBirak(k) { tus[k] = 0; }

function yonAyarla(k, basili) {
    if (k === 'yukari') yonIleri = basili;
    else if (k === 'asagi') yonGeri = basili;
    else if (k === 'sol') yonSol = basili;
    else if (k === 'sag') yonSag = basili;
}

/* Sayfa, kosma ve isik durumunu gostermek icin bu fonksiyonu degistirebilir */
let durumGuncellendi = () => {};

function boyutlandir(w, h) {
    if (h === 0) h = 1;
    pencereEn = w;
    pencereBoy = h;
    glViewport(0, 0, w, h);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluPerspective(w < h ? 62 : 48, w / h, 0.5, 450.0);
    glMatrixMode(GL_MODELVIEW);
}

function listeOlustur(f) {
    const l = glGenLists(1);
    glNewList(l, GL_COMPILE);
    f();
    glEndList();
    return l;
}

function baslat() {
    glClearColor(0.86, 0.49, 0.32, 1);
    glClearStencil(0);
    glShadeModel(GL_SMOOTH);
    glEnable(GL_DEPTH_TEST);
    glEnable(GL_NORMALIZE);
    glEnable(GL_LIGHTING);
    glLightModelfv(GL_LIGHT_MODEL_AMBIENT, [0.24, 0.19, 0.24, 1]);
    glLightModeli(GL_LIGHT_MODEL_TWO_SIDE, GL_TRUE);
    glColorMaterial(GL_FRONT_AND_BACK, GL_AMBIENT_AND_DIFFUSE);
    glEnable(GL_COLOR_MATERIAL);
    parlaklik(0, 1);

    glEnable(GL_FOG);
    glFogi(GL_FOG_MODE, GL_LINEAR);
    glFogfv(GL_FOG_COLOR, [0.86, 0.49, 0.32, 1]);
    glFogf(GL_FOG_START, 35);
    glFogf(GL_FOG_END, 190);

    quad = gluNewQuadric();
    gluQuadricNormals(quad, GLU_SMOOTH);

    zeminListe = listeOlustur(zeminOlustur);
    yanardagListe = listeOlustur(yanardagOlustur);
    palmiyeListe = listeOlustur(palmiyeOlustur);
    egreltiListe = listeOlustur(egreltiOlustur);
    dagListe = listeOlustur(daglarOlustur);

    for (let i = 0; i < LAV_SAYISI; i++) { const p = {}; lavBaslat(p); lav.push(p); }
    for (let i = 0; i < DUMAN_SAYISI; i++) {
        const p = {};
        dumanBaslat(p);
        p.omur = 9 * i / DUMAN_SAYISI;
        p.x += p.vx * p.omur; p.y += p.vy * p.omur; p.z += p.vz * p.omur;
        duman.push(p);
    }
    for (let i = 0; i < 180; i++) parcaciklariGuncelle(0.016);
}
