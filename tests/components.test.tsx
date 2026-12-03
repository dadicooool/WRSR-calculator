import { it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Building, Meta, Overrides, Resource } from '../src/engine/types'
import { emptyOverrides } from '../src/engine/types'
import { computeChain } from '../src/engine/chain'
import type { TranslationKey } from '../src/i18n'
import { ProductRanking } from '../src/components/ProductRanking'
import { ChainDiagram } from '../src/components/ChainDiagram'
import { SettingsPanel } from '../src/components/SettingsPanel'
import { CityPanel } from '../src/components/CityPanel'
import { emptyCityProject } from '../src/engine/city'
import buildingsJson from '../src/data/buildings.json'
import resourcesJson from '../src/data/resources.json'
import metaJson from '../src/data/meta.json'

const buildings = buildingsJson as unknown as Building[]
const resources = resourcesJson as unknown as Resource[]
const meta = metaJson as unknown as Meta
const resourceById = new Map(resources.map((r) => [r.id, r]))
const buildingById = new Map(buildings.map((b) => [b.id, b]))
const t = (key: TranslationKey, vars?: Record<string, string | number>) =>
  vars ? `${key}(${Object.values(vars).join(',')})` : key

it('renders ranking', () => {
  const html = renderToStaticMarkup(
    <ProductRanking
      buildings={buildings}
      resourceById={resourceById}
      lang="fr"
      currency="RUB"
      t={t}
    />,
  )
  expect(html).toContain('transform.rankingTitle')
  expect(html).toContain('role="switch"')
  expect(html).toContain('aria-checked="true"')
  expect(html).toContain('transform.rankingStartBuildings')
  expect(html).toContain('transform.rankingCountFiltered(15,30)')
  expect(html).toContain('type="checkbox"')
  expect((html.match(/<tr/g) ?? []).length).toBeGreaterThan(10)
  expect(html).not.toContain('NaN')
  expect(html).not.toContain('undefined')
})

it('renders chain diagrams', () => {
  for (const [product, producer] of [
    ['electronics', 'electronics_assembly'],
    ['fuel', 'oil_refinery'],
    ['meat', 'slaughterhouse'],
    ['asphalt', 'asphalt_plant'],
  ] as const) {
    const chain = computeChain(
      { buildings, resourceById, currency: 'RUB' },
      product,
      producer,
    )
    expect(chain).not.toBeNull()
    const html = renderToStaticMarkup(
      <ChainDiagram chain={chain!} lang="fr" currency="RUB" t={t} />,
    )
    expect(html).not.toContain('NaN')
    expect(html).not.toContain('undefined')
  }
})

it('renders city plan', () => {
  const project = emptyCityProject('fr')
  project.targets.push({
    id: 'target-1',
    productId: 'food',
    producerId: 'food_factory',
    mode: 'output',
    amount: 20,
  })
  const html = renderToStaticMarkup(
    <CityPanel
      project={project}
      onChange={() => {}}
      buildings={buildings}
      resources={resources}
      resourceById={resourceById}
      buildingById={buildingById}
      lang="fr"
      currency="RUB"
      t={t}
    />,
  )

  expect(html).toContain('city.title')
  expect(html).toContain('city.productionPlan')
  expect(html).toContain('city.physicalNeeds')
  expect(html).toContain('city.citizenNeeds')
  expect(html).not.toContain('NaN')
  expect(html).not.toContain('undefined')
})

it('intègre le panneau Données dans les paramètres', () => {
  const overrides: Overrides = emptyOverrides()
  const html = renderToStaticMarkup(
    <SettingsPanel
      lang="fr"
      setLang={() => {}}
      currency="RUB"
      setCurrency={() => {}}
      resources={resources}
      buildings={buildings}
      resourceById={resourceById}
      buildingById={buildingById}
      meta={meta}
      overrides={overrides}
      setOverrides={() => {}}
      onImportPrices={() => {}}
      t={t}
    />,
  )

  expect(html).toContain('settings.title')
  expect(html).toContain('data.title')
  expect(html).toContain('data.priceEditor')
  expect(html).toContain('data.buildingEditor')
  expect(html).toContain('data.meta')
  expect(html).toContain('settings.about')
  expect(html).not.toContain('NaN')
  expect(html).not.toContain('undefined')
})
