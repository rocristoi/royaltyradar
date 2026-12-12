# Date

Formatul e fix de la H0 (roadmap, pagina 4). Fișierele de aici au doar antetul;
datele sintetice (80 de piese, RO/DE/TR/FR, ~40 de greșeli plantate) le înlocuiesc.

| Fișier | Coloane |
|---|---|
| `catalog.csv` | song_id, title, artists, isrc, iswc, writer_name, writer_ipi, share_pct |
| `registrations.csv` | territory, society, title, iswc, writer_name, writer_ipi, share_pct |
| `dsp_usage.csv` | territory, dsp, reported_title, isrc, streams, period |
| `answer_key.csv` | song_id, territory, error_type, note (doar pentru test) |

Datele demo se generează determinist cu `python scripts/generate_data.py` (seed 42): 80 de piese, 40 de greșeli plantate,
plus teste de potrivire care NU sunt greșeli (variante „Radio Edit”/„feat.”, ISRC lipsă, titluri străine asemănătoare).

`catalog.csv` și `registrations.csv` au câte un rând per autor (o piesă cu 3 autori = 3 rânduri).
`share_pct` e în procente (0–100). `territory` e cod ISO din 2 litere: RO, DE, TR, FR.

Valori pentru `error_type` în `answer_key.csv`:
`unregistered`, `split_not_100`, `split_mismatch`, `title_mismatch`, `missing_iswc`, `wrong_writer`.
