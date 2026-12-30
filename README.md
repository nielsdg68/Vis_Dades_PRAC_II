# Qui dibuixa Magic?

Visualització interactiva sobre el gènere dels artistes de *Magic: The Gathering*, de 1993 a 2026. Pràctica de Visualització de dades (UOC).

## Executar-la en local

És una pàgina estàtica sense dependències ni compilació. Des d'aquesta carpeta:

```bash
python3 -m http.server 8000
```

Després, obre <http://localhost:8000>.

## Fitxers

- `index.html`: estructura i textos
- `css/style.css`: estils
- `js/main.js`: gràfics (Canvas i SVG), animacions i explorador
- `data/data.js`: dades ja agregades per artista i per any

## Dades

Il·lustracions de [Scryfall](https://scryfall.com/docs/api/bulk-data) (13/11/2026). El gènere prové de Wikidata, de fonts web i, si no n'hi ha cap, d'inferència pel nom. Els artistes amb gènere inferit només hi surten amb el nom de pila i la indicació «inferit».

## Llicència

Codi sota llicència MIT. *Magic: The Gathering* és propietat de Wizards of the Coast. Projecte no oficial, sense relació amb l'empresa.
