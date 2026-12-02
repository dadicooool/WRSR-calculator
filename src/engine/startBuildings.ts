/**
 * Buildings available at the very beginning of a game.
 *
 * This is game knowledge, not something the generated data files expose: keep
 * this list in sync when the early-game building set changes. Variants of the
 * same industry (small gravel plant, large cement plant) are included so the
 * rankings can still choose the most profitable one.
 */
export const START_BUILDING_IDS = [
  'food_factory',
  'distillery',
  'livestock_farm',
  'slaughterhouse',
  'sawmill',
  'fabric_factory',
  'clothing_factory',
  'gravel_plant',
  'gravel_plant_small',
  'cement_plant',
  'cement_plant_large',
  'concrete_plant',
  'asphalt_plant',
  'brick_factory',
  'coal_processing',
  'iron_processing',
  'explosives_factory',
] as const

export const START_BUILDINGS: ReadonlySet<string> = new Set(START_BUILDING_IDS)

export function isStartBuilding(buildingId: string): boolean {
  return START_BUILDINGS.has(buildingId)
}
