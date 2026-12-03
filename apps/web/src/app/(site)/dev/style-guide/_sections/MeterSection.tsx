import LevelMeter from '@/components/ui/meter/LevelMeter';

import Section from './Section';
import { Specimen, State } from './Specimen';

const LEVELS = [
  'very-low',
  'low',
  'medium',
  'high',
  'very-high',
  'super',
] as const;

const CONFIDENCES = ['low', 'medium', 'high', null] as const;

/** One meter, both uses: the circle's six levels and an estimate's three steps */
export default function MeterSection() {
  return (
    <Section id="meter" source="Circle and Next season" title="Level meter">
      <Specimen
        label="Compatibility · card, row, chip"
        note="Your Circle, the match card and the overview's chips: lit in the level's colour"
      >
        {LEVELS.map((level) => (
          <State key={level} name={level}>
            <span className="flex items-end gap-3">
              <LevelMeter level={level} size="card" />
              <LevelMeter level={level} size="row" />
              <LevelMeter level={level} size="chip" />
            </span>
          </State>
        ))}
        <State name="ghost">
          <LevelMeter level="ghost" size="row" />
        </State>
      </Specimen>
      <Specimen
        label="Confidence · on the page and on the Remote"
        note="Next season: in the line's colour; none lit without an estimate"
      >
        {CONFIDENCES.map((confidence) => {
          const name = confidence ?? 'none';
          return (
            <State key={name} name={name}>
              <span className="flex items-center gap-3">
                <span className="text-white/85">
                  <LevelMeter confidence={confidence} />
                </span>
                <span className="remote-surface rounded-6 bg-white p-1.5 text-rk-text">
                  <LevelMeter confidence={confidence} />
                </span>
              </span>
            </State>
          );
        })}
      </Specimen>
    </Section>
  );
}
