import { expect, test, type Page } from '@playwright/test'
import { pickScenario, randomNick, type Spot } from './fixtures/api'

// Kafelki OSM nie są potrzebne do testu, a bez sieci spowalniają stronę.
test.beforeEach(async ({ page }) => {
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort())
})

async function register(page: Page, nick: string) {
  await page.goto('/')
  await page.getByLabel('Twój nick').fill(nick)
  await page.getByRole('button', { name: 'Zaczynam' }).click()
  await expect(page.getByRole('banner', { name: nick })).toBeVisible()
}

/**
 * Po pierwszym odczycie GPS mapa przesuwa się na gracza, więc środek mapy = pozycja gracza.
 * Kliknięcie w środek otwiera panel bieżącego heksa (tag „Jesteś tutaj”). Ponawia, gdy przesunięcie mapy jeszcze trwa.
 */
async function openCurrentHex(page: Page) {
  const map = page.locator('.leaflet-container')
  const panel = page.getByRole('complementary', { name: 'Heks' })
  await expect(async () => {
    const box = await map.boundingBox()
    if (!box) throw new Error('Mapa niewidoczna')
    // Panel innego heksa (klik w trakcie przesuwania mapy) może zasłaniać środek mapy.
    if (await panel.isVisible()) await panel.getByRole('button', { name: 'Zamknij' }).click()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(panel.getByText('Jesteś tutaj')).toBeVisible({ timeout: 1_000 })
  }).toPass({ timeout: 15_000 })
  return panel
}

const at = (s: Spot | { lat: number; lng: number }) => ({ latitude: s.lat, longitude: s.lng, accuracy: 20 })

test('pętla gry: odkrycie +10 → przejęcie → odbiór Żorka → kolekcja → ulepszenie (R3, R6, R8, R10, R12, R19)', async ({
  page,
  context,
  request,
}) => {
  const s = await pickScenario(request)
  const balance = page.getByTestId('hud-balance')
  await context.grantPermissions(['geolocation'])

  // 1. Odkrycie wolnego heksa: +10 (R6), przejęcie (R10).
  await context.setGeolocation(at(s.free))
  await register(page, randomNick())
  await expect(balance).toHaveText('10 pkt')
  await expect(page.getByText('Heksy 0 / 5')).toBeVisible()

  let panel = await openCurrentHex(page)
  await expect(panel.getByRole('heading', { name: 'Wolny heks' })).toBeVisible()
  await panel.getByRole('button', { name: 'Przejmij' }).click()
  await expect(page.getByText('Heksy 1 / 5')).toBeVisible()
  await expect(panel.getByRole('heading', { name: 'Twój heks' })).toBeVisible()

  // 2. Heks Żorka: odkrycie +10, odbiór +50 (R8), potem cooldown 12 h.
  await context.setGeolocation(at(s.zorek))
  await page.reload()
  await expect(balance).toHaveText('20 pkt')

  panel = await openCurrentHex(page)
  await expect(panel.getByRole('heading', { name: 'Heks Żorka' })).toBeVisible()
  await expect(panel.getByText(s.zorek.name)).toBeVisible()
  await panel.getByRole('button', { name: 'Odbierz' }).click()
  await expect(panel.getByRole('status')).toHaveText('+50 pkt')
  await expect(balance).toHaveText('70 pkt')
  await expect(page.getByTestId('hud-total')).toHaveText('70 pkt')
  await expect(panel.getByText(/^Dostępne za 1[12] h \d+ min$/)).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Odbierz' })).toBeDisabled()

  // 3. Kolekcja: 1 / 32 i karta odebranego Żorka (R19).
  await page.getByRole('button', { name: 'Kolekcja' }).click()
  await expect(page.getByTestId('collection-counter')).toHaveText('1 / 32')
  await expect(page.getByTestId('card')).toHaveCount(1)
  await expect(page.getByTestId('card')).toContainText(`#${s.zorek.nr} ${s.zorek.name}`)
  await expect(page.getByTestId('silhouette')).toHaveCount(31)

  // 4. Powrót na własny heks, ulepszenie Przychodu: koszt 50, przychód 7,5 pkt/h (R12). Ponowna wizyta < 12 h → 0 pkt.
  await context.setGeolocation(at(s.free))
  await page.reload()
  panel = await openCurrentHex(page)
  await expect(panel.getByRole('heading', { name: 'Twój heks' })).toBeVisible()
  await expect(balance).toHaveText('70 pkt')
  await expect(panel.getByTestId('next-cost')).toHaveText('Koszt: 50 pkt')
  await panel.getByRole('button', { name: 'Ulepsz Przychód' }).click()
  await expect(balance).toHaveText('20 pkt')
  await expect(panel.getByText('Poziom 1')).toBeVisible()
  await expect(panel.getByText('Przychód: 7,5 pkt/h')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Ulepsz Obronę' })).toHaveCount(0)
})

test('brak zgody na lokalizację → baner z instrukcją; konto zostaje po odświeżeniu (R20, R21)', async ({ page }) => {
  const nick = randomNick()
  await register(page, nick)

  await expect(page.getByText('Lokalizacja wyłączona')).toBeVisible()
  await expect(page.getByText('Jak włączyć lokalizację w Chrome na Androidzie:')).toBeVisible()

  await page.reload()
  await expect(page.getByRole('banner', { name: nick })).toBeVisible()
  await expect(page.getByLabel('Twój nick')).toHaveCount(0)
  await expect(page.getByText('Lokalizacja wyłączona')).toBeVisible()
})
