# Status wdrożenia Azure (człowiek)

Bez sekretów: żadnych haseł, connection stringów ani tokenów.

| Pole | Wartość |
|---|---|
| Wariant | VM + Docker (`infra/vm/`), bo PostgreSQL B1ms jest zablokowany dla subskrypcji |
| Adres aplikacji | `https://rozswietl-2137.francecentral.cloudapp.azure.com` (po `./infra/vm/create-vm.sh`) |
| Region | VM: `francecentral` (grupa zasobów: `polandcentral`) |
| Wdrożony TAG | — (z `./infra/vm/deploy.sh`) |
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
