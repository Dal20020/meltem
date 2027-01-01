// Görüntü hattı: HDR sahne -> ekran uzayında ortam kapanması ve temas gölgesi, hacimsel sis, atmosfer -> zamansal süper çözünürlük
// (sahne düşük çözünürlükte, her karede piksel altı kaydırılarak çizilir; önceki karelerin örnekleriyle tam çözünürlükte yeniden kurulur)
// -> bloom -> ton eşleme ve karşıtlığa uyan keskinleştirme.
// Süper çözünürlük, DLSS/FSR'nin dayandığı ilkenin el yazımı karşılığıdır (yapay sinir ağı yoktur): örnekler çıkış pikseline uzaklığına göre
// ağırlıklanır, geçmiş kare iki kübik (Catmull-Rom) süzgeçle okunur, hareket en yakın yüzeyin derinliğinden bulunur, geçmiş renk
// komşuluğun YCoCg dağılımına kırpılır.
import { THREE, U, uni, pick, FSPass, FS_VERT, halton } from './lib.js';
import { RT_GLSL, RT_UNIS } from './rt.js';

// Kamera eğrisi: ortası doğrusal, parlaklarda yumuşak diz (video kamerası gibi). Renk oranı büyük ölçüde korunur; yalnız ekranın
// gösteremeyeceği kadar parlak renkler beyaza yaklaşır. Parçacık katmanı da (js/particles.js) aynı eğriyi kullanır.
export const TON_GLSL = /* glsl */`
float knee(float x) { float y = max(x - 0.42, 0.0) / 0.58; return min(x, 0.42) + 0.58 * mix(1.0 - exp(-y), y / (1.0 + y), 0.45); }
vec3 ton(vec3 c) {
  c *= uExposure * 1.75; const vec3 LW = vec3(0.2126, 0.7152, 0.0722); vec3 a = vec3(knee(c.r), knee(c.g), knee(c.b)); float li = max(dot(c, LW), 1e-5), lo = knee(li); vec3 h = c * (lo / li); float mx = max(h.r, max(h.g, h.b));
  if (mx > 1.0) h = mix(h, vec3(lo), clamp((mx - 1.0) / max(mx - lo, 1e-4), 0.0, 1.0)); vec3 o = mix(a, h, 0.55); return mix(vec3(dot(o, LW)), o, 1.12);
}
vec3 goruntu(vec3 c) { c = clamp(c, 0.0, 1.0); c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); return mix(c, c * c * (3.0 - 2.0 * c), 0.28); }`;

const LIT_FRAG = `precision highp sampler3D;\n` + RT_GLSL + /* glsl */`
uniform sampler2D uScene, uDepth, uHavaTex; uniform sampler3D uNoise3D;
uniform mat4 uInvViewProjJ;
uniform vec3 uCamPos, uKeyDir, uKeyColor, uSkyAmb, uFogWind, uBeamDir, uBeamCol;
uniform vec4 uFog, uFog2, uBeam; uniform vec2 uFogOrg;
uniform float uTime, uVolSteps, uNight;
uniform vec4 uPLPos[6]; uniform vec3 uPLCol[6];
uniform vec4 uVP; uniform vec3 uKeyV; uniform vec2 uInTexel; uniform float uAOOn;
varying vec2 vUv;
const float PI = 3.14159265;

float linZ(vec2 uv) { return uVP.z / max(1.0 - textureLod(uDepth, uv, 0.0).r * uVP.w, 1e-7); }
vec3 vPos(vec2 uv) { float z = linZ(uv); return vec3((uv * 2.0 - 1.0) * uVP.xy * z, -z); }
// Ortam kapanması: çevredeki yüzeyler göğü ne kadar örtüyor (köşeler, bitişimler, halat dipleri, saçak altları koyulaşır).
// Temas gölgesi: güneşe doğru kısa bir ışın derinlik görüntüsünde yürütülür; ışın izlemede bulunmayan küçük parçaların gölgesi.
// Döner: x kapanma (1 açık), y güneş görünürlüğü (1 açık)
vec2 aoContact(vec2 uv, float dist) {
  vec3 P = vPos(uv), ax = vPos(uv + vec2(uInTexel.x, 0.0)) - P, bx = P - vPos(uv - vec2(uInTexel.x, 0.0)), ay = vPos(uv + vec2(0.0, uInTexel.y)) - P, by = P - vPos(uv - vec2(0.0, uInTexel.y));
  vec3 dx = abs(ax.z) < abs(bx.z) ? ax : bx, dy = abs(ay.z) < abs(by.z) ? ay : by, N = normalize(cross(dx, dy)); if (N.z < 0.0) N = -N;
  float R = clamp(dist * 0.022, 0.22, 14.0), rs = R / (dist * uVP.y * 2.0), n1 = rtNoise(gl_FragCoord.xy + uFrame * 5.588), n2 = rtNoise(gl_FragCoord.yx + 13.7 + uFrame * 3.171), s = 0.0;
  for (int i = 0; i < 9; i++) {
    float r = sqrt((float(i) + 0.35 + 0.3 * n2) / 9.0), a = float(i) * 2.399963 + n1 * 6.2831853; vec2 o = vec2(cos(a), sin(a)) * r * rs; o.x *= uVP.y / uVP.x;
    vec3 v = vPos(uv + o) - P; float d2 = dot(v, v), f = max(1.0 - d2 / (R * R), 0.0);
    s += f * max(dot(v, N) - 0.012 * R - 0.0012 * dist, 0.0) / sqrt(d2 + 1e-6);
  }
  float ao = clamp(1.0 - s * 0.36, 0.15, 1.0), cs = 1.0, nl = dot(N, uKeyV);
  if (nl > 0.02 && dist < 420.0) {
    float len = clamp(dist * 0.035, 0.16, 5.0); vec3 o = P + N * (0.004 * dist + 0.004);
    for (int i = 0; i < 9; i++) {
      float t = len * (float(i) + 0.2 + 0.8 * n2) / 9.0; t *= t / len; vec3 q = o + uKeyV * t; if (q.z > -0.05) break;
      vec2 u = q.xy / (-q.z * uVP.xy) * 0.5 + 0.5; if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) break;
      float z = linZ(u), dz = -q.z - z; if (dz > 0.0015 * dist + 0.002 && dz < 0.10 * len + 0.004 * dist + 0.05) { cs = 0.0; break; }
    }
  }
  return vec2(ao, mix(1.0, cs, smoothstep(0.03, 0.30, nl)));      // ışığı sıyıran yüzde kısa ışın komşu üçgene takılır: orada sönümlenir
}

vec2 equirectUV(vec3 d) { return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); }
float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.566371 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
// üstel yükseklik sisinde ışın boyunca yoğunluk integrali
float expInt(float y0, float dy, float t, float H) {
  float a = dy / H, e0 = exp(-max(y0, 0.0) / H);
  if (abs(a) < 1e-5) return e0 * t;
  return (e0 - exp(-max(y0 + dy * t, 0.0) / H)) / a;
}
float fogBank(vec3 q) {
  float hf = exp(-max(q.y, 0.0) / uFog.w);
  vec3 u = vec3(q.x + uFogOrg.x, q.y * 2.6, q.z + uFogOrg.y) * uFog2.z + uFogWind * uTime;
  float n = texture(uNoise3D, u).r * 0.7 + texture(uNoise3D, u * 2.9 + 0.37).r * 0.3;
  return uFog.z * hf * mix(1.0, smoothstep(uFog2.y, uFog2.y + 0.30, n) * 1.9, uFog2.x);
}
void clipHalf(float e0, float en, inout float t0, inout float t1) {
  if (en > 1e-6) t0 = max(t0, -e0 / en);
  else if (en < -1e-6) t1 = min(t1, -e0 / en);
  else if (e0 < 0.0) t1 = -1.0;
}
// görüş ışınının, üçgenin gölge prizması içinde kalan aralığı
vec2 shadowSpan(vec3 ro, vec3 rd, vec3 a, vec3 b, vec3 c, vec3 L, float tMax) {
  float t0 = 0.0, t1 = tMax;
  vec3 nt = cross(b - a, c - a); if (dot(nt, L) < 0.0) nt = -nt;
  clipHalf(-dot(nt, ro - a), -dot(nt, rd), t0, t1);
  vec3 n = cross(b - a, L); if (dot(n, c - a) < 0.0) n = -n; clipHalf(dot(n, ro - a), dot(n, rd), t0, t1);
  n = cross(c - b, L); if (dot(n, a - b) < 0.0) n = -n; clipHalf(dot(n, ro - b), dot(n, rd), t0, t1);
  n = cross(a - c, L); if (dot(n, b - c) < 0.0) n = -n; clipHalf(dot(n, ro - c), dot(n, rd), t0, t1);
  return vec2(t0, max(t1, t0));
}
vec3 beamGlow(vec3 ro, vec3 rd, float tS, vec3 P0, vec3 B, float dens) {
  vec3 w0 = ro - P0;
  float b = dot(rd, B), d = dot(rd, w0), e = dot(B, w0), den = max(1.0 - b * b, 2e-3);
  float t = clamp((b * e - d) / den, 0.0, tS);
  float s = dot(w0 + rd * t, B);
  if (s < 3.0) return vec3(0.0);
  vec3 c = w0 + rd * t - B * s;
  float r = 0.5 + s * 0.009;
  float g = exp(-dot(c, c) / (2.0 * r * r)) * 2.5066 * r / sqrt(den);
  return uBeamCol * dens * g / (s * s) * exp(-dens * (s + t) * 0.6);
}

void main() {
  vec4 sc = texture(uScene, vUv);
  float d = texture(uDepth, vUv).r;
  vec4 w4 = uInvViewProjJ * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec3 rd = w4.xyz / w4.w - uCamPos;
  float tS = length(rd); rd /= tS;
  if (d >= 0.999999) tS = 60000.0;
  if (uAOOn > 0.5 && d < 0.999999 && tS < 2200.0 && (sc.a < 0.25 || sc.a > 0.75)) {
    vec2 ac = aoContact(vUv, tS); if (abs(sc.a - 0.9) < 0.03) ac.y = 1.0; float kl = dot(uKeyColor, vec3(0.2126, 0.7152, 0.0722)) * 0.3183, al = dot(uSkyAmb, vec3(0.2126, 0.7152, 0.0722)); ac.y = mix(1.0, ac.y, smoothstep(0.10, 0.75, kl / max(al, 1e-5))); float lm = dot(sc.rgb, vec3(0.2126, 0.7152, 0.0722)), lit = smoothstep(0.10, 0.34, lm / max(dot(uKeyColor, vec3(0.2126, 0.7152, 0.0722)) * 0.3183, 1e-5));      // güneş alan yerde kapanma az, gölgede çok
    float fade = 1.0 - smoothstep(1200.0, 2200.0, tS); sc.rgb *= mix(1.0, ac.x, mix(0.92, 0.42, lit) * fade) * mix(1.0, mix(0.34, 1.0, ac.y), smoothstep(0.03, 0.14, lm / max(dot(uKeyColor, vec3(0.2126, 0.7152, 0.0722)) * 0.3183, 1e-5)) * (1.0 - uNight) * (1.0 - smoothstep(250.0, 420.0, tS)));
  }

  float cs = dot(rd, uKeyDir);
  vec3 src = uKeyColor * (0.62 * hg(cs, 0.74) + 0.38 * hg(cs, -0.1)) + uSkyAmb;
  vec3 hazeSrc = texture(uHavaTex, equirectUV(normalize(vec3(rd.x, max(rd.y, 0.04), rd.z)))).rgb;      // pusun rengi bakılan yöndeki göğün rengidir (hep ufuktan okunsaydı güneşin üstünde sütun oluşurdu)
  float covAvg = 1.0 - uFog2.x * 0.5;
  vec3 ins = vec3(0.0); float T = 1.0;
  float tV = min(tS, 420.0);

  if (uFog2.w > 0.5 && uFog.z > 1e-6) {
    float jit = rtNoise(gl_FragCoord.xy + uFrame * 7.31);
    int n = int(uVolSteps);
    float fn = float(n);
    for (int i = 0; i < 16; i++) {
      if (i >= n) break;
      float f = (float(i) + jit) / fn;
      float t = tV * f * f, dt = tV * 2.0 * f / fn;
      float dens = fogBank(uCamPos + rd * t);
      float a = 1.0 - exp(-dens * dt);
      ins += T * a * src; T *= 1.0 - a;
    }
    // yelkenlerin sis içindeki gölge hüzmeleri (ışın izlemeli, analitik)
    if (uRTOn > 0.5 && uKeyDir.y > 0.02) {
      vec3 oc = uBoatSphere.xyz - uKeyDir * 30.0 - uCamPos; float tca = dot(oc, rd);
      if (dot(oc, oc) - tca * tca < 48.0 * 48.0) {
        float lost = 0.0;
        for (int i = 0; i < 6; i++) {
          if ((i < 2 ? uSailUp.x : i < 4 ? uSailUp.y : uSailUp.z) < 0.5) continue;
          vec2 sp = shadowSpan(uCamPos, rd, uTri[3 * i], uTri[3 * i + 1], uTri[3 * i + 2], uKeyDir, tV);
          if (sp.y > sp.x) { float tm = 0.5 * (sp.x + sp.y); lost += fogBank(uCamPos + rd * tm) * (sp.y - sp.x) * exp(-uFog.z * covAvg * tm * 0.5); }
        }
        ins -= min(lost * (1.0 - uSailTrans), 0.85) * uKeyColor * (0.62 * hg(cs, 0.74) + 0.38 * hg(cs, -0.1)) * T;
        ins = max(ins, vec3(0.0));
      }
    }
    float tauFar = uFog.z * covAvg * (expInt(uCamPos.y, rd.y, tS, uFog.w) - expInt(uCamPos.y, rd.y, tV, uFog.w));
    float aF = 1.0 - exp(-max(tauFar, 0.0));
    ins += T * aF * mix(src, hazeSrc, 0.5); T *= 1.0 - aF;
  } else {
    float tau = uFog.z * covAvg * expInt(uCamPos.y, rd.y, tS, uFog.w);
    float aF = 1.0 - exp(-tau);
    ins = aF * mix(src, hazeSrc, 0.5); T = 1.0 - aF;
  }
  // atmosfer pusu (hava perspektifi)
  // puslu tanecikler bütün renkleri birbirine yakın soğurur; havanın kendisi (Rayleigh) maviyi kırmızıdan altı kat çok saçar: uzak dağ mavileşir, güneş alan yüzü ılık kalır
  vec3 tauH = vec3(0.80, 1.0, 1.28) * max(uFog.x - 1.2e-5, uFog.x * 0.3) * expInt(uCamPos.y, rd.y, tS, uFog.y);
  if (d < 0.999999) tauH += vec3(0.58, 1.35, 3.31) * 1e-5 * expInt(uCamPos.y, rd.y, tS, 8000.0);
  vec3 aH = 1.0 - exp(-tauH);
  // Sis alçak bir tabakadır. Yukarı bakan ışın onu hemen geçer: pusun çoğu sisin arkasında kalır ve sisle birlikte söner. Yatay ışında ikisi iç içedir.
  // q: pus yolunun sis içinde kalan oranı (bu ayrım olmadan siste kıyının üst kenarı göğe karşı çizgi gibi kesilirdi)
  float q = uFog.z > 1e-6 ? min(1.0, min(tS, uFog.w * 3.0 / max(rd.y, 1e-3)) / min(tS, uFog.y / max(rd.y, 1e-3))) : 1.0;
  ins = ins * (1.0 - aH * 0.5 * q) + hazeSrc * aH * mix(T, mix(1.0, T, 0.5), q);
  vec3 T3 = T * (1.0 - aH);

  // yerel ışıkların sis içindeki halesi ve fener hüzmesi
  if (uNight > 0.02 || uBeam.w > 0.5) {
    for (int i = 0; i < 6; i++) {
      vec4 pl = uPLPos[i];
      if (pl.w <= 0.0) continue;
      vec3 lp = pl.xyz - uCamPos; float tc = dot(lp, rd);
      float hh = sqrt(max(dot(lp, lp) - tc * tc, 0.02));
      float dl = uFog.x * exp(-max(pl.y, 0.0) / uFog.y) + uFog.z * covAvg * exp(-max(pl.y, 0.0) / uFog.w);
      ins += uPLCol[i] * dl * (atan((tS - tc) / hh) + atan(tc / hh)) / hh * 0.0796 * exp(-dl * max(tc, 0.0));
    }
    if (uBeam.w > 0.5) {
      float dl = uFog.x * 0.9 + uFog.z * covAvg * exp(-uBeam.y / uFog.w) + 2e-5;
      ins += beamGlow(uCamPos, rd, tS, uBeam.xyz, uBeamDir, dl) + beamGlow(uCamPos, rd, tS, uBeam.xyz, -uBeamDir, dl);
    }
  }
  gl_FragColor = vec4(sc.rgb * T3 + ins, sc.a);
}`;

const TAA_FRAG = /* glsl */`
uniform sampler2D uLit, uDepth, uHist;
uniform vec2 uJitter, uLitTexel, uOutTexel;
uniform mat4 uInvViewProjJ, uPrevViewProj, uBoatReproj, uDigR[4]; uniform vec2 uDigK[4];
uniform float uBlend, uReset, uPhoto, uCak;
varying vec2 vUv;
vec3 tm(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 itm(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-4); }
vec3 toY(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 toR(vec3 y) { float t = y.x - y.z; return vec3(t + y.y, y.x + y.z, t - y.y); }
// geçmiş kare: Catmull-Rom (beş okuma); çift doğrusal okuma her karede biraz bulandırırdı
vec3 histCR(vec2 uv) {
  vec2 sz = 1.0 / uOutTexel, p = uv * sz, c = floor(p - 0.5) + 0.5, f = p - c, f2 = f * f, f3 = f2 * f;
  vec2 w0 = -0.5 * f3 + f2 - 0.5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1.0, w2 = -1.5 * f3 + 2.0 * f2 + 0.5 * f, w3 = 0.5 * f3 - 0.5 * f2, w12 = w1 + w2;
  vec2 t0 = (c - 1.0) * uOutTexel, t3 = (c + 2.0) * uOutTexel, t12 = (c + w2 / w12) * uOutTexel;
  vec4 r = vec4(tm(texture(uHist, vec2(t12.x, t0.y)).rgb), 1.0) * (w12.x * w0.y) + vec4(tm(texture(uHist, vec2(t0.x, t12.y)).rgb), 1.0) * (w0.x * w12.y) + vec4(tm(texture(uHist, t12).rgb), 1.0) * (w12.x * w12.y)
         + vec4(tm(texture(uHist, vec2(t3.x, t12.y)).rgb), 1.0) * (w3.x * w12.y) + vec4(tm(texture(uHist, vec2(t12.x, t3.y)).rgb), 1.0) * (w12.x * w3.y);
  return max(r.rgb / r.a, vec3(0.0));
}
void main() {
  vec2 isz = 1.0 / uLitTexel, q = (vUv + uJitter) * isz, c0 = floor(q) + 0.5; float up = uLitTexel.x / uOutTexel.x;          // up: iç / çıkış piksel oranı (1'den büyük)
  // iki süzgeç: dar olan birikim için (keskin), geniş olan geçmişin tutmadığı yer için (yoksa düşük iç çözünürlükte deniz piksel piksel görünür)
  vec3 gen = vec3(0.0); float gs = 0.0;
  vec3 sum = vec3(0.0), m1 = vec3(0.0), m2 = vec3(0.0), mn = vec3(1e3), mx = vec3(-1e3); float ws = 0.0, dn = 2.0, cl = 0.0, wm = 0.0; vec2 tn = c0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = c0 + vec2(float(i), float(j)), d = c - q; vec4 s4 = textureLod(uLit, c * uLitTexel, 0.0); vec3 s = toY(tm(s4.rgb));
    float w = exp(-2.1 * dot(d, d) * mix(1.0, up * up, 0.6)); sum += s * w; ws += w; float w2 = exp(-1.55 * dot(d, d)); gen += s * w2; gs += w2; m1 += s; m2 += s * s; mn = min(mn, s); mx = max(mx, s);
    float z = textureLod(uDepth, c * uLitTexel, 0.0).r; if (z < dn) { dn = z; tn = c; } if (w > wm) { wm = w; cl = s4.a; }
  }
  vec3 cur = sum / ws, mu = m1 / 9.0, sg = sqrt(max(m2 / 9.0 - mu * mu, vec3(0.0)));
  float cls = textureLod(uLit, tn * uLitTexel, 0.0).a;                                       // en yakın yüzeyin sınıfı: 1 tekne, 0,5 su, 0,2 öteki tekneler, 0 dünya
  // hareket: 3×3 komşuluktaki en yakın yüzeyin önceki karedeki yeri (ince halat ve teller arka plana karışmaz)
  vec2 t = tn * uLitTexel; vec4 wp = uInvViewProjJ * vec4(t * 2.0 - 1.0, dn * 2.0 - 1.0, 1.0); wp /= wp.w;
  vec4 wq = vec4(wp.xyz, 1.0);
  if (cls > 0.75) wq = uBoatReproj * wq;
  else if (cls > 0.12 && cls < 0.25) {      // başka tekne: en yakın dördünden hangisiyse onun hareketi
    vec4 D = vec4(distance(wp.xz, uDigK[0]), distance(wp.xz, uDigK[1]), distance(wp.xz, uDigK[2]), distance(wp.xz, uDigK[3])); float m = min(min(D.x, D.y), min(D.z, D.w));
    if (m < 14.0) wq = (m == D.x ? uDigR[0] : m == D.y ? uDigR[1] : m == D.z ? uDigR[2] : uDigR[3]) * wq;
  }
  vec4 pc = uPrevViewProj * wq; vec2 puv = vUv + (pc.xy / pc.w * 0.5 + 0.5) - (t - uJitter);
  bool su = cl > 0.25 && cl < 0.75; float conf = clamp(wm * 1.15, 0.0, 1.0), blend = uBlend * mix(0.35, 1.25, conf); if (su) blend = max(blend, 0.15);
  gen /= gs; vec3 o = gen; if (su) cur = mix(cur, gen, 0.85);
  if (uPhoto > 0.5) { if (uReset < 0.5) o = mix(toY(tm(textureLod(uHist, vUv, 0.0).rgb)), cur, uBlend); }
  else if (uReset < 0.5 && pc.w > 0.0 && puv.x > 0.0 && puv.x < 1.0 && puv.y > 0.0 && puv.y < 1.0) {
    vec3 h = toY(histCR(puv)); float g = su ? 1.05 : 1.30; vec3 lo = max(mn, mu - g * sg), hi = min(mx, mu + g * sg), ce = 0.5 * (lo + hi), ex = 0.5 * (hi - lo) + 1e-4, v = h - ce, u = abs(v / ex); float k = max(u.x, max(u.y, u.z));
    vec3 hc = k > 1.0 ? ce + v / k : h;
    // titreşim: geçmişle bugünün parlaklığı yakınsa geçmişe daha çok güven
    float df = abs(cur.x - hc.x) / max(max(cur.x, hc.x), 0.06), tr = 1.0 - clamp(df, 0.0, 1.0); blend *= mix(1.35, 0.75, tr * tr); if (k > 1.0) blend = min(blend * 1.25 + 0.01, 0.4); if (cls < 0.12) blend = max(blend, uCak);      // şimşek: gök o karede olduğu gibi görünür
    cur = mix(cur, gen, clamp((k - 1.0) * 1.2, 0.0, 1.0)); o = mix(hc, cur, blend);
  }
  gl_FragColor = vec4(itm(clamp(toR(o), 0.0, 0.9995)), cl);      // alfa: yüzey sınıfı (sudaki yansıma tekneyi ayırır)
}`;

const COPY_FRAG = /* glsl */`
uniform sampler2D uLit; varying vec2 vUv;
void main() { gl_FragColor = texture(uLit, vUv); }`;

const BLOOM_PRE = /* glsl */`
uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uExposure;
varying vec2 vUv;
void main() {
  vec3 c = (texture(uSrc, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture(uSrc, vUv + uTexel * vec2(0.5, -0.5)).rgb
          + texture(uSrc, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture(uSrc, vUv + uTexel * vec2(0.5, 0.5)).rgb) * 0.25;
  c = min(c * uExposure, vec3(60.0));
  float l = max(c.r, max(c.g, c.b));
  float k = clamp((l - 1.45) / 1.6, 0.0, 1.0);
  gl_FragColor = vec4(c * k * k / max(uExposure, 1e-4), 1.0);
}`;
const BLOOM_DOWN = /* glsl */`
uniform sampler2D uSrc; uniform vec2 uTexel; varying vec2 vUv;
void main() {
  vec3 c = texture(uSrc, vUv).rgb * 4.0;
  c += texture(uSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture(uSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture(uSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture(uSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c * 0.125, 1.0);
}`;
const BLOOM_UP = /* glsl */`
uniform sampler2D uSrc, uAdd; uniform vec2 uTexel; uniform float uSpread; varying vec2 vUv;
void main() {
  vec3 c = texture(uSrc, vUv + uTexel * vec2(-1.0, 0.0)).rgb + texture(uSrc, vUv + uTexel * vec2(1.0, 0.0)).rgb
         + texture(uSrc, vUv + uTexel * vec2(0.0, -1.0)).rgb + texture(uSrc, vUv + uTexel * vec2(0.0, 1.0)).rgb;
  c = c * 0.166667 + (texture(uSrc, vUv + uTexel * vec2(-0.7, -0.7)).rgb + texture(uSrc, vUv + uTexel * vec2(0.7, -0.7)).rgb
         + texture(uSrc, vUv + uTexel * vec2(-0.7, 0.7)).rgb + texture(uSrc, vUv + uTexel * vec2(0.7, 0.7)).rgb) * 0.083333;
  gl_FragColor = vec4(texture(uAdd, vUv).rgb + c * uSpread, 1.0);
}`;

// ---- göz uyumu ----
// Kaba parlaklık haritası (log2) ve pozlama: göz sahneye bir iki saniyede alışır; parlak gök patlamaz, gölgedeki güverte ve yüzler seçilir.
const YEREL_FRAG = /* glsl */`
uniform sampler2D uSrc; uniform vec2 uAd; varying vec2 vUv;
void main() { float s = 0.0; for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) s += log2(max(dot(textureLod(uSrc, vUv + ((vec2(float(i), float(j)) + 0.5) * 0.25 - 0.5) * uAd, 0.0).rgb, vec3(0.2126, 0.7152, 0.0722)), 1e-5)); gl_FragColor = vec4(s / 16.0, 0.0, 0.0, 1.0); }`;
const YBULAN_FRAG = /* glsl */`
uniform sampler2D uSrc; uniform vec2 uAd; varying vec2 vUv;
void main() { float s = 0.0, w = 0.0; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 o = vec2(float(i), float(j)); float k = exp(-dot(o, o) * 0.22); s += textureLod(uSrc, vUv + o * uAd, 0.0).r * k; w += k; } gl_FragColor = vec4(s / w, 0.0, 0.0, 1.0); }`;
const POZ_FRAG = /* glsl */`
uniform sampler2D uSrc, uOnce; uniform float uExposure, uNight, uHiz; varying vec2 vUv;
void main() {
  float s = 0.0, w = 0.0; for (int j = 0; j < 6; j++) for (int i = 0; i < 8; i++) { vec2 u = (vec2(float(i), float(j)) + 0.5) / vec2(8.0, 6.0), d = (u - vec2(0.5, 0.46)) * vec2(1.7, 1.9); float k = 0.15 + exp(-dot(d, d) * 2.6); s += textureLod(uSrc, u, 0.0).r * k; w += k; }
  float ev = clamp((log2(0.19 / (uExposure * 1.75)) - s / w) * mix(0.50, 0.16, uNight), -0.85, 0.60), o = textureLod(uOnce, vec2(0.5), 0.0).r;
  gl_FragColor = vec4(mix(o, ev, uHiz), 0.0, 0.0, 1.0);
}`;
const FINAL_VERT = /* glsl */`
uniform sampler2D uPoz, uDerin; uniform vec4 uGunes; uniform float uTel; varying vec2 vUv; flat varying float vPoz, vGun;
void main() {
  vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); vPoz = uTel > 0.5 ? textureLod(uPoz, vec2(0.5), 0.0).r : 0.0; vGun = 0.0;
  if (uTel > 0.5 && uGunes.z > 0.5) { vec2 c = clamp(uGunes.xy, 0.0, 1.0); for (int i = 0; i < 9; i++) { float a = float(i) * 2.4, r = sqrt(float(i) / 9.0) * 0.011; vGun += step(0.99999, textureLod(uDerin, c + r * vec2(cos(a), sin(a) * 1.6), 0.0).r); } vGun *= (1.0 / 9.0) * (1.0 - smoothstep(0.0, 0.30, max(max(-uGunes.x, uGunes.x - 1.0), max(-uGunes.y, uGunes.y - 1.0)))); }
}`;
const FINAL_FRAG = /* glsl */`
uniform sampler2D uSrc, uBloom, uYerel, uDerin; uniform vec2 uTexel, uBoy; uniform float uExposure, uBloomK, uTime, uSharp, uVignette, uP3, uTel, uMB, uNight;
uniform mat4 uIVP, uOnceVP, uTekne; uniform vec4 uGunes; uniform vec3 uGunRenk;
varying vec2 vUv; flat varying float vPoz, vGun;
${TON_GLSL}
vec3 tm(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 itm(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-4); }
float hs(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 q0 = vUv - 0.5, uv = vUv;
  // karşıtlığa uyan keskinleştirme (RCAS): kenarda taşma yapmadan ayrıntıyı açar
  vec4 e4 = texture(uSrc, uv); vec3 e = tm(e4.rgb), b = tm(texture(uSrc, uv - vec2(0.0, uTexel.y)).rgb), d = tm(texture(uSrc, uv - vec2(uTexel.x, 0.0)).rgb), f = tm(texture(uSrc, uv + vec2(uTexel.x, 0.0)).rgb), h = tm(texture(uSrc, uv + vec2(0.0, uTexel.y)).rgb);
  vec3 mn4 = min(min(b, d), min(f, h)), mx4 = max(max(b, d), max(f, h)), hmn = mn4 / (4.0 * mx4 + 1e-5), hmx = (1.0 - mx4) / (4.0 * mn4 - 4.0 - 1e-5), lb = max(-hmn, hmx);
  float lobe = max(-0.1875, min(max(lb.r, max(lb.g, lb.b)), 0.0)) * uSharp;
  vec3 c = clamp((lobe * (b + d + h + f) + e) / (4.0 * lobe + 1.0), 0.0, 0.9995);
  if (uTel > 0.5) {
    // hareket bulanıklığı: yarım kare açık kalan örtücü. Tekne kendi hareketiyle, dünya kameranın hareketiyle bulanır
    vec4 wp = uIVP * vec4(uv * 2.0 - 1.0, textureLod(uDerin, uv, 0.0).r * 2.0 - 1.0, 1.0); wp /= wp.w; if (e4.a > 0.75) wp = uTekne * wp; vec4 pc = uOnceVP * wp; vec2 v = pc.w > 0.0 ? (uv - (pc.xy / pc.w * 0.5 + 0.5)) * uMB : vec2(0.0); float l = length(v * uBoy);
    if (l > 1.5) { v *= min(1.0, 34.0 / l); float j = hs(gl_FragCoord.xy + mod(uTime, 7.0) * 131.0) - 0.5; vec3 s = vec3(0.0); for (int i = 0; i < 6; i++) s += tm(textureLod(uSrc, uv + v * ((float(i) + 0.5 + j) / 6.0 - 0.5), 0.0).rgb); c = mix(c, s / 6.0, smoothstep(1.5, 3.5, l)); }
  }
  c = itm(min(c, vec3(0.9995))); c += texture(uBloom, uv).rgb * uBloomK;
  if (uTel > 0.5) {
    float L = log2(max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-5)), B = textureLod(uYerel, uv, 0.0).r, hd = log2(0.19 / (uExposure * 1.75)); c *= exp2(clamp((hd - mix(B, L, 0.34)) * mix(0.27, 0.10, uNight), -0.80, 0.95) + vPoz);
    if (vGun > 0.004) { vec2 g = (uv - uGunes.xy) * vec2(uBoy.x / uBoy.y, 1.0); c += uGunRenk * (vGun * uGunes.w / (uExposure * 1.75)) * 0.032 * exp(-length(g) * 3.4); }      // güneşe bakarken gözde ve havada saçılan ışık
  }
  c = ton(c); if (uTel > 0.5) { c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.95); }
  // Geniş renk gamı: ekran Display P3 ise (iPhone) sRGB'ye sığmayan renkler kırpılmaz, ekranın gösterebildiği kadarıyla çizilir.
  // sRGB'ye sığan renkler iki ekranda da aynı görünür.
  if (uP3 > 0.5) c = mat3(0.8224621, 0.0331941, 0.0170827, 0.1775380, 0.9668058, 0.0723974, 0.0, 0.0, 0.9105199) * c;
  c = goruntu(c);                          // sRGB kodlama ve orta ton karşıtlığı
  c *= 1.0 - uVignette * pow(dot(q0, q0) * 2.2, 1.4);
  float n0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy + mod(uTime, 10.0) * 61.0, vec2(0.06711056, 0.00583715)))) - 0.5;
  c += n0 * (1.6 / 255.0);
  gl_FragColor = vec4(c, 1.0);
}`;

export function initPostUniforms() {
  uni('uInvViewProjJ', new THREE.Matrix4()); uni('uCamPos', new THREE.Vector3());
  uni('uFog', new THREE.Vector4(1e-4, 1200, 0, 12)); uni('uFog2', new THREE.Vector4(0.6, 0.35, 1 / 95, 1));
  uni('uFogWind', new THREE.Vector3(0.01, 0, 0.005)); uni('uFogOrg', new THREE.Vector2()); uni('uVolSteps', 8); uni('uNoise3D', null);
  uni('uBeam', new THREE.Vector4(0, 30, 0, 0)); uni('uBeamDir', new THREE.Vector3(1, 0, 0)); uni('uBeamCol', new THREE.Vector3(2.4e4, 2.2e4, 1.6e4));
  uni('uExposure', 0.3); uni('uP3', 0);
}

export function createPost(renderer) {
  const pass = new FSPass();
  const HF = THREE.HalfFloatType;
  const rt = (w, h, lin = true) => new THREE.WebGLRenderTarget(w, h, { type: HF, format: THREE.RGBAFormat, minFilter: lin ? THREE.LinearFilter : THREE.NearestFilter, magFilter: lin ? THREE.LinearFilter : THREE.NearestFilter, depthBuffer: false });
  let ow = 2, oh = 2, iw = 2, ih = 2;
  let sceneRT = null, litRT = null, histA = null, histB = null, bloom = [], bloomUp = [];
  let frame = 0, reset = 1, photoN = 0;
  const prevVP = new THREE.Matrix4(), curVP = new THREE.Matrix4(), unjProj = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  const boatPrev = new THREE.Matrix4(), boatReproj = new THREE.Matrix4(), yakin = [];
  const mk = (frag, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: FS_VERT, fragmentShader: frag, depthTest: false, depthWrite: false });

  const litMat = mk(LIT_FRAG, { uScene: { value: null }, uDepth: { value: null }, uVP: { value: new THREE.Vector4() }, uKeyV: { value: new THREE.Vector3() }, uInTexel: { value: new THREE.Vector2() }, uAOOn: { value: 1 },
    ...pick('uHavaTex', 'uNoise3D', 'uInvViewProjJ', 'uCamPos', 'uKeyDir', 'uKeyColor', 'uSkyAmb', 'uFogWind', 'uFogOrg', 'uBeamDir', 'uBeamCol', 'uFog', 'uFog2', 'uBeam', 'uTime', 'uVolSteps', 'uNight', 'uPLPos', 'uPLCol', ...RT_UNIS) });
  uni('uEkran', null); uni('uEkranVP', new THREE.Matrix4()); uni('uEkranOn', 0);
  const taaMat = mk(TAA_FRAG, { uLit: { value: null }, uDepth: { value: null }, uHist: { value: null }, uJitter: { value: new THREE.Vector2() }, uLitTexel: { value: new THREE.Vector2() }, uOutTexel: { value: new THREE.Vector2() },
    uCak: U.uCak, uInvViewProjJ: U.uInvViewProjJ, uPrevViewProj: { value: prevVP }, uBoatReproj: { value: boatReproj }, uDigR: { value: [0, 1, 2, 3].map(() => new THREE.Matrix4()) }, uDigK: { value: [0, 1, 2, 3].map(() => new THREE.Vector2(1e6, 1e6)) }, uBlend: { value: 0.1 }, uReset: { value: 1 }, uPhoto: { value: 0 } });
  const copyMat = mk(COPY_FRAG, { uLit: { value: null } });
  const preMat = mk(BLOOM_PRE, { uSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uExposure: U.uExposure });
  const downMat = mk(BLOOM_DOWN, { uSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const upMat = mk(BLOOM_UP, { uSrc: { value: null }, uAdd: { value: null }, uTexel: { value: new THREE.Vector2() }, uSpread: { value: 1 } });
  const finalMat = new THREE.ShaderMaterial({ vertexShader: FINAL_VERT, fragmentShader: FINAL_FRAG, depthTest: false, depthWrite: false, uniforms: { uSrc: { value: null }, uBloom: { value: null }, uTexel: { value: new THREE.Vector2() }, uExposure: U.uExposure, uBloomK: { value: 0.06 }, uTime: U.uTime, uSharp: { value: 0.85 }, uVignette: { value: 0.08 }, uP3: U.uP3,
    uTel: { value: 0 }, uMB: { value: 0.35 }, uBoy: { value: new THREE.Vector2(1, 1) }, uYerel: { value: null }, uPoz: { value: null }, uDerin: { value: null }, uIVP: U.uInvViewProjJ, uOnceVP: { value: new THREE.Matrix4() }, uTekne: { value: boatReproj }, uGunes: { value: new THREE.Vector4() }, uGunRenk: { value: new THREE.Vector3(1, 0.9, 0.75) }, uNight: uni('uNight', 0) } });
  const yerMat = mk(YEREL_FRAG, { uSrc: { value: null }, uAd: { value: new THREE.Vector2() } }), ybMat = mk(YBULAN_FRAG, { uSrc: { value: null }, uAd: { value: new THREE.Vector2() } }), pozMat = mk(POZ_FRAG, { uSrc: { value: null }, uOnce: { value: null }, uExposure: U.uExposure, uNight: uni('uNight', 0), uHiz: { value: 1 } });
  let yerA = null, yerB = null, pozA = rt(1, 1), pozB = rt(1, 1), pozT = 0, pozYeni = 1; const gv = new THREE.Vector4();

  const P = {
    pass, tel: true, parlama: 1, kesme: false, anlikPoz: false, taa: true, ao: true, bloomOn: true, bloomK: 0.06, photo: false,
    get frame() { return frame; }, get internal() { return [iw, ih]; }, get output() { return [ow, oh]; }, get photoSamples() { return photoN; },
    // çıktı çözünürlüğü (tuval) ve iç çizim ölçeği
    setSize(w, h, scale) {
      const niw = Math.max(64, Math.round(w * scale)), nih = Math.max(64, Math.round(h * scale));
      if (w !== ow || h !== oh) {
        ow = w; oh = h;
        for (const r of [histA, histB, ...bloom, ...bloomUp]) if (r) r.dispose();
        histA = rt(ow, oh); histB = rt(ow, oh); { const k = Math.max(ow, oh) / 72, yw = Math.max(8, Math.round(ow / k)), yh = Math.max(8, Math.round(oh / k)); if (yerA) { yerA.dispose(); yerB.dispose(); } yerA = rt(yw, yh); yerB = rt(yw, yh); }
        bloom = []; bloomUp = [];
        let bw = ow >> 1, bh = oh >> 1;
        for (let i = 0; i < 6 && bw > 8 && bh > 8; i++) { bloom.push(rt(bw, bh)); bloomUp.push(rt(bw, bh)); bw >>= 1; bh >>= 1; }
        reset = 1;
      }
      if (niw !== iw || nih !== ih || !sceneRT) {
        iw = niw; ih = nih;
        if (sceneRT) { sceneRT.depthTexture.dispose(); sceneRT.dispose(); litRT.dispose(); }
        const dt = new THREE.DepthTexture(iw, ih, THREE.UnsignedIntType);
        dt.minFilter = dt.magFilter = THREE.NearestFilter;
        sceneRT = new THREE.WebGLRenderTarget(iw, ih, { type: HF, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, depthTexture: dt, stencilBuffer: false });
        litRT = rt(iw, ih);
      }
    },
    resetHistory() { reset = 1; photoN = 0; pozYeni = 1; P.kesme = true; },
    // görüntü başlangıcı (dx, dz) kadar kaydı: önceki karenin matrisleri yeni eksene taşınır, zamansal birikim bozulmaz
    shift(dx, dz) { tmp.makeTranslation(dx, 0, dz); prevVP.multiply(tmp); tmp.makeTranslation(-dx, 0, -dz); boatPrev.premultiply(tmp); if (P.filo) for (const o of P.filo) o.once.premultiply(tmp); },
    // kameraya alt-piksel kaydırma uygula ve bu karenin matrislerini hazırla
    begin(camera) {
      frame++;
      camera.aspect = iw / ih;
      camera.clearViewOffset(); camera.updateProjectionMatrix();
      unjProj.copy(camera.projectionMatrix);
      if (P.taa) {
        const n = P.photo ? 1024 : 16, i = (frame % n) + 1;
        camera.setViewOffset(iw, ih, halton(i, 2) - 0.5, halton(i, 3) - 0.5, iw, ih);
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
      const pj = camera.projectionMatrix.elements, pu = unjProj.elements;
      taaMat.uniforms.uJitter.value.set(-0.5 * (pj[8] - pu[8]), -0.5 * (pj[9] - pu[9]));
      tmp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      U.uInvViewProjJ.value.copy(tmp).invert();
      curVP.multiplyMatrices(unjProj, camera.matrixWorldInverse);
      U.uCamPos.value.copy(camera.position);
      U.uInvProj.value.copy(camera.projectionMatrixInverse); U.uCamWorld.value.copy(camera.matrixWorld);
      U.uFrame.value = P.taa ? frame % 64 : 0;
      return sceneRT;
    },
    render(scene, camera, boatMatrix) {
      U.uEkran.value = histA.texture; U.uEkranVP.value.copy(prevVP); U.uEkranOn.value = reset || P.photo ? 0 : 1;      // sudaki yansıma bir önceki kareden okunur
      renderer.setRenderTarget(sceneRT);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);
      // sis + atmosfer
      litMat.uniforms.uScene.value = sceneRT.texture; litMat.uniforms.uDepth.value = sceneRT.depthTexture; litMat.uniforms.uInTexel.value.set(1 / iw, 1 / ih); litMat.uniforms.uAOOn.value = P.ao ? 1 : 0;
      { const e = unjProj.elements; litMat.uniforms.uVP.value.set(1 / e[0], 1 / e[5], camera.near, 1 - camera.near / camera.far); litMat.uniforms.uKeyV.value.copy(U.uKeyDir.value).transformDirection(camera.matrixWorldInverse); }
      pass.render(renderer, litMat, litRT);
      // zamansal yeniden oluşturma
      let src;
      if (P.taa) {
        boatReproj.copy(boatMatrix).invert().premultiply(boatPrev);
        if (P.filo) {      // denizdeki öteki tekneler (world.js): kameraya en yakın dördünün önceki karedeki yeri
          const cp = camera.position, F = P.filo; for (const o of F) o.uz = Math.hypot(o.g.position.x - cp.x, o.g.position.z - cp.z); yakin.length = 0; for (const o of F) yakin.push(o); yakin.sort((a, b) => a.uz - b.uz);
          for (let i = 0; i < 4 && i < yakin.length; i++) { const o = yakin[i]; taaMat.uniforms.uDigR.value[i].copy(o.g.matrixWorld).invert().premultiply(o.once); taaMat.uniforms.uDigK.value[i].set(o.g.position.x, o.g.position.z); }
        }
        const u = taaMat.uniforms;
        u.uLit.value = litRT.texture; u.uDepth.value = sceneRT.depthTexture; u.uHist.value = histA.texture;
        u.uLitTexel.value.set(1 / iw, 1 / ih); u.uOutTexel.value.set(1 / ow, 1 / oh); u.uReset.value = reset;
        if (P.photo) { photoN++; u.uPhoto.value = 1; u.uBlend.value = 1 / Math.min(photoN, 4096); }
        else { photoN = 0; u.uPhoto.value = 0; u.uBlend.value = 0.1; }
        pass.render(renderer, taaMat, histB);
        const t = histA; histA = histB; histB = t;
        src = histA.texture; reset = 0;
      } else {
        copyMat.uniforms.uLit.value = litRT.texture;
        pass.render(renderer, copyMat, histA);
        src = histA.texture;
      }
      finalMat.uniforms.uOnceVP.value.copy(P.kesme ? curVP : prevVP); P.kesme = false;
      prevVP.copy(curVP); boatPrev.copy(boatMatrix); if (P.filo) for (const o of P.filo) o.once.copy(o.g.matrixWorld);
      // bloom
      let bloomTex = null;
      if (P.bloomOn && bloom.length) {
        preMat.uniforms.uSrc.value = src; preMat.uniforms.uTexel.value.set(1 / ow, 1 / oh);
        pass.render(renderer, preMat, bloom[0]);
        for (let i = 1; i < bloom.length; i++) {
          downMat.uniforms.uSrc.value = bloom[i - 1].texture; downMat.uniforms.uTexel.value.set(1 / bloom[i - 1].width, 1 / bloom[i - 1].height);
          pass.render(renderer, downMat, bloom[i]);
        }
        let up = bloom[bloom.length - 1];
        for (let i = bloom.length - 2; i >= 0; i--) {
          upMat.uniforms.uSrc.value = up.texture; upMat.uniforms.uAdd.value = bloom[i].texture; upMat.uniforms.uTexel.value.set(1 / up.width, 1 / up.height);
          pass.render(renderer, upMat, bloomUp[i]);
          up = bloomUp[i];
        }
        bloomTex = up.texture;
      }
      // göz uyumu: kaba parlaklık haritası, pozlama, güneşin ekrandaki yeri
      const tel = P.tel && !P.photo ? 1 : 0, fu = finalMat.uniforms; fu.uTel.value = tel; fu.uDerin.value = sceneRT.depthTexture; fu.uYerel.value = yerA.texture; fu.uPoz.value = pozA.texture; fu.uSharp.value = 0.80;
      if (tel) {
        yerMat.uniforms.uSrc.value = src; yerMat.uniforms.uAd.value.set(1 / yerA.width, 1 / yerA.height); pass.render(renderer, yerMat, yerA);
        ybMat.uniforms.uSrc.value = yerA.texture; ybMat.uniforms.uAd.value.set(1 / yerA.width, 1 / yerA.height); pass.render(renderer, ybMat, yerB); ybMat.uniforms.uSrc.value = yerB.texture; ybMat.uniforms.uAd.value.set(2 / yerA.width, 2 / yerA.height); pass.render(renderer, ybMat, yerA);
        const now = performance.now(), dt = Math.min(0.2, (now - pozT) / 1000); pozT = now; pozMat.uniforms.uSrc.value = yerA.texture; pozMat.uniforms.uOnce.value = pozA.texture; pozMat.uniforms.uHiz.value = pozYeni || P.anlikPoz ? 1 : 1 - Math.exp(-dt * 1.5); pozYeni = 0; pass.render(renderer, pozMat, pozB); { const q = pozA; pozA = pozB; pozB = q; } fu.uPoz.value = pozA.texture;
        const K = U.uKeyDir.value; gv.set(camera.position.x + K.x * 2e4, camera.position.y + K.y * 2e4, camera.position.z + K.z * 2e4, 1).applyMatrix4(curVP); const on = gv.w > 0 && K.y > -0.02, x = gv.x / gv.w * 0.5 + 0.5, y = gv.y / gv.w * 0.5 + 0.5; fu.uGunes.value.set(x, y, on && x > -0.3 && x < 1.3 && y > -0.3 && y < 1.3 ? 1 : 0, (1 - 0.93 * fu.uNight.value) * P.parlama);
        const kc = U.uKeyColor.value, m = Math.max(kc.x, kc.y, kc.z, 1e-4); fu.uGunRenk.value.set(kc.x / m, kc.y / m, kc.z / m);
      }
      fu.uBoy.value.set(ow, oh);
      finalMat.uniforms.uSrc.value = src; finalMat.uniforms.uBloom.value = bloomTex || src;
      finalMat.uniforms.uBloomK.value = bloomTex ? P.bloomK : 0; finalMat.uniforms.uTexel.value.set(1 / ow, 1 / oh);
      pass.render(renderer, finalMat, null);
      camera.clearViewOffset(); camera.updateProjectionMatrix();
      // parçacık katmanı: biriktirmeden sonra, kaydırmasız kamerayla doğrudan ekrana
      if (P.overlay && P.overlay.mesh.visible) {
        const u = P.overlay.material.uniforms;
        u.uDepth.value = sceneRT.depthTexture; u.uOutSize.value.set(ow, oh);
        renderer.setRenderTarget(null);
        renderer.render(P.overlay.scene, camera);
      }
    },
    finalMat, hist: () => histA, get exposure() { return U.uExposure.value; },
  };
  return P;
}
