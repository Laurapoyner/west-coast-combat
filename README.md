# West Coast Combat

Hjemmeside for MMA-klubben West Coast Combat i Ringkøbing.

## Redigering

- Find holdtider, kontingent, klublinks og tekster i `dist/index.html`.
- Ret typografi, farver, afstande og mobilvisning i `dist/style.css`.
- Mobilmenuen, filmvisningen og galleriet findes i `dist/app.js`.
- Fotos og videoer ligger i `dist/media/`. Gem billedfiler i WebP og videofiler i MP4.
- Bølgemærket ligger i `dist/brand/`. Manrope, Barlow Condensed og DM Sans er gemt lokalt i `dist/fonts/` med licenser.

## Lokal visning

Åbn `dist/index.html` i din browser. Projektet bruger almindelig HTML, CSS og JavaScript uden eksterne pakker.

## Udgivelse

Render følger `main` og udgiver indholdet af `dist` som et statisk website. Kør `node tjek.mjs` fra projektets rod for at teste filhenvisninger, navigationsmål, JavaScript og mediefiler. Efter kontrollen opdaterer scriptet versionsnumrene på CSS og JavaScript i `dist/index.html`, hvis filerne er ændret. Render kører samme script ved hver udgivelse.
