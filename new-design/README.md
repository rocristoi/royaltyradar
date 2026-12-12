# Royalty Radar · design pentru Claude Code

Deschide folderul în Claude Code și începe cu `CLAUDE.md`: are regulile de design, rutele, componentele și ordinea de implementare.

- `design/screens/` — ecranele aprobate (sursa de adevăr vizuală)
- `src/` — tokeni (Tailwind v4), layout cu Archivo, globul ca componentă React, datele demo
- `public/globe-data.json` — punctele globului

Un prompt bun pentru început:
> Citește CLAUDE.md și design/screens/Harta.dc.html. Creează un proiect Next.js cu Tailwind v4 folosind src/app/globals.css și src/app/layout.tsx, apoi implementează ecranul Hartă cu componenta Globe.
