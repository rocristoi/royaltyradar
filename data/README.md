# Date

Formatul e fix de la H0 (roadmap, pagina 4). Fișierele de aici au doar antetul;
datele sintetice (80 de piese, RO/DE/TR/FR, ~40 de greșeli plantate) le înlocuiesc.

| Fișier | Coloane |
|---|---|
| `catalog.csv` | song_id, title, artists, isrc, iswc, writer_name, writer_ipi, share_pct |
| `registrations.csv` | territory, society, title, iswc, writer_name, writer_ipi, share_pct |
| `dsp_usage.csv` | territory, dsp, reported_title, isrc, streams, period |
| `answer_key.csv` | song_id, territory, error_type, note (doar pentru test) |

Datele din acest folder sunt **setul echipei** (fictiv): catalogul de 80 de piese a fost generat cu Claude, iar
`registrations.csv`, `dsp_usage.csv` și `answer_key.csv` sunt construite din el cu
`python scripts/team_data/build.py scripts/team_data data` (seed 1213): 30 de greșeli plantate pe cele 6 tipuri,
plus teste de potrivire care NU sunt greșeli (8 variante de titlu fără ISRC, 5 rânduri fără ISRC, 5 titluri-momeală
ale altor piese). Generatorul vechi `scripts/generate_data.py` (seed 42, 40 de greșeli) rămâne ca alternativă.

`catalog.csv` și `registrations.csv` au câte un rând per autor (o piesă cu 3 autori = 3 rânduri).
`share_pct` e în procente (0–100). `territory` e cod ISO din 2 litere: RO, DE, TR, FR.

Valori pentru `error_type` în `answer_key.csv`:
`unregistered`, `split_not_100`, `split_mismatch`, `title_mismatch`, `missing_iswc`, `wrong_writer`.
