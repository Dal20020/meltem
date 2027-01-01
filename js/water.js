// Okyanus: kameraya bağlı kutupsal ızgara, dalga tayfından gelen yer değiştirme (binlerce bileşen, ocean.js),
// piksel başına dalga eğimleri, fiziksel tabanlı su gölgelendirmesi (Fresnel, GGX güneş parlaması, alt yüzey saçılması),
// kırılan tepelerin ardında kalan köpük, ışın izlemeli tekne yansıması / gölgesi / su altı görünümü ve dümen suyu haritası.
import { THREE, U, uni, pick, FS_VERT } from './lib.js';
import { OCEAN_VERT_GLSL, OCEAN_FRAG_GLSL, OCEAN_COMP_GLSL, OC_UNIS } from './waves.js';
import { RT_GLSL, RT_UNIS } from './rt.js';
import { SHORE_GLSL, REL_L } from './relief.js';
import { GEMI_GLSL } from './gemiler.js';

const NA = 176, NR = 448, R0 = 4.0, RK = 8.41;

const VERT = OCEAN_VERT_GLSL + GEMI_GLSL + /* glsl */`
uniform vec3 uGridOrigin; uniform float uGridYaw, uGridHalf, uTime; uniform vec2 uGridSpace;
uniform sampler2D uGeoTex; uniform vec4 uGeoUV;
varying vec3 vP0; varying vec3 vWorld;
void main() {
  float t = position.y;
  float r = ${R0.toFixed(1)} * (exp(${RK.toFixed(2)} * t) - 1.0);
  if (t > 0.9999) r = 70000.0;
  float ang = uGridYaw + position.x * uGridHalf;
  vec2 xz = uGridOrigin.xz + r * vec2(sin(ang), -cos(ang));
  float spacing = max((r + ${R0.toFixed(1)}) * uGridSpace.x, r * uGridHalf * uGridSpace.y);
  // dalga alanlarından yer değiştirme: ızgara aralığından kısa dalgalar süzülür (uzakta yalnız uzun dalgalar geometriyi oynatır)
  // kıyıya yaklaştıkça dalga söner (fizikle aynı bağıntı); teknenin izi sönmez
  float att = mix(uAtt.x, 1.0, smoothstep(8.0, uAtt.y, textureLod(uGeoTex, xz * uGeoUV.z + uGeoUV.xy, clamp(log2(max(spacing / uGeoUV.w, 1.0)), 0.0, 7.0)).g));
  vec3 disp = ocDisp(xz, spacing, att);
  vP0 = vec3(xz.x, 0.0, xz.y);
  disp.y += gemiDalga(xz, spacing).x;      // geçen gemilerin ve teknelerin dalgası
  vWorld = vP0 + disp;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const FRAG = 'precision highp sampler2DArray;\n#define TEKNE_YANSI\n' + OCEAN_FRAG_GLSL + RT_GLSL + /* glsl */`
uniform float uTime, uNight, uHs, uCapMss, uFoamJ, uGustScale, uWakeSize, uBoatSpeed, uWindKn;
uniform float uReflOn, uNormalOn, uPBROn, uTexOn, uCloud, uCloudK;
uniform vec3 uKeyDir, uKeyColor, uSkyAmb, uWaterAlb, uShallowAlb;
uniform vec2 uGustOff, uWindVec, uWakeOrigin, uCloudWind;
uniform sampler2D uEnvTex, uNoiseTex, uFoamTex, uGustTex, uWakeTex, uGeoTex, uGeoNrm;
uniform vec4 uGeoUV; uniform vec2 uPA[9];
${SHORE_GLSL}
${GEMI_GLSL}
uniform vec4 uPLPos[6]; uniform vec3 uPLCol[6];
varying vec3 vP0; varying vec3 vWorld;
const float PI = 3.14159265;

// tamsayı karma: büyük koordinatlarda da düzgün (sin tabanlı karma telefonda çizgi çizgi bozulur)
vec2 hashCell(ivec2 c, int t) {
  uvec3 v = uvec3(c, t) * uvec3(1664525u, 22695477u, 2891336453u) + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x;
  return vec2(v.xy & 65535u) / 65535.0;
}
vec2 equirectUV(vec3 d) { return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); }
float ggxSpec(vec3 N, vec3 V, vec3 L, float a2, float NoV) {
  vec3 H = normalize(V + L);
  float NoH = max(dot(N, H), 0.0), NoL = max(dot(N, L), 0.0), VoH = max(dot(V, H), 0.0);
  float d = NoH * NoH * (a2 - 1.0) + 1.0;
  float D = a2 / (PI * d * d);
  float Fh = 0.02 + 0.98 * pow(1.0 - VoH, 5.0);
  float vis = 0.5 / (NoL * sqrt(NoV * NoV * (1.0 - a2) + a2) + NoV * sqrt(NoL * NoL * (1.0 - a2) + a2) + 1e-4);
  return D * vis * Fh * NoL;
}

// Kıyının, evlerin, rıhtımın ve bağlı teknelerin sudaki yansıması: yansıyan ışın yükseklik haritalarında (arazi kareleri + yapı, ağaç ve tekne
// haritası) yürütülür, çarptığı yer ikiye bölerek inceltilir. Rengi bir önceki karede o noktanın ekrandaki yerinden okunur; ekranda yoksa
// (ya da önünde kendi teknemiz varsa) eğimi ve örtüsüyle aydınlatılır. w: örtme oranı.
uniform sampler2D uOccTex, uEkran; uniform vec4 uOccUV; uniform mat4 uEkranVP; uniform float uEkranOn;
float ustYuk(vec3 q, float t, out vec4 g, out float ho) {
  int l0 = t < 70.0 ? 0 : t < 260.0 ? 1 : 2; g = vec4(-100.0);
  for (int l = l0; l < ${REL_L}; l++) { vec2 u = (q.xz - uRelO[l].xy) * uRelO[l].z; if (max(abs(u.x - 0.5), abs(u.y - 0.5)) < 0.485) { g = textureLod(uRelTex, vec3(u, uRelO[l].w), 0.0); break; } }
  vec2 o = (q.xz - uOccUV.xy) * uOccUV.z; ho = uOccUV.w > 0.5 && max(abs(o.x), abs(o.y)) < 0.49 ? textureLod(uOccTex, o + 0.5, 0.0).r : -1.0; return max(g.x, ho);
}
vec4 landRefl(vec3 P, vec3 R, vec3 keyC, float jit) {
  float t = 0.55 + 0.35 * jit, tp = 0.0; vec4 g; float ho;
  for (int i = 0; i < 18; i++) {
    vec3 q = P + R * t; if (q.y > 170.0) break; float top = ustYuk(q, t, g, ho);
    if (top > 0.3 && top > q.y) {
      float a = tp, b = t; for (int k = 0; k < 4; k++) { float m = 0.5 * (a + b), h2; vec4 g2; vec3 qm = P + R * m; float h = ustYuk(qm, m, g2, h2); if (h > 0.3 && h > qm.y) { b = m; g = g2; ho = h2; } else a = m; } q = P + R * b;
      if (uEkranOn > 0.5) { vec4 c = uEkranVP * vec4(q, 1.0); vec2 u = c.xy / max(c.w, 1e-3) * 0.5 + 0.5; if (c.w > 0.0 && min(u.x, u.y) > 0.002 && max(u.x, u.y) < 0.998) { vec4 s = textureLod(uEkran, u, 0.0); if (s.a < 0.2) return vec4(s.rgb, 1.0); } }
      vec4 nc = textureLod(uGeoNrm, q.xz * uGeoUV.z + uGeoUV.xy, 0.0); vec3 n = normalize(vec3(-g.z, 1.0, -g.w)), al = mix(mix(vec3(0.30, 0.265, 0.205), vec3(0.052, 0.068, 0.030), clamp(nc.b * 1.3, 0.0, 1.0)), vec3(0.52, 0.49, 0.44), max(nc.a * 0.8, step(g.x + 1.0, ho) * nc.a));
      al *= mix(vec3(0.35), vec3(1.0), smoothstep(0.5, 1.8, q.y)); return vec4(al * (keyC * max(dot(n, uKeyDir), 0.0) * 0.3183 + uSkyAmb * (0.5 + 0.4 * n.y)), 1.0);
    }
    tp = t; t *= 1.47;
  }
  return vec4(0.0);
}
// Kendi teknemiz: yansıyan ışın gerçek gövde formuna kadar yürütülür, borda suya değdiği yerde yansımaya başlar. Rengi önceki karede o noktanın
// ekrandaki yerinden okunur: isim, su hattı, bordadaki ışık ağı, vardavela ve ekip de suda görünür. Ekranda yoksa boyasıyla aydınlatılır.
vec4 ekranTekne(vec3 q) {
  if (uEkranOn < 0.5) return vec4(0.0); vec4 c = uEkranVP * vec4(q, 1.0); vec2 u = c.xy / max(c.w, 1e-3) * 0.5 + 0.5; if (c.w <= 0.0 || min(u.x, u.y) < 0.002 || max(u.x, u.y) > 0.998) return vec4(0.0);
  vec4 s = textureLod(uEkran, u, 0.0); return s.a > 0.75 ? vec4(s.rgb, 1.0) : vec4(0.0);
}
vec4 tekneYansi(vec3 p, vec3 R, vec3 keyCol, vec3 amb) {
  if (uRTOn < 0.5 || !rtNearBoat(p, R, 0.0)) return vec4(0.0);
  vec3 lo = (uBoatInv * vec4(p, 1.0)).xyz, ld = mat3(uBoatInv) * R; float yn = lo.x >= 0.0 ? 1.0 : -1.0, yx = -ld.x * yn, t = 0.02 * uBoatK;      // yx: bordaya yaklaşma
  if (abs(lo.x) > 1.34) { if (yx <= 1e-4) return vec4(0.0); t = max(t, (abs(lo.x) - 1.34) / yx); }
  float y0 = lo.y + ld.y * t; bool dolu = false; vec3 q = lo;
  if (y0 < 1.30) for (int i = 0; i < 11; i++) {
    q = lo + ld * t; float s = (3.55 - q.z) / 7.6, sc = clamp(s, 0.006, 0.994); if (q.y > hullSheer(sc) + 0.05 || abs(q.x) > 1.6 || q.x * yn < -0.02) break;
    float w = hullHalfWidth(sc, max(q.y, 0.0)), d = max(w > 0.0 ? abs(q.x) - w : abs(q.x) + 0.05, max(s - 0.994, 0.006 - s) * 7.6); if (d < 0.014) { dolu = true; break; } t += d * uBoatK * 0.92;      // gövdenin olmadığı yerde (eğik başın önü) orta çizgi duvar sayılmaz
  }
  if (dolu) {
    vec4 e = ekranTekne(p + R * t); if (e.a > 0.5) return e; vec3 nw = normalize(vec3(yn, -0.30, 0.0) * mat3(uBoatInv)), alb = q.y > 0.145 ? uHullCol : vec3(0.05, 0.09, 0.17);
    return vec4(alb * (keyCol * (max(dot(nw, uKeyDir), 0.0) * 0.30 + 0.05) + amb * 1.5), 1.0);
  }
  // güverte üstü: kamara, vardavela, ekip. Borda hizasındaki düşey düzlemde okunur
  if (yx > 0.02) { float tp = (abs(lo.x) - 0.55) / yx; vec3 k = lo + ld * tp; if (tp > 0.0 && k.y > 0.7 && k.y < 2.5 && k.z > -4.1 && k.z < 3.6) { vec4 e = ekranTekne(p + R * tp); return vec4(e.rgb, e.a * 0.96); } }
  return vec4(0.0);
}
// yapıların ve bağlı teknelerin suya düşen gölgesi
float suGolge(vec3 p, float jit) {
  if (uOccUV.w < 0.5 || uKeyDir.y < 0.03) return 1.0; vec2 o = (p.xz - uOccUV.xy) * uOccUV.z; if (max(abs(o.x), abs(o.y)) > 0.48) return 1.0; float v = 1.0, t = 0.5 + 0.5 * jit;
  for (int i = 0; i < 8; i++) { vec3 q = p + uKeyDir * t; v = min(v, clamp((q.y - textureLod(uOccTex, (q.xz - uOccUV.xy) * uOccUV.z + 0.5, 0.0).r) / (0.25 + t * 0.06) + 1.0, 0.0, 1.0)); t *= 1.7; } return v;
}

void main() {
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  vec2 p = vP0.xz;
  float fp = max(length(dFdx(p)), length(dFdy(p)));

  // teknenin içindeki suyu ayıkla, bordaya uzaklığı bul
  float hullD = 9.0, hullS = 0.5;
  vec3 bl = (uBoatInv * vec4(vWorld, 1.0)).xyz;
  if (abs(bl.x) < 4.5 && abs(bl.z + 0.25) < 6.5) {
    hullS = (3.55 - bl.z) / 7.6;
    float hw = hullHalfWidth(hullS, bl.y);
    if (hw > 0.0) {
      hullD = abs(bl.x) - hw;
      if (hullD < -0.02 && bl.y < hullSheer(hullS) + 0.03) discard;
    }
  }

  vec2 shr = shoreAt(p); float sdw = shr.y;                       // girintili kıyıya uzaklık ve dip (arazi çizimiyle aynı kaynak)
  float att = mix(uAtt.x, 1.0, smoothstep(8.0, uAtt.y, sdw));

  // sağanak lekeleri: fizikle aynı alan. Kısa dalgalar rüzgâra saniyeler içinde uyar: sağanakta büyür, sakin lekede söner.
  float gust = texture(uGustTex, (vWorld.xz - uGustOff) * uGustScale).r;
  float gk = mix(0.72, 1.36, smoothstep(0.2, 0.85, gust));

  // dümen suyu haritası: karışmış su çırpıntıyı bastırır (teknenin ardındaki düz iz), köpük yalnız yoğun yerde kalır
  vec2 wuv = (vWorld.xz - uWakeOrigin) / uWakeSize + 0.5;
  float wk = 0.0;
  if (wuv.x > 0.01 && wuv.x < 0.99 && wuv.y > 0.01 && wuv.y < 0.99) wk = texture(uWakeTex, wuv).r;
  float calm = 1.0 - 0.6 * clamp(wk * 1.6, 0.0, 1.0);

  // Dalgalar: dört ölçekteki dalga alanlarından eğim, sıkışma ve pikselin altında kalan dalgaların eğim varyansı.
  // Uzaklaştıkça dokular kendiliğinden süzülür: seçilemeyen dalgalar eğim olmaktan çıkar, yüzeyin pürüzüne (parlamanın genişliğine) döner.
  vec4 oc = ocWaves(p, gk * calm * uNormalOn, att);
  vec2 slope = oc.xy; vec3 gi = gemiIzi(p, texture(uNoiseTex, p * 0.031 + uPA[5]).g); slope += gemiDalga(p, fp * 0.6).yz * uNormalOn;      // geçen gemilerin izi (js/gemiler.js)
  float pinch = oc.z, h = vWorld.y;
  float mss = oc.w + uCapMss * gk * gk * calm * calm + wk * wk * 0.03 + (1.0 - uNormalOn) * 0.02;

  // Kırılan tepeler: yüzey kendi üstüne sıkıştığı yerde (dalga dikleşip devrilirken) köpük doğar. Tekne çevresinde köpük
  // haritasından okunur (kırılan tepe ardında birkaç saniye iz bırakır, yayılır ve söner); haritanın dışında anlık sıkışmadan.
  // Uzakta tek tek dalgalar seçilemez; pikselin altında kalan sıkışmanın dağılımından, yavaşça değişen bir gürültü alanıyla örnek
  // alınır: sert havada ufka doğru tek tük beyaz atlar belirir ve söner (oranı, yakındaki köpük oranıyla aynıdır).
  float fgs = (texture(uNoiseTex, p * 0.011 + uPA[5]).a + texture(uNoiseTex, p * 0.023 - uPA[5] * 1.3 + 0.37).g - 1.0) * 4.5;
  float dCap = 0.8 * smoothstep(uFoamJ - 0.08, uFoamJ + 0.04, pinch + 0.76 * sqrt(oc.w) * fgs);
  vec2 fuv = (p - uWakeOrigin) / uWakeSize + 0.5;
  float fin = 1.0 - smoothstep(0.10, 0.46, length(fuv - 0.5));      // daire biçiminde, geniş geçiş: haritanın sınırı seçilmez
  if (fin > 0.0) dCap = max(dCap, texture(uWakeTex, fuv).g * (0.9 - 0.45 * smoothstep(18.0, 40.0, uWindKn)) * fin);      // kırılan tepe her yerde aynı ölçüyle çizilir; harita yakında ardında kalan izi ekler

  vec3 N = normalize(vec3(-slope.x, max(1.0 - pinch, 0.25), -slope.y));
  float NoV = dot(N, V);
  if (NoV < 0.03) { N = normalize(N + V * (0.03 - NoV)); NoV = 0.03; }
  float a2 = clamp(mss, 0.0005, 0.45);
  float sig = sqrt(a2);
  vec3 R = reflect(-V, N);
  if (R.y < 0.02) { R.y = 0.04 - R.y; R = normalize(R); }
  float F = 0.02 + 0.98 * pow(1.0 - NoV, 5.0 * exp(-2.69 * sig)) / (1.0 + 22.7 * pow(sig, 1.5));

  // gölgeler: bulut gölgesi + ışın izlemeli tekne gölgesi
  vec2 cuv = (vWorld.xz - cameraPosition.xz) / 1500.0 + uKeyDir.xz / max(uKeyDir.y, 0.12) + uCloudWind * uTime;
  float cn = texture(uNoiseTex, cuv * 0.11).r * 0.56 + 0.215;
  float covT = mix(0.80, 0.30, uCloud);
  float cloudSh = 1.0 - uCloudK * smoothstep(covT, covT + 0.22, cn);
  float shB = rtShadow(vWorld + vec3(0.0, 0.03, 0.0), uKeyDir, gl_FragCoord.xy, 15);
  float jg = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uFrame, vec2(0.06711056, 0.00583715)))); if (sdw < 90.0) cloudSh *= suGolge(vWorld, jg);
  float sh = shB * cloudSh;
  // Teknenin gölgesi derin suda soluktur: suyun rengi yüzeyden değil, metrelerce derinlikten saçılan ışıktan gelir ve gölgenin
  // altındaki su yanlardan aydınlanır. Gölge asıl güneş parlamasını ve köpüğü keser.
  float shBody = cloudSh * mix(1.0, shB, 0.36);
  float ao = 1.0 - 0.55 * exp(-max(hullD, 0.0) * 1.5);

  // yansıma: gök haritası + ışın izlenen nesneler
  vec3 refl = uReflOn > 0.5 ? texture(uEnvTex, equirectUV(R)).rgb : uSkyAmb;
  if (uReflOn > 0.5 && sdw < 1500.0 && dist < 6000.0 && R.y < 0.62) {
    vec3 Vy = normalize(vec3(V.x, 0.0, V.z)), Rl = reflect(-V, normalize(N + vec3(0.0, sig * 0.35, 0.0) + Vy * (jg - 0.5) * sig * 0.55)); if (Rl.y < 0.015) { Rl.y = 0.03 - Rl.y; Rl = normalize(Rl); }
    vec4 lr = landRefl(vWorld, Rl, uKeyColor * cloudSh, jg); refl = mix(refl, lr.rgb, lr.a * 0.94);
  }
  if (uReflOn > 0.5 && dist < 900.0) {
    // tekne, yelken ve nesnelerin yansıması: piksel altında kalan çırpıntı yansıyan ışını koni gibi dağıtır (js/rt.js)
    // En ince kırışıklar tek tek ayna gibi davranmaz, yansımayı bulandırır: ışın onlarsız eğimden çıkar, varyansları koniye eklenir (yoksa yelkenin yansıması kum gibi benek benek olur)
    vec2 kaba = slope - ocInce * 0.9; vec3 Ry = reflect(-V, normalize(vec3(-kaba.x, max(1.0 - pinch, 0.25), -kaba.y))); if (Ry.y < 0.02) { Ry.y = 0.04 - Ry.y; Ry = normalize(Ry); }
    float sgy = sqrt(min(a2 + ocInceV * 0.8, 0.45));
    vec4 rr = rtTrace(vWorld + vec3(0.0, 0.03, 0.0), Ry, uKeyDir, uKeyColor * cloudSh, uSkyAmb, sgy * (0.55 + 0.55 * NoV));
    refl = refl * ao * (1.0 - rr.a) + rr.rgb; vec4 tk = tekneYansi(vWorld + vec3(0.0, 0.015, 0.0), normalize(mix(Ry, R, 0.25)), uKeyColor * cloudSh, uSkyAmb); refl = mix(refl, tk.rgb, tk.a);
  } else refl *= ao;

  // su gövdesi: derin/sığ su rengi, alt yüzey saçılması
  // kıyı: sığ su rengi ve kıyı köpüğü (kıyıya uzaklık alanından; derinlik gerçek harita derinliği değil, uzaklıktan türetilir)
  // derinlik: yakında dip haritasından (kıyı dikse derin, kumsalsa sığ), uzakta yalnız kıyıya uzaklıktan
  float depth = mix(max(-shr.x, 0.0), 120.0 * (1.0 - exp(-max(sdw, 0.0) / 1400.0)), smoothstep(700.0, 1800.0, length(vWorld.xz - cameraPosition.xz)));
  float shallow = exp(-depth * 0.20);
  float shore = 0.0, kapa = 1.0 - smoothstep(8.0, 260.0, textureLod(uGeoTex, p * uGeoUV.z + uGeoUV.xy, 0.0).g);      // kapa: koy ve liman içi (1), açık su (0)
  if (sdw < 70.0) {
    float sn = textureLod(uNoiseTex, p * 0.02, clamp(log2(fp * 5.12), 0.0, 8.0)).g;
    float band = smoothstep(0.55, 0.95, sin(sdw * 0.9 - uTime * 1.1 + sn * 7.0) * 0.5 + 0.5);
    shore = exp(-max(sdw, 0.0) / (3.0 + 7.0 * clamp(uHs, 0.1, 1.6))) * (0.35 + 0.65 * band) * clamp(0.35 + uHs, 0.0, 1.0) * mix(1.0, 0.45, kapa) + smoothstep(mix(2.5, 0.7, kapa), 0.0, sdw) * (0.22 + 0.78 * clamp(uHs * 1.3, 0.0, 1.0)) * mix(1.0, 0.55, kapa);      // limanda rıhtım dibinde yalnız ince bir ıslak çizgi
  }
  // Sığda kırılan dalga: dalga, yüksekliği su derinliğine yaklaşınca dikleşip kırılır (kırılma ölçütü H ≈ 0,8 d). Resif ve batık kaya
  // bununla belli olur: üstünde beyaz su yanıp söner. Kırılan suyun içi hava kabarcıklıdır.
  float kir = 0.0;
  if (depth < 8.0 && dist < 2500.0) {
    float Hy = uHs * mix(0.22, 1.0, smoothstep(8.0, 260.0, textureLod(uGeoTex, p * uGeoUV.z + uGeoUV.xy, 0.0).g)), q = depth / max(Hy * 1.15, 0.05), tep = smoothstep(-0.05, 0.75, h / max(Hy, 0.08));      // koyda ve kıyı ardında dalga küçülür
    kir = smoothstep(2.3, 0.8, q) * (0.12 + 0.88 * tep) * smoothstep(0.05, 0.22, Hy); shore = max(shore, kir * 0.96);
  }
  vec3 Ein = uKeyColor * max(uKeyDir.y, 0.0) * shBody + uSkyAmb * PI * 0.62 * ao;
  vec3 alb = mix(uWaterAlb, uShallowAlb, shallow * shallow * 0.35);
  alb = mix(alb, vec3(0.030, 0.150, 0.155), clamp(wk * 0.75 + dCap * 0.5 + kir * 0.55 + gi.x * 0.5, 0.0, 1.0));          // dümen suyu ve kırılan tepe: hava kabarcıklı su açık turkuaz
  vec3 body = alb * Ein * 0.3183;
  // Sığda dip görünür: kum, taş ve deniz çayırı. Işık suya iner ve göze döner; su önce kırmızıyı yutar, kum üstü turkuaz olur.
  // Dalgalar mercek gibidir: dipte ışık ağı dolaşır.
  float liman = kapa * smoothstep(0.03, 0.17, textureLod(uGeoNrm, p * uGeoUV.z + uGeoUV.xy, 3.5).a);      // kent limanı: dipte çamur ve yosun, su bulanık ve yeşile çalar
  body *= mix(vec3(1.0), vec3(0.92, 1.04, 0.86), liman);
  if (depth < 24.0 && uTexOn > 0.5) {
    float cosW = sqrt(1.0 - (1.0 - NoV * NoV) * 0.5625); vec3 T3 = exp(-vec3(0.36, 0.080, 0.056) * depth * (1.0 + 1.0 / max(cosW, 0.4)) * mix(1.0, 1.7, uCloud * uCloud) * mix(1.0, 1.35, kapa) - vec3(0.10, 0.055, 0.13) * depth * liman);
    vec2 pb = p - V.xz * (depth * 0.75 / max(cosW, 0.4)) + slope * depth * 0.35; float lb = clamp(log2(fp * 5.12), 0.0, 8.0);
    float b1 = textureLod(uNoiseTex, vec2(pb.x * 0.0066 + pb.y * 0.0047, pb.y * 0.0066 - pb.x * 0.0047) + (textureLod(uNoiseTex, pb * 0.0113 + 0.4, max(lb - 1.0, 0.0)).rb - 0.5) * 0.11, max(lb - 1.4, 0.0)).g, b2 = textureLod(uNoiseTex, pb * 0.034 + 0.57, lb).r, b3 = textureLod(uNoiseTex, pb * 0.21, min(lb + 2.6, 8.0)).a;
    vec3 bot = mix(vec3(0.46, 0.42, 0.33), vec3(0.17, 0.155, 0.12), smoothstep(0.46, 0.58, b2 * 0.6 + b3 * 0.4 + (1.0 - smoothstep(1.0, 9.0, depth)) * 0.10)); bot = mix(bot, vec3(0.030, 0.044, 0.022), smoothstep(0.50, 0.56, b1 * 0.7 + b2 * 0.3) * smoothstep(1.6, 4.5, depth) * 0.92); bot *= (0.80 + 0.40 * b3) * mix(1.0, 0.58, kapa); bot = mix(bot, vec3(0.098, 0.094, 0.066) * (0.72 + 0.56 * b2), liman * 0.78);
    float ca = (1.0 - smoothstep(0.02, 0.35, fp)) * (1.0 - smoothstep(3.0, 11.0, depth)) * smoothstep(0.25, 0.9, depth);
    if (ca > 0.0) { float k1 = textureLod(uNoiseTex, pb * 0.16 + vec2(uTime * 0.021, -uTime * 0.013), 0.0).g, k2 = textureLod(uNoiseTex, pb * 0.19 - vec2(uTime * 0.017, uTime * 0.024) + 0.5, 0.0).a; bot *= 1.0 + ca * (0.95 * exp(-abs(k1 - k2) * mix(19.0, 9.0, smoothstep(1.0, 7.0, depth))) - 0.34) * sh * mix(0.55, 1.0, smoothstep(0.15, 0.6, uKeyDir.y)); }
    body = body * (1.0 - T3) + bot * T3 * Ein * 0.3183 * 0.92;
  }
  float crest = smoothstep(-0.15, 0.9, h / max(uHs, 0.12));
  float sss = pow(max(dot(V, -normalize(uKeyDir + N * 0.5)), 0.0), 3.0) * crest;
  body += vec3(0.015, 0.20, 0.17) * uKeyColor * (0.3183 * sss * sh * 0.55);
  // tepeler ince ve aydınlık, çukurlar koyu: kapalı havada da dalganın biçimi okunur
  float big = smoothstep(0.5, 2.2, uHs);
  body *= mix(1.0, 0.62 + 0.95 * crest * crest, big);
  body += vec3(0.006, 0.050, 0.046) * uSkyAmb * (crest * crest * crest * big * 2.2);
  if (hullD < 3.0) {
    vec4 und = rtUnder(vWorld, refract(-V, N, 0.75), uKeyColor * sh, uSkyAmb);
    body = mix(body, und.rgb, und.a);
  }

  // güneş / ay parlaması ve yerel ışıkların sudaki izleri
  float specB = ggxSpec(N, V, uKeyDir, a2, NoV);
  // Güneş pulları: piksel altındaki küçük yüzlerden yalnız güneşi tam göze yansıtanlar parlar. Her hücre (bir buçuk piksel kadar)
  // çırpıntı dağılımından rastgele bir eğim alır ve saniyede birkaç kez değişir; ortalaması geniş parlamayla aynı enerjidedir.
  float gcs = max(0.045, fp * 1.6);
  ivec2 gcell = ivec2(floor(p / gcs));
  vec2 gph = hashCell(gcell, 7919);
  vec2 grn = hashCell(gcell, int(floor(uTime * 4.5 + gph.x * 8.0)));
  float grr = sqrt(-2.0 * log(max(grn.x, 1e-4))), gra = 6.2831853 * grn.y;
  vec2 gsl = slope + vec2(cos(gra), sin(gra)) * (grr * sqrt(a2 * 0.5));
  vec3 Ng = normalize(vec3(-gsl.x, max(1.0 - pinch, 0.25), -gsl.y));
  float specG = ggxSpec(Ng, V, uKeyDir, 0.0010, max(dot(Ng, V), 0.03));
  vec3 spec = uKeyColor * mix(specB, specG, 0.72 * uNormalOn * smoothstep(0.01, 0.13, specB)) * sh * (1.0 - 0.38 * uNight);      // ay yakamozu güneşinki kadar keskin patlamaz; parlamanın eteğinde tek tük pul yerine düzgün geçiş (yoksa deniz paslı benekli görünür)
  if (uNight > 0.02) {
    for (int i = 0; i < 6; i++) {
      vec4 pl = uPLPos[i];
      if (pl.w <= 0.0) continue;
      vec3 Lv = pl.xyz - vWorld; float d2 = dot(Lv, Lv);
      float sec = 1.0;      // borda fenerleri kesimlidir: kırmızı yalnız iskele, yeşil yalnız sancak tarafındaki suyu aydınlatır
      if (i == 1 || i == 2) { float lx = (uBoatInv * vec4(vWorld, 1.0)).x; sec = smoothstep(0.0, 0.5, i == 1 ? -lx : lx); }
      spec += uPLCol[i] * sec * ggxSpec(N, V, Lv * inversesqrt(d2), max(a2, 0.004), NoV) / (d2 + 1.0);
    }
  }

  vec3 col;
  if (uPBROn > 0.5) col = mix(body, refl, F) + spec;
  else col = body * 1.6 + refl * 0.22;

  // Köpük: kırılan tepeler, dümen suyu, borda ve kıyı. Her kaynak bir yoğunluk verir; toplam yoğunluk hücresel dantel dokuyla
  // eşiklenir: taze köpük yoğun ve parlaktır, eskidikçe incelir, bir ağ gibi açılır ve dağılır. Hiçbir köpük düz beyaz leke değildir.
  float wc = clamp((uWindKn - 11.0) / 21.0, 0.0, 1.0);
  vec2 pw = vec2(dot(p, uWindVec), dot(p, vec2(-uWindVec.y, uWindVec.x)));
  float streak = max(wc - 0.40, 0.0) * 0.92 * smoothstep(0.50, 0.80, texture(uNoiseTex, pw * vec2(0.0035, 0.045) + uPA[6]).g * 0.72 + texture(uNoiseTex, pw * vec2(0.011, 0.150) + uPA[7]).a * 0.28);
  float hullFoam = exp(-max(hullD, 0.0) * 4.5) * clamp(uBoatSpeed * 0.42, 0.0, 1.0) * (0.35 + 0.9 * smoothstep(0.5, 0.97, hullS));
  float dWake = clamp((wk - 0.22) * 1.25, 0.0, 0.75);
  // dantel dokusunun türevleri dalın dışında alınır (dalın içinde tanımsızdır: köpük kenarında yanlış kademe seçilir)
  vec2 fuvA = pw * vec2(0.13, 0.30) + uPA[7], fuvB = pw * vec2(0.55, 0.95) + 0.3 + uPA[8];
  vec4 fdA = vec4(dFdx(fuvA), dFdy(fuvA)), fdB = vec4(dFdx(fuvB), dFdy(fuvB));
  float dens = 1.0 - (1.0 - dCap) * (1.0 - dWake) * (1.0 - min(hullFoam, 0.85)) * (1.0 - min(shore * 0.9, 0.9)) * (1.0 - streak) * (1.0 - gi.x * 0.88);
  if (dens > 0.01) {
    // dantel dokusu: iki ölçek, rüzgâr boyunca uzamış (köpük rüzgârla şeritlenir)
    float ft = textureGrad(uFoamTex, fuvA, fdA.xy, fdA.zw).r * 0.6 + textureGrad(uFoamTex, fuvB, fdB.xy, fdB.zw).g * 0.4;
    if (uTexOn < 0.5) ft = 0.5;
    float th = 1.0 - dens, yk = 1.0 - smoothstep(0.03, 0.30, fp);
    // köpüğün kendi dokusu: kabarcık öbekleri kenarları kemirir, içinde delikler açar (yakında santim ölçeğinde çözülür)
    float f3 = textureGrad(uFoamTex, fuvB * 3.3 + 0.17, fdB.xy * 3.3, fdB.zw * 3.3).r, f4 = textureGrad(uFoamTex, fuvB.yx * 1.37 + 0.61, fdB.yx * 1.37, fdB.wz * 1.37).g, f5 = textureGrad(uFoamTex, fuvB * 9.1 + 0.43, fdB.xy * 9.1, fdB.zw * 9.1).g;
    float ftk = ft + ((f4 - 0.5) * 0.34 + (f3 - 0.5) * 0.46 + (f5 - 0.5) * 0.30) * yk;
    // kenar yumuşaklığı pikselin ayak iziyle büyür: uzakta tırtıklı kenar kalmaz
    float ew = 0.30 + clamp(fp * 0.45, 0.0, 0.20), lace = smoothstep(th - 0.06, th + ew, ftk) * (0.38 + 0.62 * smoothstep(0.05, 0.75, dens));
    // uzakta dantel seçilemez: örtü oranı kadar soluk beyazlık kalır
    float mask = mix(lace, dens * dens * 0.9, smoothstep(0.25, 1.1, fp));
    // suya karışmış hava: köpüğün altında ve çevresinde su sütlü, açık camgöbeğine döner
    col = mix(col, (uKeyColor * max(uKeyDir.y, 0.0) * (0.25 + 0.75 * sh) * 0.3183 + uSkyAmb * 0.8) * vec3(0.085, 0.245, 0.255), 0.42 * dens * dens * (1.0 - smoothstep(0.6, 2.0, fp)));
    // Köpük düz beyaz boya değildir: kabarcık yığını kabarıktır. Güneşe doğru komşu kalınlıkla karşılaştırıp yüzü aydınlatır, ardını gölgeler;
    // kalın yer aktır, incelen yerden altındaki su görünür. Aklık gerçek köpük aklığıdır (taze 0,72; eskimiş 0,4).
    vec2 sL = vec2(dot(uKeyDir.xz, uWindVec), dot(uKeyDir.xz, vec2(-uWindVec.y, uWindVec.x))); sL *= 1.0 / max(length(sL), 0.05);
    float f2 = textureGrad(uFoamTex, fuvA + sL * vec2(0.13, 0.30) * 0.10, fdA.xy, fdA.zw).r * 0.6 + textureGrad(uFoamTex, fuvB + sL * vec2(0.55, 0.95) * 0.045, fdB.xy, fdB.zw).g * 0.4;
    float rel = clamp((ft - f2) * 3.2 + (f3 - 0.5) * 0.9 + (f5 - 0.5) * 0.6, -0.65, 0.6) * (1.0 - smoothstep(0.08, 0.6, fp)), thick = smoothstep(th - 0.05, th + 0.72, ftk);
    vec3 Nf = normalize(mix(N, vec3(0.0, 1.0, 0.0), 0.35)); float ndl = max(dot(Nf, uKeyDir), 0.0);
    vec3 foamCol = mix(vec3(0.27, 0.35, 0.37), vec3(0.70, 0.71, 0.705), thick) * (uKeyColor * (0.10 + 0.90 * ndl) * (1.0 + rel) * (0.18 + 0.82 * sh) * 0.3183 + uSkyAmb * (0.92 + 0.62 * rel) * mix(0.66, 1.0, thick) * ao);
    col = mix(col, foamCol, mask);
  }
  gl_FragColor = vec4(col, 0.5);
}`;

const WAKE_FRAG = OCEAN_COMP_GLSL + /* glsl */`
uniform sampler2D uPrev, uGeoTex; uniform vec4 uGeoUV; uniform vec2 uShift, uOrigin; uniform float uDecay, uSize, uFrame, uFoamJ, uFoamE, uFoamFade; uniform vec2 uBlur;
uniform vec4 uStamp[8];
varying vec2 vUv;
void main() {
  vec2 uv = vUv + uShift;
  float prev = 0.0, pf = 0.0;
  if (uv.x > 0.006 && uv.x < 0.994 && uv.y > 0.006 && uv.y < 0.994) {
    vec2 px = vec2(1.0 / 512.0);
    vec2 c0 = texture(uPrev, uv).rg;
    // karışmış su ve köpük türbülansla yayılır ve seyrelir (yayılma kare hızından bağımsız: uBlur = yayılma katsayısı x süre / nokta²)
    vec2 n4 = texture(uPrev, uv + vec2(px.x, 0.0)).rg + texture(uPrev, uv - vec2(px.x, 0.0)).rg + texture(uPrev, uv + vec2(0.0, px.y)).rg + texture(uPrev, uv - vec2(0.0, px.y)).rg;
    prev = c0.r * (1.0 - 4.0 * uBlur.x) + n4.r * uBlur.x;
    pf = c0.g * (1.0 - 4.0 * uBlur.y) + n4.g * uBlur.y;
  }
  prev = prev * (1.0 - uDecay * 0.6) - uDecay * 0.022;
  vec2 wp = uOrigin + (vUv - 0.5) * uSize;
  float add = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 s = uStamp[i];
    if (s.w <= 0.0) continue;
    float d = length(wp - s.xy) / s.z;
    add = max(add, s.w * exp(-d * d * 2.4));
  }
  float dth = (fract(52.9829189 * fract(dot(gl_FragCoord.xy + uFrame * 3.7, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  float v = max(prev, add) + dth;
  // kırılan tepelerin köpüğü (yeşil kanal): sıkışma eşiği aşılınca doğar, birkaç saniyede söner
  float att = mix(uAtt.x, 1.0, smoothstep(8.0, uAtt.y, texture(uGeoTex, wp * uGeoUV.z + uGeoUV.xy).g));
  float fj = uFoamJ + uFoamE, gen = smoothstep(fj, fj + 0.10, ocComp(wp, uSize / 1024.0, att));      // harita noktasından ince dalgalar da sayılır: küçük kırılmalar benek benek köpük bırakır
  float foam = max(pf * (1.0 - uFoamFade) - uFoamFade * 0.04, gen) + dth;
  gl_FragColor = vec4(clamp(v, 0.0, 1.0), clamp(foam, 0.0, 1.0), 0.0, 1.0);
}`;

export function initWaterUniforms() {
  uni('uGridOrigin', new THREE.Vector3()); uni('uGridYaw', 0); uni('uGridHalf', 1); uni('uGridSpace', new THREE.Vector2(RK / NR, 2 / NA));
  uni('uAtt', new THREE.Vector2(0.22, 260)); uni('uHs', 0.5); uni('uCapMss', 0.004); uni('uFoamJ', 0.41); uni('uGustScale', 1 / 900); uni('uGustOff', new THREE.Vector2());
  uni('uWindVec', new THREE.Vector2(0, 1)); uni('uWindKn', 12); uni('uWakeOrigin', new THREE.Vector2()); uni('uWakeSize', 160); uni('uBoatSpeed', 0);
  uni('uReflOn', 1); uni('uNormalOn', 1); uni('uPBROn', 1); uni('uTexOn', 1); uni('uCloudK', 0.45);
  uni('uWaterAlb', new THREE.Vector3(0.0035, 0.034, 0.090)); uni('uShallowAlb', new THREE.Vector3(0.02, 0.15, 0.13));
  uni('uEnvTex', null); uni('uFoamTex', null); uni('uGustTex', null); uni('uWakeTex', null);
  const plp = [], plc = [], pa = [];
  for (let i = 0; i < 9; i++) pa.push(new THREE.Vector2());
  for (let i = 0; i < 6; i++) { plp.push(new THREE.Vector4(0, 0, 0, 0)); plc.push(new THREE.Vector3()); }
  uni('uPA', pa); uni('uPLPos', plp); uni('uPLCol', plc); uni('uEkran', null); uni('uEkranVP', new THREE.Matrix4()); uni('uEkranOn', 0);
}

export function createWater(renderer) {
  const pos = new Float32Array((NA + 1) * (NR + 1) * 3), idx = new Uint32Array(NA * NR * 6);
  let k = 0;
  for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { pos[k++] = i / NA * 2 - 1; pos[k++] = j / NR; pos[k++] = 0; }
  k = 0;
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) {
    const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: pick('uGridOrigin', 'uGridYaw', 'uGridHalf', 'uGridSpace', 'uTime', ...OC_UNIS, 'uNight', 'uHs', 'uCapMss', 'uFoamJ',
      'uGustScale', 'uGustOff', 'uWindVec', 'uWindKn', 'uWakeOrigin', 'uWakeSize', 'uBoatSpeed', 'uReflOn', 'uNormalOn', 'uPBROn', 'uTexOn', 'uCloud', 'uCloudK', 'uCloudWind',
      'uKeyDir', 'uKeyColor', 'uSkyAmb', 'uWaterAlb', 'uShallowAlb', 'uEnvTex', 'uNoiseTex', 'uFoamTex', 'uGustTex', 'uWakeTex', 'uGeoTex', 'uGeoNrm', 'uGeoUV', 'uRelTex', 'uRelO', 'uGmA', 'uGmB', 'uGmC', 'uPA', 'uPLPos', 'uPLCol', 'uOccTex', 'uOccUV', 'uEkran', 'uEkranVP', 'uEkranOn', ...RT_UNIS),
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 500;

  // dümen suyu haritası (ping-pong)
  const mk = () => new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  let wa = mk(), wb = mk();
  const stamps = []; for (let i = 0; i < 8; i++) stamps.push(new THREE.Vector4(0, 0, 1, 0));
  const wakeMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({ uPrev: { value: null }, uShift: { value: new THREE.Vector2() }, uOrigin: { value: new THREE.Vector2() }, uDecay: { value: 0 }, uFoamFade: { value: 0 }, uFoamE: { value: 0 }, uBlur: { value: new THREE.Vector2() }, uSize: U.uWakeSize, uFrame: U.uFrame, uStamp: { value: stamps } },
      pick('uOcO', 'uOcW', 'uOcD0', 'uOcD1', 'uOcD2', 'uWkD', 'uWkO', 'uWkC', 'uAtt', 'uFoamJ', 'uGeoTex', 'uGeoUV')),
    vertexShader: FS_VERT, fragmentShader: WAKE_FRAG, depthTest: false, depthWrite: false,
  });
  const origin = new THREE.Vector2(1e9, 0), texel = 160 / 512;
  const _d = new THREE.Vector3(), _c = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [-1, 0], [1, 0]];

  // desen kaymaları: rüzgârla sürüklenme (çift duyarlıkta biriktirilir) ve rüzgâr eksenli desenlerde başlangıç kayması
  const adv = []; for (let i = 0; i < 9; i++) adv.push([0, 0]);
  const rot = [0, 0];
  const fr = (v) => v - Math.floor(v);
  return {
    mesh, stamps,
    // wx, wz: rüzgârın estiği yöne birim vektör
    updatePatterns(dt, wx, wz) {
      const px = -wz, pz = wx;
      adv[0][0] += wx * 0.0015 * dt; adv[0][1] += wz * 0.0015 * dt;
      adv[1][0] -= wx * 0.003 * dt; adv[1][1] -= wz * 0.003 * dt;
      adv[2][0] += wx * 0.05 * dt; adv[2][1] += wz * 0.05 * dt;
      adv[3][0] += (px * 0.02 + wx * 0.11) * dt; adv[3][1] += (pz * 0.02 + wz * 0.11) * dt;
      adv[4][0] += wx * 0.012 * dt; adv[4][1] += wz * 0.012 * dt;
      adv[5][0] += wx * 0.012 * dt; adv[5][1] += wz * 0.012 * dt;
      adv[6][0] += 0.004 * dt; adv[7][0] += 0.015 * dt;
      const pa = U.uPA.value;
      for (let i = 0; i < 6; i++) { adv[i][0] = fr(adv[i][0]); adv[i][1] = fr(adv[i][1]); pa[i].set(adv[i][0], adv[i][1]); }
      adv[6][0] = fr(adv[6][0]); adv[7][0] = fr(adv[7][0]);
      pa[6].set(fr(rot[0] * 0.0035 + adv[6][0]), fr(rot[1] * 0.045));
      pa[7].set(fr(rot[0] * 0.11 + adv[7][0]), fr(rot[1] * 0.33));
      pa[8].set(fr(rot[0] * 0.47), fr(rot[1] * 0.95));
    },
    // görüntü başlangıcı (dx, dz) kadar kaydı: dümen suyu haritası ve rüzgâr eksenli desenler yerinde kalsın
    resetWake() { origin.set(1e9, 0); },
    wakeTarget: () => wa,
    shift(dx, dz, wx, wz) {
      if (origin.x < 1e8) { origin.x -= dx; origin.y -= dz; }
      rot[0] += dx * wx + dz * wz; rot[1] += dx * -wz + dz * wx;
    },
    // kameranın gördüğü deniz dilimini kapla
    updateGrid(camera) {
      camera.getWorldDirection(_d);
      const yaw = Math.atan2(_d.x, -_d.z);
      let half = 0.3, steep = _d.y < -0.82;
      for (const c of _c) {
        _d.set(c[0], c[1], 0.5).unproject(camera).sub(camera.position);
        const hl = Math.hypot(_d.x, _d.z);
        if (hl < 1e-5) { steep = true; continue; }
        let a = Math.atan2(_d.x, -_d.z) - yaw; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
        if (a > half) half = a;
      }
      half = half * 1.14 + 0.07;
      if (steep || half > 2.2) half = Math.PI;
      U.uGridOrigin.value.copy(camera.position); U.uGridYaw.value = yaw; U.uGridHalf.value = half;
    },
    // dümen suyu haritasını tekneyle birlikte kaydır, söndür, yeni köpüğü bas
    updateWake(pass, bx, bz, dt) {
      const ox = Math.round(bx / texel) * texel, oz = Math.round(bz / texel) * texel;
      const sh = wakeMat.uniforms.uShift.value;
      if (origin.x > 1e8) sh.set(5, 5); else sh.set((ox - origin.x) / 160, (oz - origin.y) / 160);
      origin.set(ox, oz);
      wakeMat.uniforms.uOrigin.value.copy(origin);
      wakeMat.uniforms.uDecay.value = Math.min(0.2, dt / 10);
      { const sert = Math.min(1, Math.max(0, (U.uWindKn.value - 17) / 16)), ust = Math.min(1, Math.max(0, (U.uWindKn.value - 22) / 20)); wakeMat.uniforms.uFoamFade.value = Math.min(0.3, dt / (3.2 + 1.4 * sert - 1.2 * ust)); wakeMat.uniforms.uFoamE.value = (window.__fe === undefined ? 0.07 : window.__fe) * ust; }      // sert havada köpük geç söner; fırtınada devrilen tepe çoktur ama denizin yarısından fazlası ak olmaz (Monahan: 45 knotta beşte bir dolayı)
      wakeMat.uniforms.uBlur.value.set(Math.min(0.2, 0.05 * dt / (texel * texel)), Math.min(0.2, 0.06 * dt / (texel * texel)));
      wakeMat.uniforms.uPrev.value = wa.texture;
      pass.render(renderer, wakeMat, wb);
      const t = wa; wa = wb; wb = t;
      U.uWakeTex.value = wa.texture; U.uWakeOrigin.value.copy(origin);
    },
  };
}
