/** `GET /series/:id/rating`: the show's IMDb rating, from OMDb */
export type Rating = Readonly<{
  imdbid: string;
  /** Always `imdb` */
  source: string;
  value: number;
  votes: number;
}>;
