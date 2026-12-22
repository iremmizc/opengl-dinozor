/*
 * 3B DINOZOR (T-REX) SAHNESI  -  C / OpenGL / GLUT
 *
 * Model    : kure, kup, silindir, koni ve cizgilerden olusan T-Rex
 * Animasyon: bacak, kuyruk, cene, bas ve kollar birbirinden bagimsiz hareket eder
 * Arka plan: gun batimi, yanardag, daglar, palmiyeler, kayalar, lav golu
 * Isiklar  : LIGHT0 gunes, LIGHT1 yanardag, LIGHT2 gokyuzu, LIGHT3 lav golu
 *
 * TUSLAR
 *   Yon tuslari : yuru / don          R : kosma ac-kapat
 *   Bosluk      : kukre               Z : zipla
 *   Q / E       : basi cevir          T : kuyruk salla
 *   F           : kollari salla       A / D : kamerayi dondur
 *   W / S       : kamera yakin/uzak   1-4 : isiklari ac-kapat
 *   H           : yardim yazisi       ESC : cikis
 */

#include <GL/glut.h>
#include <stdlib.h>
#include <math.h>
#include <ctype.h>

#define PI 3.14159265f
#define RAD(d) ((d) * PI / 180.0f)

#define SINIR 40.0f          /* dinozorun gezebilecegi alanin yaricapi */
#define LAV_SAYISI 70
#define DUMAN_SAYISI 26

/* Yanardagin yeri ve olculeri */
#define YX (-7.0f)
#define YZ (-88.0f)
#define YBOY 30.0f

/* Lav golunun yeri */
#define GX 8.0f
#define GZ (-5.0f)
#define GR 2.6f

/* ---------------------------- Durum degiskenleri ------------------------- */

/* Dinozor */
float dinoX = 0, dinoY = 0, dinoZ = 0;
float dinoAci = 62;          /* baktigi yon (derece) */
float ziplamaHizi = 0;
float adimFazi = 0;          /* yurume dongusu */
float yurumeMiktari = 0;     /* 0: duruyor, 1: yuruyor */
float donusMiktari = 0;      /* -1..1, kuyruk donuse gore kivrilir */
float basAci = 0;            /* basin saga sola donusu */
float kukremeSuresi = 0, kuyrukSuresi = 0, kolSuresi = 0;
int kosuyor = 0;

/* Kamera */
float kameraAci = -8, kameraUzaklik = 11.5f;

/* Genel */
float zaman = 0;
int oncekiMs = 0;
int pencereEn = 1100, pencereBoy = 650;
int isikAcik[4] = { 1, 1, 1, 1 };
int yardimAcik = 1;
int golgeModu = 0;           /* 1 iken renkler degismez, sadece golge cizilir */

/* Basili tutulan tuslar */
int tus[256];
int yonIleri = 0, yonGeri = 0, yonSol = 0, yonSag = 0;

GLUquadric *quad;
GLuint zeminListe, yanardagListe, palmiyeListe, egreltiListe, dagListe;

/* Gunesin yonu: golgeler de buna gore duser */
GLfloat gunesYon[4] = { 0.50f, 0.62f, -0.60f, 0.0f };

typedef struct { float x, y, z, vx, vy, vz, omur; } Parca;
Parca lav[LAV_SAYISI];
Parca duman[DUMAN_SAYISI];

/* x, z, boy, donme */
float palmiye[][4] = {
    { -7.5f, -8.0f, 1.15f, 20 }, { -11.0f, -4.0f, 0.90f, 140 },
    { 14.0f, -12.0f, 1.25f, 200 }, { 18.0f, -3.0f, 1.00f, 70 },
    { -17.0f, -15.0f, 1.30f, 300 }, { 5.0f, -24.0f, 1.10f, 10 },
    { -22.0f, 6.0f, 1.10f, 250 }, { 23.0f, 12.0f, 1.20f, 110 },
    { -9.0f, 19.0f, 1.00f, 60 }, { 10.0f, 23.0f, 1.20f, 170 },
    { 27.0f, -22.0f, 1.20f, 320 }, { -29.0f, -8.0f, 1.00f, 90 }
};
#define PALMIYE_SAYISI ((int)(sizeof(palmiye) / sizeof(palmiye[0])))

/* x, z, boyut */
float kaya[][3] = {
    { -5.0f, -13.0f, 1.3f }, { 11.5f, -8.0f, 0.9f }, { -13.0f, 3.0f, 1.1f },
    { 4.5f, -9.0f, 0.6f }, { 16.0f, 6.0f, 1.5f }, { -6.0f, 12.0f, 0.9f },
    { -24.0f, -20.0f, 2.2f }, { 22.0f, -14.0f, 1.8f }, { 0.0f, 28.0f, 1.6f }
};
#define KAYA_SAYISI ((int)(sizeof(kaya) / sizeof(kaya[0])))

/* ---------------------------- Yardimci fonksiyonlar ---------------------- */

float rastgele(float a, float b)
{
    return a + (b - a) * (float)rand() / (float)RAND_MAX;
}

float sinirla(float v, float a, float b)
{
    return v < a ? a : (v > b ? b : v);
}

/* v degerini hedefe yumusakca yaklastirir */
float yaklas(float v, float hedef, float hiz, float dt)
{
    return v + (hedef - v) * sinirla(hiz * dt, 0, 1);
}

void renk(float r, float g, float b)
{
    if (!golgeModu)
        glColor3f(r, g, b);
}

void parlaklik(float yansima, float keskinlik)
{
    GLfloat s[4];
    s[0] = s[1] = s[2] = yansima;
    s[3] = 1;
    glMaterialfv(GL_FRONT_AND_BACK, GL_SPECULAR, s);
    glMaterialf(GL_FRONT_AND_BACK, GL_SHININESS, keskinlik);
}

/* Kendi kendine isildayan yuzeyler (lav, goz) icin */
void isima(float r, float g, float b)
{
    GLfloat e[4];
    e[0] = r; e[1] = g; e[2] = b; e[3] = 1;
    glMaterialfv(GL_FRONT_AND_BACK, GL_EMISSION, e);
}

/* Merkezi ve yaricaplari verilen elipsoit (olceklenmis kure) */
void kure(float x, float y, float z, float rx, float ry, float rz)
{
    glPushMatrix();
    glTranslatef(x, y, z);
    glScalef(rx, ry, rz);
    glutSolidSphere(1.0, 24, 18);
    glPopMatrix();
}

void kup(float x, float y, float z, float en, float boy, float derinlik)
{
    glPushMatrix();
    glTranslatef(x, y, z);
    glScalef(en, boy, derinlik);
    glutSolidCube(1.0);
    glPopMatrix();
}

/* +z yonunde uzanan, uclari farkli kalinlikta silindir */
void silindir(float r1, float r2, float boy)
{
    gluCylinder(quad, r1, r2, boy, 18, 3);
}

/* Orijinden asagi (-y) inen uzuv parcasi; ucuna gecer */
void uzuv(float r1, float r2, float boy)
{
    glutSolidSphere(r1, 16, 12);
    glPushMatrix();
    glRotatef(90, 1, 0, 0);
    silindir(r1, r2, boy);
    glPopMatrix();
    glTranslatef(0, -boy, 0);
}

/* Yukari bakan koni: dis, pence ve sirt dikeni */
void koni(float x, float y, float z, float egim, float r, float boy)
{
    glPushMatrix();
    glTranslatef(x, y, z);
    glRotatef(-90 + egim, 1, 0, 0);
    glutSolidCone(r, boy, 10, 3);
    glPopMatrix();
}

/* --------------------------------- DINOZOR ------------------------------- */

void deriRengi(void)  { renk(0.30f, 0.52f, 0.20f); }
void karinRengi(void) { renk(0.78f, 0.72f, 0.44f); }
void desenRengi(void) { renk(0.16f, 0.32f, 0.13f); }
void dikenRengi(void) { renk(0.80f, 0.33f, 0.12f); }
void penceRengi(void) { renk(0.93f, 0.89f, 0.76f); }

/* Bacak olculeri */
#define UYLUK 1.10f
#define BALDIR 1.00f
#define BILEK 0.60f
#define TABAN 0.13f

/* Yurume fazina gore bacagin uc ekleminin mutlak acilarini hesaplar */
void bacakAcilari(float faz, float *a, float *b, float *c)
{
    float kalkis = cosf(faz) > 0 ? cosf(faz) * yurumeMiktari : 0;
    float genlik = kosuyor ? 31.0f : 24.0f;
    float havada = dinoY > 0.01f ? 1.0f : 0.0f;

    *a = -35 - genlik * sinf(faz) * yurumeMiktari - 18 * havada;
    *b = *a + 65 + 34 * kalkis + 20 * havada;
    *c = *b - 50 - 14 * kalkis;
}

float bacakBoyu(float faz)
{
    float a, b, c;
    bacakAcilari(faz, &a, &b, &c);
    return UYLUK * cosf(RAD(a)) + BALDIR * cosf(RAD(b)) + BILEK * cosf(RAD(c)) + TABAN;
}

/* yon: -1 sag, +1 sol bacak */
void bacakCiz(float yon, float faz)
{
    float a, b, c;
    int i;
    bacakAcilari(faz, &a, &b, &c);

    glPushMatrix();
    glTranslatef(yon * 0.60f, 0, 0);
    deriRengi();

    /* Uyluk */
    glRotatef(a, 1, 0, 0);
    kure(0, -0.35f, 0, 0.40f, 0.75f, 0.52f);
    desenRengi();
    kure(yon * 0.30f, -0.22f, 0.02f, 0.13f, 0.25f, 0.13f);
    deriRengi();
    glTranslatef(0, -UYLUK, 0);

    /* Baldir */
    glRotatef(b - a, 1, 0, 0);
    kure(0, -0.28f, -0.05f, 0.23f, 0.42f, 0.27f);
    uzuv(0.24f, 0.14f, BALDIR);

    /* Bilek */
    glRotatef(c - b, 1, 0, 0);
    uzuv(0.15f, 0.14f, BILEK);

    /* Ayak: yere paralel kalir */
    glRotatef(-c, 1, 0, 0);
    kure(0, 0, 0.08f, 0.24f, TABAN, 0.30f);
    for (i = -1; i <= 1; i++) {
        glPushMatrix();
        glRotatef(i * 24.0f, 0, 1, 0);
        deriRengi();
        kure(0, -0.02f, 0.38f, 0.10f, 0.10f, 0.27f);
        penceRengi();
        koni(0, -0.03f, 0.58f, 95, 0.065f, 0.24f);
        glPopMatrix();
    }
    glPopMatrix();
}

void kolCiz(float yon)
{
    float sallanma = 7 * sinf(zaman * 2.2f + yon);
    float dirsek = -75 + 8 * sinf(zaman * 2.7f);
    int i;

    if (kolSuresi > 0) {                     /* F: kollari salla */
        sallanma = -45 + 40 * sinf(zaman * 13 + yon * 1.2f);
        dirsek = -45 + 25 * sinf(zaman * 13);
    }
    if (kukremeSuresi > 0)
        sallanma -= 30;

    glPushMatrix();
    glTranslatef(yon * 0.52f, -0.22f, 1.45f);
    glRotatef(yon * 14, 0, 0, 1);
    glRotatef(sallanma + 12, 1, 0, 0);
    deriRengi();
    uzuv(0.15f, 0.10f, 0.42f);
    glRotatef(dirsek, 1, 0, 0);
    uzuv(0.105f, 0.075f, 0.36f);
    glutSolidSphere(0.10, 12, 10);
    penceRengi();
    for (i = -1; i <= 1; i += 2)
        koni(i * 0.05f, -0.05f, 0, 180, 0.04f, 0.20f);
    glPopMatrix();
}

/* Her boguma ayri aci verilir, boylece kuyruk dalga gibi kivrilir */
void kuyrukCiz(void)
{
    int i;
    const int n = 9;
    const float boy = 0.50f;
    float genlik = 3.0f + 3.0f * yurumeMiktari;
    float hiz = 1.8f + 2.5f * yurumeMiktari;
    float r = 0.60f;

    if (kuyrukSuresi > 0) {                  /* T: kuyruk salla */
        genlik = 15;
        hiz = 8;
    }

    glPushMatrix();
    glTranslatef(0, 0.10f, -0.55f);
    glRotatef(180, 0, 1, 0);
    for (i = 0; i < n; i++) {
        float r2 = 0.60f * (1 - (i + 1) / (float)(n + 0.4f));
        glRotatef(genlik * sinf(zaman * hiz - i * 0.55f) - donusMiktari * 5, 0, 1, 0);
        glRotatef(i < 4 ? 4.0f : -5.0f, 1, 0, 0);
        deriRengi();
        glutSolidSphere(r, 20, 14);
        silindir(r, r2, boy);
        desenRengi();
        kure(0, r * 0.62f, boy * 0.5f, r * 0.62f, r * 0.36f, 0.13f);
        dikenRengi();
        koni(0, r * 0.86f, boy * 0.5f, 18, 0.10f * (1 - i * 0.06f), 0.36f - i * 0.025f);
        glTranslatef(0, 0, boy);
        r = r2;
    }
    deriRengi();
    glutSolidSphere(r, 12, 10);
    glPopMatrix();
}

void basCiz(void)
{
    float agiz = 5 + 3 * sinf(zaman * 1.6f);
    float kalkma = 2 * sinf(zaman * 1.6f);
    int i, yon;

    if (kukremeSuresi > 0) {                 /* Bosluk: kukre */
        float k = sinf(PI * sinirla(kukremeSuresi / 1.8f, 0, 1));
        agiz = 5 + 36 * k + 3 * sinf(zaman * 45) * k;
        kalkma = -22 * k;
    }

    glPushMatrix();
    glTranslatef(0, 1.42f, 2.15f);
    glRotatef(basAci, 0, 1, 0);
    glRotatef(kalkma + 4, 1, 0, 0);

    /* Kafatasi ve burun */
    deriRengi();
    kure(0, 0.06f, 0.15f, 0.42f, 0.42f, 0.56f);
    kure(0, 0.05f, 0.72f, 0.31f, 0.26f, 0.62f);
    kup(0, -0.06f, 0.70f, 0.50f, 0.16f, 0.80f);
    desenRengi();
    kure(0, 0.25f, 0.62f, 0.15f, 0.10f, 0.42f);
    renk(0.05f, 0.05f, 0.05f);
    kure(0.12f, 0.16f, 1.24f, 0.035f, 0.03f, 0.04f);
    kure(-0.12f, 0.16f, 1.24f, 0.035f, 0.03f, 0.04f);

    /* Gozler ve kaslar */
    for (yon = -1; yon <= 1; yon += 2) {
        if (!golgeModu) isima(0.35f, 0.25f, 0.0f);
        renk(1.0f, 0.80f, 0.10f);
        kure(yon * 0.33f, 0.22f, 0.38f, 0.10f, 0.11f, 0.11f);
        if (!golgeModu) isima(0, 0, 0);
        renk(0.02f, 0.02f, 0.02f);
        kure(yon * 0.405f, 0.22f, 0.42f, 0.035f, 0.085f, 0.04f);
        desenRengi();
        kure(yon * 0.32f, 0.35f, 0.36f, 0.12f, 0.06f, 0.20f);
    }

    /* Ust disler */
    penceRengi();
    for (yon = -1; yon <= 1; yon += 2)
        for (i = 0; i < 6; i++)
            koni(yon * 0.215f, -0.12f, 0.42f + i * 0.125f, 180, 0.038f,
                 (i % 2) ? 0.13f : 0.18f);
    koni(0.08f, -0.10f, 1.14f, 180, 0.035f, 0.15f);
    koni(-0.08f, -0.10f, 1.14f, 180, 0.035f, 0.15f);

    /* Alt cene: ayri bir eklem etrafinda acilir */
    glPushMatrix();
    glTranslatef(0, -0.17f, 0.08f);
    glRotatef(agiz, 1, 0, 0);
    deriRengi();
    kure(0, -0.06f, 0.08f, 0.34f, 0.17f, 0.26f);
    kure(0, -0.10f, 0.55f, 0.26f, 0.12f, 0.58f);
    renk(0.62f, 0.10f, 0.12f);
    kup(0, 0.00f, 0.52f, 0.36f, 0.05f, 0.72f);
    renk(0.90f, 0.35f, 0.38f);               /* dil */
    kure(0, 0.04f, 0.55f, 0.11f, 0.04f, 0.36f);
    penceRengi();
    for (yon = -1; yon <= 1; yon += 2)
        for (i = 0; i < 5; i++)
            koni(yon * 0.175f, 0.0f, 0.42f + i * 0.12f, 0, 0.032f, 0.12f);
    glPopMatrix();

    glPopMatrix();
}

void govdeCiz(void)
{
    float nefes = 1 + 0.015f * sinf(zaman * 1.6f);
    int i, yon;

    deriRengi();
    kure(0, 0.10f, -0.15f, 0.74f, 0.78f, 0.95f);                    /* kalca */
    kure(0, 0.10f, 0.80f, 0.72f * nefes, 0.78f * nefes, 1.05f);     /* gogus */
    karinRengi();
    kure(0, -0.10f, 0.62f, 0.60f * nefes, 0.66f * nefes, 1.20f);    /* karin */

    /* Boyun */
    deriRengi();
    kure(0, 0.55f, 1.50f, 0.47f, 0.55f, 0.50f);
    kure(0, 0.92f, 1.76f, 0.40f, 0.48f, 0.42f);
    kure(0, 1.25f, 1.98f, 0.36f, 0.40f, 0.40f);
    karinRengi();
    kure(0, 0.55f, 1.68f, 0.34f, 0.50f, 0.40f);
    kure(0, 0.95f, 1.94f, 0.28f, 0.42f, 0.32f);

    /* Yan taraflardaki koyu desenler */
    desenRengi();
    for (yon = -1; yon <= 1; yon += 2)
        for (i = 0; i < 4; i++)
            kure(yon * (0.55f - 0.02f * i), 0.46f, -0.45f + i * 0.48f, 0.12f, 0.26f, 0.10f);

    /* Sirt dikenleri */
    dikenRengi();
    for (i = 0; i < 5; i++)
        koni(0, 0.80f, -0.45f + i * 0.40f, 12, 0.12f, 0.42f);
    koni(0, 0.98f, 1.38f, 30, 0.11f, 0.38f);
    koni(0, 1.30f, 1.58f, 35, 0.10f, 0.34f);
    koni(0, 1.58f, 1.82f, 30, 0.09f, 0.30f);
}

void dinozorCiz(void)
{
    /* Govde yuksekligi yere basan ayaga gore ayarlanir */
    float solBoy = bacakBoyu(adimFazi);
    float sagBoy = bacakBoyu(adimFazi + PI);
    float kalca = solBoy > sagBoy ? solBoy : sagBoy;

    parlaklik(0.22f, 24);
    glPushMatrix();
    glTranslatef(dinoX, dinoY + kalca, dinoZ);
    glRotatef(dinoAci, 0, 1, 0);

    bacakCiz(1, adimFazi);
    bacakCiz(-1, adimFazi + PI);

    glPushMatrix();
    glRotatef(2.5f * sinf(adimFazi) * yurumeMiktari, 0, 0, 1);
    glRotatef((kosuyor ? 7.0f : 2.0f) * yurumeMiktari, 1, 0, 0);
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

/* Kamerayi saran, ufuktan tepeye renk degistiren gokyuzu kubbesi */
void gokyuzuCiz(float kx, float ky, float kz)
{
    static const float ton[6][4] = {     /* yukseklik acisi, r, g, b */
        { -12, 0.88f, 0.50f, 0.30f }, { 2, 0.98f, 0.60f, 0.30f },
        { 12, 0.90f, 0.40f, 0.32f }, { 28, 0.52f, 0.24f, 0.42f },
        { 52, 0.22f, 0.13f, 0.36f }, { 90, 0.07f, 0.06f, 0.20f }
    };
    const float R = 300;
    float yatay = atan2f(gunesYon[0], gunesYon[2]);
    int i, j;

    glDisable(GL_LIGHTING);
    glDisable(GL_FOG);
    glDepthMask(GL_FALSE);
    glPushMatrix();
    glTranslatef(kx, ky, kz);

    for (i = 0; i < 5; i++) {
        glBegin(GL_QUAD_STRIP);
        for (j = 0; j <= 36; j++) {
            float t = j * 2 * PI / 36;
            int k;
            for (k = 1; k >= 0; k--) {
                float e = RAD(ton[i + k][0]);
                glColor3f(ton[i + k][1], ton[i + k][2], ton[i + k][3]);
                glVertex3f(R * cosf(e) * sinf(t), R * sinf(e), R * cosf(e) * cosf(t));
            }
        }
        glEnd();
    }

    /* Yildizlar */
    srand(7);
    glPointSize(1.6f);
    glBegin(GL_POINTS);
    for (i = 0; i < 220; i++) {
        float t = rastgele(0, 2 * PI), e = RAD(rastgele(26, 88));
        float p = sinirla((e - RAD(22)) * 1.3f, 0, 0.9f);
        glColor3f(0.35f + p * 0.6f, 0.25f + p * 0.65f, 0.40f + p * 0.5f);
        glVertex3f(290 * cosf(e) * sinf(t), 290 * sinf(e), 290 * cosf(e) * cosf(t));
    }
    glEnd();

    /* Gunes: ic ice saydam daireler isima etkisi verir */
    glRotatef(yatay * 180 / PI, 0, 1, 0);
    glRotatef(-9, 1, 0, 0);
    glTranslatef(0, 0, 280);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE);
    glBegin(GL_TRIANGLE_FAN);
    glColor4f(1.0f, 0.55f, 0.20f, 0.55f);
    glVertex3f(0, 0, 0);
    glColor4f(1.0f, 0.40f, 0.15f, 0.0f);
    for (i = 0; i <= 40; i++)
        glVertex3f(75 * cosf(i * PI / 20), 75 * sinf(i * PI / 20), 0);
    glEnd();
    glDisable(GL_BLEND);
    glColor3f(1.0f, 0.90f, 0.62f);
    glBegin(GL_TRIANGLE_FAN);
    glVertex3f(0, 0, -1);
    for (i = 0; i <= 40; i++)
        glVertex3f(17 * cosf(i * PI / 20), 17 * sinf(i * PI / 20), -1);
    glEnd();

    glPopMatrix();
    glDepthMask(GL_TRUE);
    glEnable(GL_FOG);
    glEnable(GL_LIGHTING);
}

/* Zemin merkezde sik, uzakta seyrek karelerden olusur (isik duzgun dagilsin) */
float zeminKonum(int i, int n)
{
    float u = 2.0f * i / n - 1;
    float v = 170 * powf(fabsf(u), 1.8f);
    return u < 0 ? -v : v;
}

void zeminRengi(float x, float z)
{
    float g = 0.5f + 0.25f * sinf(x * 0.55f + sinf(z * 0.4f) * 1.7f)
                   + 0.25f * sinf(z * 0.75f + cosf(x * 0.31f) * 2.1f);
    float uzak = sqrtf((x - GX) * (x - GX) + (z - GZ) * (z - GZ));
    float yanik = sinirla((uzak - GR) / 2.5f, 0.25f, 1);   /* gol cevresi koyu */
    glColor3f((0.46f + 0.14f * g) * yanik, (0.38f + 0.08f * g) * yanik,
              (0.22f + 0.04f * g) * yanik);
}

void zeminOlustur(void)
{
    const int n = 110;
    int i, j;
    glNormal3f(0, 1, 0);
    for (i = 0; i < n; i++) {
        float x1 = zeminKonum(i, n), x2 = zeminKonum(i + 1, n);
        glBegin(GL_QUAD_STRIP);
        for (j = 0; j <= n; j++) {
            float z = zeminKonum(j, n);
            zeminRengi(x2, z); glVertex3f(x2, 0, z);
            zeminRengi(x1, z); glVertex3f(x1, 0, z);
        }
        glEnd();
    }

    /* Cizgilerden olusan kuru otlar */
    srand(21);
    glLineWidth(1.5f);
    glBegin(GL_LINES);
    for (i = 0; i < 420; i++) {
        float t = rastgele(0, 2 * PI), r = rastgele(3, 42);
        float x = r * cosf(t), z = r * sinf(t);
        if ((x - GX) * (x - GX) + (z - GZ) * (z - GZ) < 14)
            continue;
        for (j = -2; j <= 2; j++) {
            glColor3f(0.34f, 0.38f, 0.12f);
            glVertex3f(x + j * 0.04f, 0, z);
            glColor3f(0.66f, 0.62f, 0.24f);
            glVertex3f(x + j * 0.13f, rastgele(0.25f, 0.5f), z + rastgele(-0.1f, 0.1f));
        }
    }
    glEnd();
}

/* Yanardag yuzeyi: t = 0 etek, t = 1 krater; a = cevre acisi */
void yanardagNokta(float t, float a, float disari, float *p)
{
    float r = 4.5f + 33 * powf(1 - t, 1.7f);
    r *= 1 + (0.07f * sinf(a * 7) + 0.05f * sinf(a * 13 + 1 + t * 4)) * (1 - 0.5f * t);
    r += disari;
    p[0] = r * sinf(a);
    p[1] = YBOY * t - 0.2f + 0.7f * t * sinf(a * 5);
    p[2] = r * cosf(a);
}

void yanardagVertex(float t, float a, float disari)
{
    float p[3], q[3], s[3], u[3], v[3];
    int i;
    yanardagNokta(t, a, disari, p);
    yanardagNokta(t + 0.02f > 1 ? t : t + 0.02f, a, disari, q);
    if (t + 0.02f > 1)
        yanardagNokta(t - 0.02f, a, disari, p);
    yanardagNokta(t, a + 0.03f, disari, s);
    for (i = 0; i < 3; i++)
        u[i] = q[i] - p[i];
    yanardagNokta(t, a, disari, p);
    for (i = 0; i < 3; i++)
        v[i] = s[i] - p[i];
    /* Normal = cevre teget x egim teget */
    glNormal3f(v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2],
               v[0] * u[1] - v[1] * u[0]);
    glVertex3fv(p);
}

void yanardagOlustur(void)
{
    static const float akinti[4] = { -0.75f, -0.12f, 0.42f, 1.10f };
    static const float uzunluk[4] = { 0.45f, 0.12f, 0.38f, 0.30f };
    const int dilim = 72, kat = 20;
    int i, j, k;

    for (i = 0; i < kat; i++) {
        glBegin(GL_QUAD_STRIP);
        for (j = 0; j <= dilim; j++) {
            float a = j * 2 * PI / dilim;
            for (k = 1; k >= 0; k--) {
                float t = (i + k) / (float)kat;
                glColor3f(0.36f - 0.16f * t, 0.25f - 0.12f * t, 0.22f - 0.09f * t);
                yanardagVertex(t, a, 0);
            }
        }
        glEnd();
    }

    /* Krater lavi ve yamactan akan lavlar */
    glDisable(GL_LIGHTING);
    glColor3f(1.0f, 0.55f, 0.10f);
    glBegin(GL_TRIANGLE_FAN);
    glVertex3f(0, YBOY + 0.3f, 0);
    for (j = 0; j <= dilim; j++) {
        float p[3];
        yanardagNokta(1, j * 2 * PI / dilim, 0, p);
        glVertex3f(p[0], p[1], p[2]);
    }
    glEnd();
    for (k = 0; k < 4; k++) {
        glBegin(GL_QUAD_STRIP);
        for (i = 0; i <= 50; i++) {
            float s = i / 50.0f;                         /* 0 krater, 1 akintinin ucu */
            float t = 1 - s * (1 - uzunluk[k]);
            float a = akinti[k] + 0.07f * sinf(s * 9 + k);
            float en = (0.17f - 0.13f * s) * (1 - 0.3f * sinf(s * 20) * s);
            float p[3];
            glColor3f(1.0f - 0.25f * s, 0.52f - 0.40f * s, 0.10f - 0.06f * s);
            yanardagNokta(t, a - en, 0.60f, p);
            glVertex3fv(p);
            yanardagNokta(t, a + en, 0.60f, p);
            glVertex3fv(p);
        }
        glEnd();
    }
    glEnable(GL_LIGHTING);
}

/* Ufuktaki dag siluetleri */
void daglarOlustur(void)
{
    int i, kat;
    glDisable(GL_LIGHTING);
    glDisable(GL_FOG);
    for (kat = 0; kat < 2; kat++) {
        float R = 165.0f - kat * 14;
        glBegin(GL_QUAD_STRIP);
        for (i = 0; i <= 180; i++) {
            float a = i * 2 * PI / 180;
            float h = 11 - kat * 4 + 4 * sinf(a * 9 + kat * 2) + 2.5f * sinf(a * 23 + kat)
                    + 1.3f * sinf(a * 41);
            if (kat == 0) glColor3f(0.58f, 0.30f, 0.32f);
            else          glColor3f(0.44f, 0.23f, 0.27f);
            glVertex3f(R * sinf(a), h, R * cosf(a));
            glColor3f(0.80f, 0.46f, 0.32f);
            glVertex3f(R * sinf(a), -2, R * cosf(a));
        }
        glEnd();
    }
    glEnable(GL_FOG);
    glEnable(GL_LIGHTING);
}

/* Ucu asagi sarkan yaprak; +z yonunde uzanir */
void yaprak(float boy, float en, float kalkis, float sarkma)
{
    int i, yon;
    for (yon = -1; yon <= 1; yon += 2) {
        glFrontFace(yon > 0 ? GL_CW : GL_CCW);       /* on yuz yukari baksin */
        glBegin(GL_QUAD_STRIP);
        for (i = 0; i <= 10; i++) {
            float s = i / 10.0f;
            float z = boy * s, y = kalkis * s - sarkma * s * s;
            float g = en * sinf(PI * (0.12f + 0.88f * s)) * ((i % 2) ? 1.0f : 0.72f);
            glNormal3f(yon * 0.45f, 0.85f, 0.2f * s);
            if (!golgeModu) glColor3f(0.14f, 0.36f + 0.12f * s, 0.12f);
            glVertex3f(0, y, z);
            glVertex3f(yon * g, y - g * 0.45f, z + g * 0.3f);
        }
        glEnd();
    }
    glFrontFace(GL_CCW);
}

void palmiyeOlustur(void)
{
    int i;
    glPushMatrix();
    for (i = 0; i < 8; i++) {                /* Govde: ust uste silindirler */
        float r = 0.30f - i * 0.018f;
        glColor3f((i % 2) ? 0.42f : 0.34f, (i % 2) ? 0.28f : 0.22f, 0.15f);
        glPushMatrix();
        glRotatef(-90, 1, 0, 0);
        silindir(r, r * 1.12f, 0.62f);
        glPopMatrix();
        glTranslatef(0, 0.60f, 0);
        glRotatef(2.2f, 0, 0, 1);
    }
    for (i = 0; i < 11; i++) {
        glPushMatrix();
        glRotatef(i * 360.0f / 11, 0, 1, 0);
        yaprak(2.7f, 0.34f, (i % 2) ? 1.5f : 0.8f, (i % 2) ? 2.5f : 2.4f);
        glPopMatrix();
    }
    glColor3f(0.32f, 0.18f, 0.08f);          /* Hindistan cevizleri */
    for (i = 0; i < 3; i++)
        kure(0.24f * cosf(i * 2.1f), -0.12f, 0.24f * sinf(i * 2.1f), 0.16f, 0.18f, 0.16f);
    glPopMatrix();
}

void egreltiOlustur(void)
{
    int i;
    for (i = 0; i < 9; i++) {
        glPushMatrix();
        glRotatef(i * 40.0f, 0, 1, 0);
        yaprak(1.0f, 0.13f, 1.3f, 1.2f);
        glPopMatrix();
    }
}

void palmiyelerCiz(void)
{
    int i;
    for (i = 0; i < PALMIYE_SAYISI; i++) {
        glPushMatrix();
        glTranslatef(palmiye[i][0], 0, palmiye[i][1]);
        glRotatef(0.9f * sinf(zaman * 0.9f + i), 0, 0, 1);   /* ruzgar */
        glRotatef(palmiye[i][3], 0, 1, 0);
        glScalef(palmiye[i][2], palmiye[i][2], palmiye[i][2]);
        glCallList(palmiyeListe);
        glPopMatrix();
    }
}

void kayalarCiz(void)
{
    int i;
    for (i = 0; i < KAYA_SAYISI; i++) {
        float s = kaya[i][2];
        renk(0.40f, 0.35f, 0.33f);
        glPushMatrix();
        glTranslatef(kaya[i][0], s * 0.35f, kaya[i][1]);
        glRotatef(i * 47.0f, 0.3f, 1, 0.1f);
        glScalef(s * 1.2f, s * 0.85f, s);
        glutSolidIcosahedron();
        glPopMatrix();
        glPushMatrix();
        glTranslatef(kaya[i][0] + s, s * 0.12f, kaya[i][1] + s * 0.5f);
        glRotatef(i * 71.0f, 0.2f, 1, 0.4f);
        glScalef(s * 0.5f, s * 0.4f, s * 0.45f);
        glutSolidIcosahedron();
        glPopMatrix();
    }
}

void egreltilerCiz(void)
{
    int i;
    srand(5);
    for (i = 0; i < 34; i++) {
        float t = rastgele(0, 2 * PI), r = rastgele(5, 36), s = rastgele(0.6f, 1.2f);
        float x = r * cosf(t), z = r * sinf(t);
        if ((x - GX) * (x - GX) + (z - GZ) * (z - GZ) < 16)
            continue;
        glPushMatrix();
        glTranslatef(x, 0, z);
        glScalef(s, s, s);
        glCallList(egreltiListe);
        glPopMatrix();
    }
}

void lavGoluCiz(void)
{
    float p = 0.5f + 0.5f * sinf(zaman * 2.3f);
    int i;

    glDisable(GL_LIGHTING);
    glBegin(GL_TRIANGLE_FAN);
    glColor3f(1.0f, 0.78f + 0.1f * p, 0.25f);
    glVertex3f(GX, 0.05f, GZ);
    glColor3f(0.92f, 0.25f + 0.08f * p, 0.04f);
    for (i = 0; i <= 40; i++) {
        float a = -i * 2 * PI / 40;
        float r = GR * (1 + 0.10f * sinf(a * 3) + 0.06f * sinf(a * 5 + 1));
        glVertex3f(GX + r * cosf(a), 0.05f, GZ + r * sinf(a));
    }
    glEnd();

    for (i = 0; i < 5; i++) {                /* kabarciklar */
        float f = fmodf(zaman * 0.6f + i * 0.37f, 1.0f);
        float b = 0.24f * sinf(PI * f);
        glColor3f(1.0f, 0.60f, 0.15f);
        kure(GX + 1.5f * cosf(i * 2.4f), 0.04f, GZ + 1.3f * sinf(i * 2.4f), b, b, b);
    }
    glEnable(GL_LIGHTING);

    for (i = 0; i < 18; i++) {               /* kiyidaki taslar */
        float a = i * 2 * PI / 18;
        float s = 0.26f + 0.10f * sinf(i * 2.7f);
        glColor3f(0.20f, 0.16f, 0.16f);
        glPushMatrix();
        glTranslatef(GX + 2.95f * cosf(a), 0.08f, GZ + 2.95f * sinf(a));
        glRotatef(i * 53.0f, 0.4f, 1, 0.2f);
        glScalef(s * 1.3f, s, s);
        glutSolidIcosahedron();
        glPopMatrix();
    }
}

/* ------------------------- Yanardag parcaciklari ------------------------- */

void lavBaslat(Parca *p)
{
    float a = rastgele(0, 2 * PI), h = rastgele(0.5f, 4.5f);
    p->x = YX; p->y = YBOY; p->z = YZ;
    p->vx = h * cosf(a); p->vz = h * sinf(a);
    p->vy = rastgele(9, 19);
    p->omur = rastgele(2, 4.5f);
}

void dumanBaslat(Parca *p)
{
    p->x = YX + rastgele(-2, 2); p->y = YBOY + 1; p->z = YZ + rastgele(-2, 2);
    p->vx = rastgele(-2.2f, -0.8f); p->vy = rastgele(2.6f, 4.0f); p->vz = rastgele(-0.5f, 0.5f);
    p->omur = 0;
}

void parcaciklariGuncelle(float dt)
{
    int i;
    for (i = 0; i < LAV_SAYISI; i++) {
        Parca *p = &lav[i];
        p->vy -= 9 * dt;
        p->x += p->vx * dt; p->y += p->vy * dt; p->z += p->vz * dt;
        p->omur -= dt;
        if (p->omur <= 0)
            lavBaslat(p);
    }
    for (i = 0; i < DUMAN_SAYISI; i++) {
        Parca *p = &duman[i];
        p->x += p->vx * dt; p->y += p->vy * dt; p->z += p->vz * dt;
        p->omur += dt;
        if (p->omur > 9)
            dumanBaslat(p);
    }
}

void parcaciklariCiz(void)
{
    int i;
    glDisable(GL_LIGHTING);
    glDisable(GL_FOG);
    for (i = 0; i < LAV_SAYISI; i++) {
        float s = 0.18f + 0.09f * (i % 3);
        glColor3f(1.0f, sinirla(0.15f + lav[i].omur * 0.16f, 0, 0.8f), 0.05f);
        kure(lav[i].x, lav[i].y, lav[i].z, s, s, s);
    }
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glDepthMask(GL_FALSE);
    for (i = 0; i < DUMAN_SAYISI; i++) {
        float t = duman[i].omur / 9, s = 1.6f + 6 * t;
        glColor4f(0.42f - 0.16f * t, 0.22f - 0.02f * t, 0.22f + 0.04f * t, 0.30f * (1 - t));
        kure(duman[i].x, duman[i].y, duman[i].z, s, s * 0.85f, s);
    }
    glDepthMask(GL_TRUE);
    glDisable(GL_BLEND);
    glEnable(GL_FOG);
    glEnable(GL_LIGHTING);
}

/* Gokyuzunde daire cizen, kanat cirpan pteranodon */
void pteranodonCiz(float yaricap, float yukseklik, float faz)
{
    float a = zaman * 0.28f + faz;
    float kanat = 26 * sinf(zaman * 5 + faz);
    int yon;

    glPushMatrix();
    glTranslatef(yaricap * sinf(a), yukseklik + sinf(zaman + faz), -22 + yaricap * cosf(a));
    glRotatef(a * 180 / PI + 90, 0, 1, 0);
    glRotatef(-14, 0, 0, 1);
    glColor3f(0.42f, 0.27f, 0.24f);
    kure(0, 0, 0, 0.26f, 0.24f, 0.75f);
    kure(0, 0.18f, 0.85f, 0.15f, 0.16f, 0.26f);
    koni(0, 0.16f, 1.0f, 90, 0.10f, 0.80f);          /* gaga */
    koni(0, 0.26f, 0.80f, -65, 0.09f, 0.65f);        /* ibik */
    for (yon = -1; yon <= 1; yon += 2) {
        float x = (float)yon;
        glPushMatrix();
        glFrontFace(yon > 0 ? GL_CCW : GL_CW);       /* ayna goruntusu */
        glRotatef(yon * kanat, 0, 0, 1);
        glNormal3f(0, 1, 0);
        glColor3f(0.58f, 0.36f, 0.28f);
        glBegin(GL_QUADS);                           /* ic kanat */
        glVertex3f(x * 0.1f, 0, 0.45f);
        glVertex3f(x * 1.5f, 0, 0.60f);
        glVertex3f(x * 1.5f, 0, -0.25f);
        glVertex3f(x * 0.1f, 0, -0.55f);
        glEnd();
        glTranslatef(x * 1.5f, 0, 0);
        glRotatef(yon * kanat * 0.8f, 0, 0, 1);
        glBegin(GL_TRIANGLES);                       /* dis kanat */
        glVertex3f(0, 0, 0.60f);
        glVertex3f(x * 2.0f, 0, -0.35f);
        glVertex3f(0, 0, -0.25f);
        glEnd();
        glPopMatrix();
    }
    glFrontFace(GL_CCW);
    glPopMatrix();
}

/* ---------------------------- Isik ve golge ------------------------------ */

void isikAyarla(GLenum isik, float r, float g, float b, float yansima)
{
    GLfloat d[4], s[4], a[4] = { 0, 0, 0, 1 };
    d[0] = r; d[1] = g; d[2] = b; d[3] = 1;
    s[0] = r * yansima; s[1] = g * yansima; s[2] = b * yansima; s[3] = 1;
    glLightfv(isik, GL_AMBIENT, a);
    glLightfv(isik, GL_DIFFUSE, d);
    glLightfv(isik, GL_SPECULAR, s);
}

/* Konumlar kamera donusumunden sonra verilir ki isiklar sahnede sabit kalsin */
void isiklariGuncelle(void)
{
    GLfloat yanardagYer[4] = { YX + 6, YBOY + 6, YZ + 14, 1 };
    GLfloat gokYon[4] = { -0.45f, 0.65f, 0.80f, 0 };
    GLfloat golYer[4] = { GX, 1.3f, GZ, 1 };
    float titreme = 0.80f + 0.14f * sinf(zaman * 7) + 0.10f * sinf(zaman * 17.3f);
    float titreme2 = 0.88f + 0.12f * sinf(zaman * 4.1f);
    int i;

    /* 0: Gunes - turuncu, yonlu isik */
    isikAyarla(GL_LIGHT0, 1.00f, 0.66f, 0.36f, 1);
    glLightfv(GL_LIGHT0, GL_POSITION, gunesYon);

    /* 1: Yanardag - kirmizi, titreyen nokta isik */
    isikAyarla(GL_LIGHT1, 1.5f * titreme, 0.28f * titreme, 0.08f * titreme, 0.6f);
    glLightfv(GL_LIGHT1, GL_POSITION, yanardagYer);
    glLightf(GL_LIGHT1, GL_LINEAR_ATTENUATION, 0.012f);

    /* 2: Gokyuzu - yumusak mor dolgu isigi */
    isikAyarla(GL_LIGHT2, 0.50f, 0.43f, 0.56f, 0.2f);
    glLightfv(GL_LIGHT2, GL_POSITION, gokYon);

    /* 3: Lav golu - yakin cevreyi aydinlatan turuncu nokta isik */
    isikAyarla(GL_LIGHT3, 2.6f * titreme2, 1.0f * titreme2, 0.20f * titreme2, 0.5f);
    glLightfv(GL_LIGHT3, GL_POSITION, golYer);
    glLightf(GL_LIGHT3, GL_LINEAR_ATTENUATION, 0.12f);
    glLightf(GL_LIGHT3, GL_QUADRATIC_ATTENUATION, 0.07f);

    for (i = 0; i < 4; i++) {
        if (isikAcik[i]) glEnable(GL_LIGHT0 + i);
        else             glDisable(GL_LIGHT0 + i);
    }
}

/* Dinozoru ve kayalari gunes yonunde yere izdusurerek golge cizer.
   Stencil tamponu ust uste binen parcalarin iki kez kararmasini onler. */
void golgeCiz(void)
{
    GLfloat m[16] = { 1, 0, 0, 0,  0, 0, 0, 0,  0, 0, 1, 0,  0, 0.03f, 0, 1 };
    m[4] = -gunesYon[0] / gunesYon[1];
    m[6] = -gunesYon[2] / gunesYon[1];

    if (!isikAcik[0])
        return;
    glDisable(GL_LIGHTING);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glEnable(GL_STENCIL_TEST);
    glStencilFunc(GL_EQUAL, 0, 0xFF);
    glStencilOp(GL_KEEP, GL_KEEP, GL_INCR);
    glDepthMask(GL_FALSE);
    glColor4f(0.06f, 0.02f, 0.08f, 0.50f);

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

/* --------------------------------- Yazi ---------------------------------- */

void yaziYaz(int x, int y, const char *s)
{
    glRasterPos2i(x, y);
    while (*s)
        glutBitmapCharacter(GLUT_BITMAP_8_BY_13, *s++);
}

void yardimCiz(void)
{
    static const char *satir[] = {
        "Yon tuslari : yuru / don",
        "R : kosma ac-kapat   Z : zipla",
        "Bosluk : kukre       T : kuyruk",
        "Q / E : bas          F : kollar",
        "A / D / W / S : kamera",
        "1-4 : isiklar (gunes, yanardag,",
        "      gokyuzu, lav golu)",
        "H : yardimi gizle    ESC : cikis"
    };
    const int n = (int)(sizeof(satir) / sizeof(satir[0]));
    int i;

    glMatrixMode(GL_PROJECTION);
    glPushMatrix();
    glLoadIdentity();
    gluOrtho2D(0, pencereEn, 0, pencereBoy);
    glMatrixMode(GL_MODELVIEW);
    glPushMatrix();
    glLoadIdentity();
    glDisable(GL_LIGHTING);
    glDisable(GL_FOG);
    glDisable(GL_DEPTH_TEST);

    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glColor4f(0, 0, 0, 0.45f);
    glRecti(10, pencereBoy - 24 - n * 17, 290, pencereBoy - 10);
    glDisable(GL_BLEND);
    glColor3f(1.0f, 0.92f, 0.75f);
    for (i = 0; i < n; i++)
        yaziYaz(20, pencereBoy - 28 - i * 17, satir[i]);

    glEnable(GL_DEPTH_TEST);
    glEnable(GL_FOG);
    glEnable(GL_LIGHTING);
    glPopMatrix();
    glMatrixMode(GL_PROJECTION);
    glPopMatrix();
    glMatrixMode(GL_MODELVIEW);
}

/* ------------------------------ GLUT islevleri --------------------------- */

void ciz(void)
{
    float kx = dinoX + kameraUzaklik * sinf(RAD(kameraAci));
    float ky = 1.6f + kameraUzaklik * 0.20f;
    float kz = dinoZ + kameraUzaklik * cosf(RAD(kameraAci));
    float sarsinti = kukremeSuresi > 0 ? 0.04f * sinf(zaman * 60) : 0;

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT | GL_STENCIL_BUFFER_BIT);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    gluLookAt(kx, ky + sarsinti, kz, dinoX, 2.7f + sarsinti, dinoZ, 0, 1, 0);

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
    pteranodonCiz(24, 17, 2.4f);
    dinozorCiz();
    parcaciklariCiz();

    if (yardimAcik)
        yardimCiz();
    glutSwapBuffers();
}

/* Verilen noktada kaya, agac, gol veya sahne siniri var mi? */
int engelVar(float x, float z)
{
    int i;
    float dx, dz, r;

    if (x * x + z * z > SINIR * SINIR)
        return 1;
    for (i = 0; i < PALMIYE_SAYISI; i++) {
        dx = x - palmiye[i][0]; dz = z - palmiye[i][1];
        if (dx * dx + dz * dz < 1.4f * 1.4f) return 1;
    }
    for (i = 0; i < KAYA_SAYISI; i++) {
        dx = x - kaya[i][0]; dz = z - kaya[i][1]; r = kaya[i][2] + 1.0f;
        if (dx * dx + dz * dz < r * r) return 1;
    }
    dx = x - GX; dz = z - GZ; r = GR + 1.2f;
    return dx * dx + dz * dz < r * r;
}

/* Butun hareketler gecen sureye (dt) gore ilerler; hiz bilgisayara bagli degil */
void guncelle(float dt)
{
    float hiz = 0, donus = (float)(yonSol - yonSag);

    zaman += dt;

    if (yonIleri) hiz = kosuyor ? 6.5f : 3.0f;
    if (yonGeri)  hiz -= 2.0f;
    dinoAci += donus * 95 * dt;
    donusMiktari = yaklas(donusMiktari, donus, 5, dt);

    if (hiz != 0) {
        float nx = dinoX + sinf(RAD(dinoAci)) * hiz * dt;
        float nz = dinoZ + cosf(RAD(dinoAci)) * hiz * dt;
        if (!engelVar(nx, dinoZ)) dinoX = nx;
        if (!engelVar(dinoX, nz)) dinoZ = nz;
    }
    if (hiz == 0 && donus != 0)
        hiz = 1.5f;                          /* yerinde donerken de adim at */
    yurumeMiktari = yaklas(yurumeMiktari, hiz != 0 ? 1.0f : 0.0f, 8, dt);
    adimFazi = fmodf(adimFazi + hiz * (kosuyor ? 1.25f : 1.6f) * dt, 2 * PI);

    /* Ziplama */
    if (dinoY > 0 || ziplamaHizi > 0) {
        dinoY += ziplamaHizi * dt;
        ziplamaHizi -= 16 * dt;
        if (dinoY <= 0) {
            dinoY = 0;
            ziplamaHizi = 0;
        }
    }

    /* Bas: tus birakilinca ortaya doner */
    basAci = yaklas(basAci, 50.0f * (tus['q'] - tus['e']), 5, dt);

    if (kukremeSuresi > 0) kukremeSuresi -= dt;
    if (kuyrukSuresi > 0) kuyrukSuresi -= dt;
    if (kolSuresi > 0) kolSuresi -= dt;

    kameraAci += (tus['d'] - tus['a']) * 70 * dt;
    kameraUzaklik = sinirla(kameraUzaklik + (tus['s'] - tus['w']) * 9 * dt, 6, 24);

    parcaciklariGuncelle(dt);
}

void zamanlayici(int deger)
{
    int ms = glutGet(GLUT_ELAPSED_TIME);
    float dt = sinirla((ms - oncekiMs) / 1000.0f, 0, 0.05f);
    oncekiMs = ms;
    guncelle(dt);
    glutPostRedisplay();
    glutTimerFunc(16, zamanlayici, deger);
}

void klavye(unsigned char k, int x, int y)
{
    (void)x; (void)y;
    k = (unsigned char)tolower(k);
    tus[k] = 1;
    switch (k) {
    case ' ': if (kukremeSuresi <= 0) kukremeSuresi = 1.8f; break;
    case 'z': if (dinoY <= 0) ziplamaHizi = 7.0f; break;
    case 't': kuyrukSuresi = 2.0f; break;
    case 'f': kolSuresi = 2.0f; break;
    case 'r': kosuyor = !kosuyor; break;
    case 'h': yardimAcik = !yardimAcik; break;
    case '1': case '2': case '3': case '4':
        isikAcik[k - '1'] = !isikAcik[k - '1'];
        break;
    case 27: exit(0);
    }
}

void klavyeBirak(unsigned char k, int x, int y)
{
    (void)x; (void)y;
    tus[tolower(k)] = 0;
}

void yonAyarla(int k, int basili)
{
    switch (k) {
    case GLUT_KEY_UP:    yonIleri = basili; break;
    case GLUT_KEY_DOWN:  yonGeri = basili; break;
    case GLUT_KEY_LEFT:  yonSol = basili; break;
    case GLUT_KEY_RIGHT: yonSag = basili; break;
    }
}

void ozelTus(int k, int x, int y)      { (void)x; (void)y; yonAyarla(k, 1); }
void ozelTusBirak(int k, int x, int y) { (void)x; (void)y; yonAyarla(k, 0); }

void boyutlandir(int w, int h)
{
    if (h == 0) h = 1;
    pencereEn = w;
    pencereBoy = h;
    glViewport(0, 0, w, h);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluPerspective(48.0, (double)w / h, 0.5, 450.0);
    glMatrixMode(GL_MODELVIEW);
}

GLuint listeOlustur(void (*f)(void))
{
    GLuint l = glGenLists(1);
    glNewList(l, GL_COMPILE);
    f();
    glEndList();
    return l;
}

void baslat(void)
{
    GLfloat ortam[4] = { 0.24f, 0.19f, 0.24f, 1 };
    GLfloat sis[4] = { 0.86f, 0.49f, 0.32f, 1 };
    int i;

    glClearColor(0.86f, 0.49f, 0.32f, 1);
    glClearStencil(0);
    glShadeModel(GL_SMOOTH);
    glEnable(GL_DEPTH_TEST);
    glEnable(GL_NORMALIZE);
    glEnable(GL_LIGHTING);
    glLightModelfv(GL_LIGHT_MODEL_AMBIENT, ortam);
    glLightModeli(GL_LIGHT_MODEL_TWO_SIDE, GL_TRUE);
    glColorMaterial(GL_FRONT_AND_BACK, GL_AMBIENT_AND_DIFFUSE);
    glEnable(GL_COLOR_MATERIAL);
    parlaklik(0, 1);

    /* Uzaktaki nesneler ufuk rengine karisir */
    glEnable(GL_FOG);
    glFogi(GL_FOG_MODE, GL_LINEAR);
    glFogfv(GL_FOG_COLOR, sis);
    glFogf(GL_FOG_START, 35);
    glFogf(GL_FOG_END, 190);

    quad = gluNewQuadric();
    gluQuadricNormals(quad, GLU_SMOOTH);

    zeminListe = listeOlustur(zeminOlustur);
    yanardagListe = listeOlustur(yanardagOlustur);
    palmiyeListe = listeOlustur(palmiyeOlustur);
    egreltiListe = listeOlustur(egreltiOlustur);
    dagListe = listeOlustur(daglarOlustur);

    for (i = 0; i < LAV_SAYISI; i++)
        lavBaslat(&lav[i]);
    for (i = 0; i < DUMAN_SAYISI; i++) {
        dumanBaslat(&duman[i]);
        duman[i].omur = 9.0f * i / DUMAN_SAYISI;
        duman[i].x += duman[i].vx * duman[i].omur;
        duman[i].y += duman[i].vy * duman[i].omur;
        duman[i].z += duman[i].vz * duman[i].omur;
    }
    for (i = 0; i < 180; i++)                /* patlama baslangicta yayilmis olsun */
        parcaciklariGuncelle(0.016f);
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_DOUBLE | GLUT_RGB | GLUT_DEPTH | GLUT_STENCIL);
    glutInitWindowSize(pencereEn, pencereBoy);
    glutInitWindowPosition(80, 40);
    glutCreateWindow("3B Dinozor Sahnesi");

    baslat();

    glutDisplayFunc(ciz);
    glutReshapeFunc(boyutlandir);
    glutKeyboardFunc(klavye);
    glutKeyboardUpFunc(klavyeBirak);
    glutSpecialFunc(ozelTus);
    glutSpecialUpFunc(ozelTusBirak);
    glutIgnoreKeyRepeat(1);

    oncekiMs = glutGet(GLUT_ELAPSED_TIME);
    glutTimerFunc(16, zamanlayici, 0);
    glutMainLoop();
    return 0;
}
