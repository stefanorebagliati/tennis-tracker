# Tennis Tracker PWA

Prima versione funzionante di una web app/PWA per registrare partite a tempo di tennis.

## Funzioni incluse

- Inserimento partite in singolo e doppio
- Gestione punteggi liberi (es. `5/4`, `6/1 2/3`)
- Default già impostati per Tennis Club Genova
- Archivio giocatori
- Rating dinamico separato singolo/doppio
- Storico partite con filtri
- Salvataggio locale sul dispositivo
- Export/Import JSON
- Demo dati precaricabili

## Come usarla

### Metodo semplice su iPhone
1. Copia i file su un piccolo hosting statico oppure su GitHub Pages / Netlify / Vercel.
2. Apri il link su Safari.
3. Usa “Condividi” > “Aggiungi a schermata Home”.

### Metodo locale su computer
Apri `index.html` in un browser moderno.

## Nota sul rating

Il rating parte da 1000 per tutti e si aggiorna in base a:
- esito
- differenza game
- intensità percepita
- partita completa / a tempo / interrotta

## Migliorie possibili per V2

- Grafici andamento rating
- CSV / Excel export
- Report mensili
- Head-to-head più avanzato
- Statistiche per campo
- Backup cloud
- Login multi-dispositivo
