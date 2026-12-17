import { type ReactNode, useId } from 'react';

import cn from '@/lib/cn';

import styles from './drawing.module.css';
import { ACROSS, DOWN } from './drawingLayout';
import {
  ACROSS_LAYOUT,
  type Arrow as ArrowData,
  DOWN_LAYOUT,
  type DrawingNode,
  type Icon,
  type Layout,
  type Pill as PillData,
  SERVICE_BOX,
  type Step,
  type Zone as ZoneData,
} from './howItWorksData';
import WatchHistoryLogos from './WatchHistoryLogos';

/** The drawing's name for assistive tech */
const LABEL =
  'How a sign-in moves: your browser and the tvseri.es extension send it over HTTPS with a one-time code to the tvseri.es API (once on Connect; for Disney+, a sign-in that lasts a few hours at each Sync now), which checks it works and encrypts it with a key held in AWS KMS (envelope encryption, AES-256-GCM, tied to your account and the service), storing it in a database in London. Only the sync job can decrypt it; after you connect, then every night (Disney+: each time you press Sync now), it reads your watch history on the service and marks episodes watched in your tvseri.es history.';

const ACROSS_DRAWING = cn(ACROSS, 'h-auto', styles.build);
const DOWN_DRAWING = cn(DOWN, 'h-auto', styles.build, styles.phone);
/** A column's own drawing at any viewport: top to bottom, its full width */
const COLUMN_DRAWING = cn('block h-auto w-full', styles.build);

const MUTED = 'rgba(255,255,255,.62)';
const SOFT = 'rgba(255,255,255,.8)';
const CYAN = '#00ffff';

/** 24-unit line icons, drawn at 14 units in each node's corner */
const ICONS: Readonly<Record<Icon, ReactNode>> = {
  api: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  browser: (
    <>
      <rect height="11" rx="2" width="16" x="4" y="5" />
      <path d="M2 19h20" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ),
  history: (
    <>
      <rect height="13" rx="3" width="19" x="2.5" y="8" />
      <path d="M7.5 3.5l4 4 5-5" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="M10.8 12.2 20 3M17 6l3 3M14 9l2 2" />
    </>
  ),
  lock: (
    <>
      <rect height="10" rx="2" width="14" x="5" y="11" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
};

const stepClass = (step: Step) => styles[`s${step}`];

/** Lines of text 16 units apart, from `y` */
const rows = (lines: readonly string[], y: number) =>
  lines.map((text, index) => ({ text, y: y + index * 16 }));

function Zone({ zone }: Readonly<{ zone: ZoneData }>) {
  const textX = zone.x + 14;
  const labelY = zone.y + 22;
  const subY = zone.y + 37;
  return (
    <>
      <rect
        fill="rgba(255,255,255,.025)"
        height={zone.height}
        rx="16"
        stroke="rgba(255,255,255,.16)"
        strokeDasharray="5 5"
        width={zone.width}
        x={zone.x}
        y={zone.y}
      />
      <text
        fill={MUTED}
        fontSize="10.5"
        fontWeight="600"
        letterSpacing=".08em"
        x={textX}
        y={labelY}
      >
        {zone.label}
      </text>
      {zone.sub ? (
        <text fill={MUTED} fontSize="10.5" x={textX} y={subY}>
          {zone.sub}
        </text>
      ) : null}
    </>
  );
}

/** An arrowhead, building in with its arrow */
function Marker({ arrow, id }: Readonly<{ arrow: ArrowData; id: string }>) {
  const className = cn(styles.fade, stepClass(arrow.step));
  const fill = arrow.cyan ? CYAN : MUTED;
  return (
    <marker
      id={id}
      markerHeight="7"
      markerWidth="7"
      orient="auto-start-reverse"
      refX="9"
      refY="5"
      viewBox="0 0 10 10"
    >
      <path className={className} d="M0 0L10 5L0 10z" fill={fill} />
    </marker>
  );
}

function Arrow({ arrow, id }: Readonly<{ arrow: ArrowData; id: string }>) {
  const className = cn(styles.line, stepClass(arrow.step));
  const markerEnd = `url(#${id})`;
  const stroke = arrow.cyan ? CYAN : MUTED;
  return (
    <path
      className={className}
      d={arrow.d}
      fill="none"
      markerEnd={markerEnd}
      pathLength={1}
      stroke={stroke}
      strokeWidth="1.5"
    />
  );
}

function Box({ node }: Readonly<{ node: DrawingNode }>) {
  const { accent, x, y } = node;
  const className = cn(styles.node, stepClass(node.step));
  const height = 42 + node.lines.length * 16;
  const iconTransform = `translate(${x + 14} ${y + 13}) scale(0.5833)`;
  const titleX = x + 34;
  const titleY = y + 25;
  const textX = x + 14;
  const lines = rows(node.lines, y + 43);
  return (
    <g className={className}>
      <rect
        fill={accent ? 'rgba(0,255,255,.07)' : 'var(--node-fill)'}
        height={height}
        rx="12"
        stroke={accent ? CYAN : 'rgba(255,255,255,.2)'}
        strokeWidth={accent ? '1.5' : '1'}
        width={node.width}
        x={x}
        y={y}
      />
      <g
        fill="none"
        stroke={accent ? CYAN : SOFT}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        transform={iconTransform}
      >
        {ICONS[node.icon]}
      </g>
      <text fill="#fff" fontSize="12.5" fontWeight="600" x={titleX} y={titleY}>
        {node.title}
      </text>
      {lines.map((line) => (
        <text fill={MUTED} fontSize="11" key={line.text} x={textX} y={line.y}>
          {line.text}
        </text>
      ))}
    </g>
  );
}

/** The watch history on the service: no icon, logos in place of lines */
function Service({ service }: Readonly<{ service: Layout['service'] }>) {
  const { x, y } = service;
  const className = cn(styles.node, stepClass(5));
  const textX = x + 14;
  const titleY = y + 25;
  const lineY = y + 43;
  const logosY = y + 54;
  return (
    <g className={className}>
      {/* Two balanced rows of three logos */}
      <rect
        fill="var(--node-fill)"
        height="114"
        rx="12"
        stroke="rgba(255,255,255,.2)"
        strokeWidth="1"
        width={service.width}
        x={x}
        y={y}
      />
      <text fill="#fff" fontSize="12.5" fontWeight="600" x={textX} y={titleY}>
        {SERVICE_BOX.title}
      </text>
      <text fill={MUTED} fontSize="11" x={textX} y={lineY}>
        {SERVICE_BOX.line}
      </text>
      <WatchHistoryLogos x={textX} y={logosY} />
    </g>
  );
}

function Pill({ pill }: Readonly<{ pill: PillData }>) {
  const className = cn(styles.fade, stepClass(pill.step));
  const height = 4 + pill.lines.length * 16;
  // The drawing writes a pill's y with one decimal, its text's too
  const y = pill.y.toFixed(1);
  const lines = rows(pill.lines, pill.y + 14);
  const fill = pill.cyan ? CYAN : SOFT;
  return (
    <g className={className}>
      <rect
        fill="var(--pill-fill)"
        height={height}
        rx="10"
        width={pill.width}
        x={pill.x}
        y={y}
      />
      {lines.map((line) => {
        const lineY = line.y.toFixed(1);
        return (
          <text
            fill={fill}
            fontSize="11"
            fontWeight="500"
            key={line.text}
            textAnchor="middle"
            x={pill.cx}
            y={lineY}
          >
            {line.text}
          </text>
        );
      })}
    </g>
  );
}

function Drawing({
  className,
  ids,
  late,
  layout,
}: Readonly<{
  className: string;
  ids: string;
  late: '' | undefined;
  layout: Layout;
}>) {
  const arrows = layout.arrows.map((arrow, index) => ({
    arrow,
    id: `${ids}${layout.markers}${index}`,
  }));
  return (
    <svg
      aria-label={LABEL}
      className={className}
      data-late={late}
      role="img"
      viewBox={layout.viewBox}
    >
      <defs>
        {arrows.map(({ arrow, id }) => (
          <Marker arrow={arrow} id={id} key={id} />
        ))}
      </defs>
      {layout.zones.map((zone) => (
        <Zone key={zone.label} zone={zone} />
      ))}
      {arrows.map(({ arrow, id }) => (
        <Arrow arrow={arrow} id={id} key={id} />
      ))}
      {layout.nodes.map((node) => (
        <Box key={node.title} node={node} />
      ))}
      <Service service={layout.service} />
      {layout.pills.map((pill) => (
        <Pill key={pill.lines.join()} pill={pill} />
      ))}
    </svg>
  );
}

/**
 * Drawn twice, not scaled: across on a computer, top to bottom on a tablet
 * or a phone. Marker ids come from useId, so it may render more than once a
 * page. `late`: mounted after the dialog settled (its chunk came in after
 * the open), so the build starts at once. `column`: a narrow column at any
 * viewport (Connected apps' rail), top to bottom only.
 */
export default function HowItWorksDrawing({
  column = false,
  late = false,
}: Readonly<{ column?: boolean; late?: boolean }>) {
  const lateMark = late ? '' : undefined;
  // A prefix safe in `url(#…)`: React's ids may carry characters it isn't
  const ids = useId().replace(/[^\w-]/g, '');
  if (column) {
    return (
      <Drawing
        className={COLUMN_DRAWING}
        ids={ids}
        late={lateMark}
        layout={DOWN_LAYOUT}
      />
    );
  }
  return (
    <>
      <Drawing
        className={ACROSS_DRAWING}
        ids={ids}
        late={lateMark}
        layout={ACROSS_LAYOUT}
      />
      <Drawing
        className={DOWN_DRAWING}
        ids={ids}
        late={lateMark}
        layout={DOWN_LAYOUT}
      />
    </>
  );
}
