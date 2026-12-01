import { calendarGlyph, clockGlyph } from '@/components/ui/icon/glyphs';
import BackdropTile from '@/components/ui/tile/BackdropTile';
import CaptionFacts from '@/components/ui/tile/caption/CaptionFacts';
import PosterCaption from '@/components/ui/tile/caption/PosterCaption';
import PosterTile from '@/components/ui/tile/PosterTile';

import { BACKDROPS, SHOWS, ShowPoster } from './RowSection';
import Section from './Section';

const [breakingBad, severance] = SHOWS;
const [slowHorses, , mobLand] = BACKDROPS;

function Specimen({
  children,
  label,
  width,
}: Readonly<{ children: React.ReactNode; label: string; width: string }>) {
  return (
    <figure className={width}>
      {children}
      <figcaption className="mt-3 text-caption text-white/60">
        {label}
      </figcaption>
    </figure>
  );
}

export default function TileSection() {
  return (
    <Section id="tiles" source="tiles (hover and Tab them)" title="Tiles">
      <div className="flex flex-wrap items-start gap-6">
        <Specimen label="Poster 220 · rest, hover grows 4%" width="w-55">
          <ShowPoster show={{ ...breakingBad!, watched: false }} />
        </Specimen>
        <Specimen label="Watched label" width="w-55">
          <ShowPoster show={severance!} />
        </Specimen>
        <Specimen label="No poster: placeholder" width="w-55">
          <PosterTile
            id={1}
            poster={null}
            title="The Bletchley Circle: San Francisco"
          />
        </Specimen>
        <Specimen
          label="Caption: title and one meta line, 10px under"
          width="w-55"
        >
          <PosterTile
            id={breakingBad!.id}
            poster={breakingBad!.poster}
            slug={breakingBad!.slug}
            title={breakingBad!.title}
          >
            <PosterCaption title={breakingBad!.title}>
              <CaptionFacts facts={[{ glyph: calendarGlyph, text: '2008' }]} />
            </PosterCaption>
          </PosterTile>
        </Specimen>
        <Specimen
          label="Caption, narrow: the fact that doesn't fit drops whole"
          width="w-28"
        >
          <PosterTile
            id={severance!.id}
            poster={severance!.poster}
            slug={severance!.slug}
            title={severance!.title}
          >
            <PosterCaption title="A title long enough to end with an ellipsis">
              <CaptionFacts
                code="S01E08"
                facts={[
                  { text: '11 to go' },
                  { glyph: clockGlyph, text: '4h 48m' },
                ]}
              />
            </PosterCaption>
          </PosterTile>
        </Specimen>
        <Specimen label="Caption without a title" width="w-55">
          <PosterTile
            id={mobLand!.id}
            poster={null}
            title="The Bletchley Circle: San Francisco"
          >
            <CaptionFacts facts={[{ glyph: clockGlyph, text: '8h 20m' }]} />
          </PosterTile>
        </Specimen>
        <Specimen label="16:9 with logo" width="w-96">
          <BackdropTile {...slowHorses!} />
        </Specimen>
        <Specimen label="16:9 without logo: the title" width="w-96">
          <BackdropTile {...mobLand!} />
        </Specimen>
      </div>
    </Section>
  );
}
