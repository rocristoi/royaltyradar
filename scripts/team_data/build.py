"""Royalty Radar · date fictive v2, pe contractul din data/README.md + PLAN.md.
Pornește de la catalogul făcut de echipă (catalog_original.csv) și generează
registrations.csv, dsp_usage.csv, answer_key.csv. Determinist (seed 1213)."""
import csv, random, unicodedata, sys
from collections import defaultdict
random.seed(1213)
SRC, OUT = sys.argv[1], sys.argv[2]
SOC = {"RO":"UCMR-ADA","DE":"GEMA","TR":"MESAM","FR":"SACEM"}
DSPS = [("Spotify",.45),("YouTube Music",.30),("Apple Music",.15),("Deezer",.10)]
MONTHS = ["2026-07","2026-08","2026-09"]
def strip(s): return "".join(c for c in unicodedata.normalize("NFD",s) if unicodedata.category(c)!="Mn")
def fmt(x): x=round(float(x),2); return str(int(x)) if x==int(x) else f"{x:g}"

cat = list(csv.DictReader(open(f"{SRC}/catalog_original.csv",encoding="utf-8-sig")))
# catalogul e adevărul și dă 100 (contract regula 3): reparăm cele 3 piese
FIX = {"S027":[55,30,15], "S048":[60,40], "S066":[40,30,30]}
songs = defaultdict(list)
for r in cat: songs[r["song_id"]].append(r)
for s,v in FIX.items():
    for r,x in zip(songs[s],v): r["share_pct"]=fmt(x)
for s in songs: assert abs(sum(float(r["share_pct"]) for r in songs[s])-100)<0.011, s
ids = sorted(songs)
key = []

# --- ascultări per (piesă, teritoriu)
streams = {}
for s in ids:
    i = int(s[1:])
    for t in ["RO","DE","TR","FR"]:
        if t=="RO" or random.random() < (0.9 if i<=10 else 0.45):
            hit = i<=10 and t!="RO"
            streams[(s,t)] = random.randint(1_200_000,2_500_000) if hit else random.randint(20_000,350_000)
streams[("S001","DE")] = 2_100_000

UNREG = {("S002","DE"):2_600_000,("S005","DE"):1_900_000,("S003","TR"):2_200_000,("S004","TR"):2_500_000,
         ("S007","TR"):1_300_000,("S006","FR"):1_100_000,("S041","DE"):420_000}
SPLIT100 = {("S027","DE"):-5,("S048","TR"):-10,("S066","FR"):+10,("S053","DE"):-3}
SPLITMM = [("S008","TR"),("S009","DE"),("S080","FR"),("S070","DE")]
WRONG = [("S001","DE","nodiac"),("S010","TR","nodiac"),("S012","DE","initial"),("S015","FR","ipi"),("S035","TR","nodiac")]
for p,v in UNREG.items(): streams[p]=v
for p in list(SPLIT100)+SPLITMM+[(a,b) for a,b,_ in WRONG]:
    streams.setdefault(p, random.randint(300_000,900_000))
taken = set(UNREG)|set(SPLIT100)|set(SPLITMM)|{(a,b) for a,b,_ in WRONG}
free = sorted(p for p in streams if p not in taken and int(p[0][1:])>10 and p[1]!="RO")
random.shuffle(free)
MISSING_ISWC = free[:5]
diac = [p for p in free[5:] if strip(songs[p[0]][0]["title"])!=songs[p[0]][0]["title"]]
TITLE = {diac[0]:"nodiac", diac[1]:"upper", free[-1]:"radio", free[-2]:"feat", diac[2]:"lower_nodiac"}
taken |= set(MISSING_ISWC)|set(TITLE)

# --- registrations.csv
regs=[]
for s in ids:
    for t in ["RO","DE","TR","FR"]:
        if (s,t) not in streams or (s,t) in UNREG: continue
        ws=[dict(r) for r in songs[s]]; title=ws[0]["title"]; iswc=ws[0]["iswc"]
        if (s,t) in SPLIT100:
            d=SPLIT100[(s,t)]; old=sum(float(w["share_pct"]) for w in ws)
            ws[-1]["share_pct"]=fmt(float(ws[-1]["share_pct"])+d)
            parts="+".join(fmt(w["share_pct"]) for w in ws)
            key.append([s,t,"split_not_100",f"{SOC[t]}: {parts}={fmt(old+d)}"])
        if (s,t) in SPLITMM:
            a,b=ws[0],ws[1]; d=10 if float(b["share_pct"])>=20 else 5
            note=f"{SOC[t]}: {a['writer_name']} {a['share_pct']}->{fmt(float(a['share_pct'])+d)}, {b['writer_name']} {b['share_pct']}->{fmt(float(b['share_pct'])-d)}"
            a["share_pct"]=fmt(float(a["share_pct"])+d); b["share_pct"]=fmt(float(b["share_pct"])-d)
            key.append([s,t,"split_mismatch",note])
        for ws_id,wt,kind in WRONG:
            if (ws_id,wt)!=(s,t): continue
            k=next((j for j,w in enumerate(ws) if strip(w["writer_name"])!=w["writer_name"]),0)
            w=ws[k]; old=w["writer_name"]
            if kind=="nodiac": w["writer_name"]=strip(old); w["writer_ipi"]=""
            elif kind=="initial": f,l=old.split(" ",1); w["writer_name"]=f"{f[0]}. {strip(l)}"; w["writer_ipi"]=""
            else: w["writer_ipi"]=w["writer_ipi"][:-3]+str((int(w["writer_ipi"][-3:])+111)%1000).zfill(3)
            key.append([s,t,"wrong_writer",f"{SOC[t]}: '{old}' apare ca '{w['writer_name']}', IPI '{w['writer_ipi'] or 'lipsă'}'"])
        if (s,t) in MISSING_ISWC:
            iswc=""; key.append([s,t,"missing_iswc",f"{SOC[t]}: înregistrare fără ISWC"])
        if (s,t) in TITLE:
            kind=TITLE[(s,t)]; artist=ws[0]["artists"].split("; ")[-1]
            title={"nodiac":strip(title),"upper":title.upper(),"radio":f"{title} (Radio Edit)",
                   "feat":f"{title} feat. {artist}","lower_nodiac":strip(title).lower()}[kind]
            key.append([s,t,"title_mismatch",f"{SOC[t]}: înregistrată ca '{title}'"])
        for w in ws:
            regs.append([t,SOC[t],title,iswc,w["writer_name"],w["writer_ipi"],w["share_pct"]])
for p in UNREG: key.append([p[0],p[1],"unregistered",f"{UNREG[p]:,} ascultări în {p[1]}, nicio înregistrare la {SOC[p[1]]}".replace(",",".")])

# --- dsp_usage.csv (teste de potrivire, NU erori: variante de titlu fără ISRC, ISRC lipsă, momeli)
cand=[p for p in sorted(streams) if p not in taken and int(p[0][1:])>10]
random.shuffle(cand)
variant_pairs, noisrc_pairs = cand[:8], cand[8:13]
def variant(t,a,j): return [f"{t} (Radio Edit)",t.upper(),strip(t),f"{t} - Remix 2024",f"{t} feat. {a}",
                            f"{strip(t).lower()} (Extended Mix)",f"{t} [Official Audio]",f"{strip(t).upper()} (Radio Edit)"][j]
usage=[]
for j,((s,t),tot) in enumerate(sorted(streams.items())):
    r0=songs[s][0]; rt,ri=r0["title"],r0["isrc"]
    if (s,t) in variant_pairs: rt=variant(rt,r0["artists"].split("; ")[-1],variant_pairs.index((s,t))); ri=""
    if (s,t) in noisrc_pairs: ri=""
    for d,sh in DSPS:
        for m in MONTHS: usage.append([t,d,rt,ri,int(tot*sh/3*random.uniform(.85,1.15)),m])
# momeli: titluri asemănătoare unor piese din catalog, dar ale altor artiști -> nu trebuie legate
decoys=[("DE","Străzile Ne Țin Minte Iar"),("TR","Mâini Reci"),("FR","Velvet Static Dreams"),("RO","Golden Statues"),("DE","Ploaie Peste Neon City")]
for t,rt in decoys:
    for d,sh in DSPS[:2]:
        for m in MONTHS: usage.append([t,d,rt,"",random.randint(8_000,40_000),m])

W=lambda n,h,rows: (lambda f:(csv.writer(f).writerow(h),csv.writer(f).writerows(rows)))(open(f"{OUT}/{n}","w",newline="",encoding="utf-8"))
W("catalog.csv",["song_id","title","artists","isrc","iswc","writer_name","writer_ipi","share_pct"],
  [[r[c] for c in ["song_id","title","artists","isrc","iswc","writer_name","writer_ipi","share_pct"]] for s in ids for r in songs[s]])
W("registrations.csv",["territory","society","title","iswc","writer_name","writer_ipi","share_pct"],regs)
W("dsp_usage.csv",["territory","dsp","reported_title","isrc","streams","period"],usage)
W("answer_key.csv",["song_id","territory","error_type","note"],sorted(key))
print(len(regs),len(usage),len(key))
