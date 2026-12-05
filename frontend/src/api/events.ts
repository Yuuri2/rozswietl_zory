/** Wysyłany po udanym odbiorze Żorka (mapa pokazuje animację), `detail`: {@link ZorekCollectedDetail}. */
export const ZOREK_COLLECTED_EVENT = 'zorek-collected'

export interface ZorekCollectedDetail {
  zorekId: string
  points: number
  firstTime: boolean
}
