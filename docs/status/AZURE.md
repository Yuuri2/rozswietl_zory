# Status wdrożenia Azure (człowiek)

Bez sekretów: żadnych haseł, connection stringów ani tokenów.

| Pole | Wartość |
|---|---|
| Adres aplikacji | `https://<fqdn>` (uzupełnij po `./infra/azure/setup.sh`) |
| Region | `polandcentral` |
| Wdrożony TAG | — (z `./infra/azure/deploy.sh`) |
| Data wdrożenia | — |
| `curl /api/hexes` | — (oczekiwane `200`) |
| Tag demo | — (`git tag demo-rc` po teście na telefonie) |

## Test na telefonie (S3, `docs/SPEC.md` „Testy manualne”)
- [ ] Wejście z kodu QR → nick → zgoda na lokalizację → mapa
- [ ] Testy manualne 1–9 ze SPEC
- [ ] Fake GPS przećwiczony
- [ ] `curl` po 30 min bez ruchu odpowiada < 2 s

## Historia wdrożeń
| Data | TAG | Wynik |
|---|---|---|
