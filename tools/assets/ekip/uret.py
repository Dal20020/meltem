# dört kişi, iki kılık: kurar, seyreltir, sayfaya basar, yazar. uret.py [yaz|kis] [bak]
import os, sys, time, struct, json, base64; BU = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, BU)
from ek import *; import cizdir
t0 = time.time(); KILIK = [a for a in sys.argv[1:] if a in ('yaz', 'kis')] or ['yaz', 'kis']; BAK = 'bak' in sys.argv; UST = {}
KISI = {      # biçim: cins, yaş, kilo, kas; deri; saç, kaş, sakal, göz; şapka, gözlük
    'kaptan': dict(b=('male', 0.55, 0.30, 0.10, (('eyes/l-eye-height2-decr', 0.75), ('eyes/r-eye-height2-decr', 0.75), ('head/head-square', 0.5), ('chin/chin-width-incr', 0.4))), deri='middleage_caucasian_male', sac=('short04', '#8d8a84'), kas=('eyebrow008', '#6a625a'), sakal=(0.72, '#8a8782'), goz='blue', kep=('#f1f0ea', '#1c2f52'), gozluk=True, yanik=0.5, bronz=0.24),
    'kadin': dict(b=('female', 0.12, 0.0, 0.15, (('eyes/l-eye-height2-decr', 0.45), ('eyes/r-eye-height2-decr', 0.45), ('head/head-oval', 0.4),)), deri='young_caucasian_female', sac=('ponytail01', '#5a3a22'), kas=('eyebrow010', '#4a3020'), sakal=None, goz='brown', kep=('#1f6f8b', '#f1f0ea'), gozluk=True, yanik=0.5, bronz=0.30),
    'genc': dict(b=('male', 0.0, -0.10, 0.35, (('eyes/l-eye-height2-decr', 0.7), ('eyes/r-eye-height2-decr', 0.7), ('head/head-rectangular', 0.3),)), deri='young_caucasian_male', sac=('short02', '#3a2717'), kas=('eyebrow006', '#2c1c10'), sakal=(0.22, '#3a2717'), goz='brown', kep=None, gozluk=False, yanik=0.6, bronz=0.20),
    'adam': dict(b=('male', 0.25, 0.15, 0.45, (('eyes/l-eye-height2-decr', 0.6), ('eyes/r-eye-height2-decr', 0.6), ('head/head-round', 0.4), ('chin/chin-jaw-drop-incr', 0.2))), deri='young_caucasian_male2', sac=('short01', '#1d1612'), kas=('eyebrow002', '#17110d'), sakal=(0.85, '#1d1612'), goz='brown', kep=('#1b2a45', '#e8e4d8'), gozluk=True, yanik=0.8, bronz=0.30),
}
def ts(P, h): return sadelestir(P, h)
def kur(ad, kilik):
    K = KISI[ad]
    if ad not in UST: B, V, ol = bicim(*K['b']); F, U, uv = yuzler(B); S, J, E = I.iskelet(V); G, W = agirlik(V, E, F); V = I.yumruk(V, J, S, W, 0.72); UST[ad] = (B, V, ol, F, U, uv, E, G, dict(EL), I.obj_oku(MH + '3dobjs/base.obj')[1])
    B, V, ol, F, U, uv, E, G, el, F0 = UST[ad]; gz = V[14598:14742].mean(0)[1]; L = []; giz = []; bacak = None; DN = lambda n: ac(DK + f'outfit_{n}_normal.jpg'); kis = kilik == 'kis'
    def g(n, im, tur=0, yog=1.0, dik=True): p, q = giysi(n, V, G, im, DN(n.split('_', 1)[1]) if dik else None, tur, yog); giz.append(q); return p
    if kis:
        c = {'kaptan': '#b3261e', 'kadin': '#1f6f8b', 'genc': '#d9a514', 'adam': '#1d3563'}[ad]; ce = g('outfit_male_casualsuit05', mont05(c, '#1b1e23', {'kaptan': '#20242b', 'kadin': '#23272e', 'genc': '#1f2329', 'adam': '#2a2d33'}[ad])); L.append(ts(ce, 7600)); L.append(ts(g('shoes_shoes03', ac(DK + 'outfit_shoes03.jpg'), 4, 0.7, False), 1700)); y = yelek(V, G, F0, E, ce_ham(V, G), {'kaptan': '#23262b', 'kadin': '#c8281f', 'genc': '#23262b', 'adam': '#e0641a'}[ad]); L.append(ts(y, 3200))
    elif ad == 'kaptan': L.append(ts(g('outfit_male_casualsuit01', gomlek01('#e6eaee', '#b7a37f')), 9000)); L.append(ts(g('shoes_shoes01', ac(DK + 'outfit_shoes01.jpg'), 4, 0.8), 1700))
    elif ad == 'kadin': L.append(ts(g('outfit_female_casualsuit02', tisort02k('#eef0ee', '#1f6f8b')), 6200)); L.append(ts(g('shoes_shoes02', spor2('#e6e3da'), 4, 0.8, False), 1700))
    elif ad == 'genc': p = g('outfit_male_casualsuit06', tisort06('#c8402f', '#27364f')); y1 = E['baldirL'][0][1] + 0.55; bollas(p, E, 0.0, y1, 0.16); kirp(p, y1); bacak = y1 + 0.5; L.append(ts(p, 7400)); L.append(ts(g('shoes_shoes02', spor2('#44566f'), 4, 0.8, False), 1700))
    else: p = g('outfit_male_casualsuit03', gomlek03('#1f3154', '#e8e6df', '#a89b80')); y1 = E['baldirL'][0][1] + 0.35; bollas(p, E, 0.0, y1, 0.15); kirp(p, y1); bacak = y1 + 0.5; L.append(ts(p, 7000)); L.append(ts(g('shoes_shoes01', boya(ac(DK + 'outfit_shoes01.jpg'), '#5a4632', 0.8), 4, 0.8), 1700))
    BP = govde_parcalari(B, V, G, F, U, uv, K['deri'], giz, bacak if (kis or ad != 'kadin') else -0.05, kis or ad in ('kaptan', 'adam')); [bronz(q, K['bronz']) for q in BP]; yuz_isle(BP[0], gz, *(K['sakal'] or (0.0, '#000000')), K['yanik'])
    if K['kep'] or (kis and ad == 'genc'):      # şapkanın altında kalan kafa derisi biraz içeri çekilir: kumaşın arasından görünmesin
        q = BP[0].X; ic = q[:, 1] > 8.36; q[ic, 0] *= 0.955; q[ic, 2] = 0.42 + (q[ic, 2] - 0.42) * 0.955; q[ic, 1] = 8.36 + (q[ic, 1] - 8.36) * 0.93
    for p, h in zip(BP, (5200, 2600, 2400)):
        p.E_ = E
        if p.tur == 2 and p is BP[1] and kis: eldiven(p)
        if p.F: L.append(ts(p, h))
    sp = K['kep'] if not (kis and ad == 'genc') else None; be = kis and ad == 'genc'; dom = G.argmax(1)
    if sp: L += [ts(q, 10 ** 6) for q in kep(V, dom, *sp)]
    if be: L += [ts(q, 10 ** 6) for q in kep(V, dom, '#23324a', bere=True)]
    s = sac_p(K['sac'][0], V, G, K['sac'][1], (8.70 if sp else 8.62) if (sp or be) else None)
    if be: s.sec(lambda c: c[1] < 8.42 + 0.0 * c[2] and c[2] < 0.95)
    if sp or be: ic = s.X[:, 1] > 8.30; s.X[ic, 0] *= 0.965; s.X[ic, 2] = 0.42 + (s.X[ic, 2] - 0.42) * 0.965
    L.append(ts(s, 3200)); L += [ts(q, 400) for q in kas_goz(V, G, *K['kas'], K['goz'])]
    if K['gozluk']: L += [ts(q, 10 ** 6) for q in gozluk_p(V)]
    print(f'{ad} {kilik}: {sum(len(p.X) for p in L)} köşe {sum(len(p.T) for p in L)} üçgen', [(p.tur, len(p.T)) for p in L], round(time.time() - t0), 'sn', flush=True); return dict(ad=f'{ad}_{kilik}', E=E, ol=ol, el=el, L=L, kadin='kadin' == ad)
def ce_ham(V, G): return giysi('outfit_male_casualsuit05', V, G)[0]
def spor2(renk): im = ac(DK + 'outfit_shoes02.jpg'); n = im.shape[0]; yy, xx = np.mgrid[0:n, 0:n] / n; m = ~((yy > 0.84) & (xx > 0.75)); a = boya(im, renk, 0.55, m & (isik(im) > 0.02), 0.26); return a
def gomlek03(renk, cizgi, alt):
    im = ac(DK + 'outfit_male_casualsuit03.jpg'); n = im.shape[0]; h, s, v = ton(im); yy, xx = np.mgrid[0:n, 0:n] / n; pan = (yy < 0.585) & (xx > 0.04) & (xx < 0.84) & (h > 180) & (h < 250); pan = cv2.morphologyEx(pan.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)) > 0; kir = ~pan; L = isik(im); a = im.copy(); ci = kir & (v > 0.36); r = lin(hx(renk)) * np.clip(0.7 + L * 1.5, 0.5, 1.5)[..., None]; q = lin(hx(cizgi)) * np.clip(0.55 + L * 0.6, 0.4, 1.1)[..., None]; a = np.where(kir[..., None], srg(np.where(ci[..., None], q, r)), a).astype(np.float32); return pantolon(a, pan, alt, 0.45)
for kl in KILIK:
    KS = None; KS = [kur(ad, kl) for ad in KISI]; R, D = sayfa([p for k in KS for p in k['L']]); C = os.path.join(BU, 'cikti', ''); os.makedirs(C, exist_ok=True); cv2.imwrite(C + f'{kl}_renk.png', (np.clip(R[:, :, [2, 1, 0, 3]], 0, 1) * 255 + 0.5).astype(np.uint8)); cv2.imwrite(C + f'{kl}_dik.png', (np.clip(D[:, :, ::-1], 0, 1) * 255 + 0.5).astype(np.uint8)); import pickle
    # sayfadan sonra köşeler: uv değişti
    for k in KS:
        for p in k['L']: a, b, t = cizdir.acil(p.X, p.F, p.U, p.uv); p.N = p.N[a]; p.X, p.G, p.uv, p.T = p.X[a], p.G[a], p.uv[b], t
    pickle.dump([dict(k, L=[dict(X=p.X, N=p.N, uv=p.uv, G=p.G, T=p.T, tur=p.tur) for p in k['L']]) for k in KS], open(C + f'{kl}.pkl', 'wb')); print(kl, 'sayfa', round(time.time() - t0), 'sn', flush=True)
    if BAK: M = [(k['ad'], [{'p': np.c_[p.X[:, 0], p.X[:, 1] + 8.46, p.X[:, 2]] * 0.1 / k['ol'], 'uv': p.uv, 't': p.T, 'n': p.N, 'doku': C + f'{kl}_renk.png', 'nor': C + f'{kl}_dik.png', 'alfa': 1 if p.tur == 6 else 0, 'r': {1: 0.5, 2: 0.55, 3: 0.08, 4: 0.5, 9: 0.5}.get(p.tur, 0.85)} for p in k['L']]) for k in KS]; cizdir.ciz(M, f'/tmp/{kl}1.png', (0.5, 2.7), (0, 1.86), 320, 740); cizdir.ciz(M, f'/tmp/{kl}2.png', (0.45,), (1.22, 1.86), 640, 640)
# ---- yazım: ekip.bin (başlık + ağlar), webp sayfalar ----
if '--yaz' in sys.argv:
    HD = sys.argv[sys.argv.index('--yaz') + 1]; import pickle; bas = {'kemik': KEMIK, 'kisi': []}; B = b''
    for ad in KISI:
        bas['kisi'].append({'ad': ad, 'kilik': {}})
    for kl in ('yaz', 'kis'):
        for i, k in enumerate(pickle.load(open(C + f'{kl}.pkl', 'rb'))):
            ol, E = k['ol'], k['E']; X = np.concatenate([p['X'] for p in k['L']]); N = np.concatenate([p['N'] for p in k['L']]); UV = np.concatenate([p['uv'] for p in k['L']]); G = np.concatenate([p['G'] for p in k['L']]); TR = np.concatenate([np.full(len(p['X']), p['tur']) for p in k['L']]); o = np.cumsum([0] + [len(p['X']) for p in k['L']]); T = np.concatenate([p['T'] + o[j] for j, p in enumerate(k['L'])]); V = (X + [0, 8.46, 0]) * 0.1 / ol; mn, mx = V.min(0), V.max(0); q = np.round((V - mn) / (mx - mn) * 65535).astype('<u2'); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); nn = np.round(np.clip(N, -1, 1) * 127).astype('i1'); g = np.argsort(-G, 1)[:, :4]; w = np.take_along_axis(G, g, 1); w /= w.sum(1, keepdims=True); wi = np.round(w * 255).astype(int); wi[:, 0] += 255 - wi.sum(1); uq = np.round(np.clip(np.c_[UV[:, 0], 1 - UV[:, 1]], 0, 1) * 65535).astype('<u2'); assert len(V) < 65536
            parca = [q.tobytes(), np.c_[nn, TR.astype('i1')].tobytes(), uq.tobytes(), g.astype('u1').tobytes(), wi.astype('u1').tobytes(), T.astype('<u2').tobytes()]; of = []
            for b in parca: B += b'\0' * (-len(B) % 4); of.append(len(B)); B += b
            r = bas['kisi'][i]; r['kilik'][kl] = {'n': len(V), 'ucgen': len(T), 'mn': mn.round(5).tolist(), 'mx': mx.round(5).tolist(), 'of': of}; r.update({'olcek': round(ol, 5), 'kadin': k['kadin'], 'el': k['el'], 'eklem': {a: [((np.array(c) + [0, 8.46, 0]) * 0.1 / ol).round(4).tolist() for c in E[a]] for a in KEMIK}})
        from PIL import Image
        im = Image.open(C + f'{kl}_renk.png'); im.save(HD + f'/ekip_{kl}_renk.webp', quality=90, method=6, exact=False); Image.open(C + f'{kl}_dik.png').convert('RGB').save(HD + f'/ekip_{kl}_dik.webp', quality=93, method=6)
    h = json.dumps(bas, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(HD + '/ekip.bin', 'wb').write(struct.pack('<I', len(h)) + h + B)
    for f in ('ekip.bin', 'ekip_yaz_renk.webp', 'ekip_yaz_dik.webp', 'ekip_kis_renk.webp', 'ekip_kis_dik.webp'): print(f, os.path.getsize(HD + '/' + f) // 1024, 'KB')
print('bitti', round(time.time() - t0))
