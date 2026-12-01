import React from 'react';
import { Body, Card, H, Screen, SectionLabel } from '@/components/ui';
import { SOURCE_LIMITATION } from '@/services/provider';

const ITEMS: [string, string][] = [
  ['Source', 'SearchApi third-party responses requested with YouTube property and checked for matching region/window/seed echoes. Six YouTube-versus-Web comparisons returned distinct datasets; that supports property separation, not independent Google verification. Original provider links may omit the property, so the app also constructs correctly scoped exploration links. Manual imports are optional and user-asserted.'],
  ['Top vs Rising', 'Top values are a 0-100 relative index within that export. Rising values are percentage growth versus the prior period; Breakout means Google reported growth above 5000%.'],
  ['Ranking', 'Automatic Top rows retain provider Top positions. Rising-only queries have no fabricated combined rank. Optional imports rank only within their selected list. No rank change or growth is inferred between independently normalized batches.'],
  ['Titles', 'A title is a candidate extracted from query text, such as dropping "full movie". It is not matched to a film database. Original language, search language and release year remain unknown. Exact repeated query observations are deduplicated; different phrases are never automatically merged into a film.'],
  ['History', 'Raw observations are retained, but independently normalized scores are not charted as a continuous trend. Consistent, declining, newly discovered and cross-country film rankings require verified identity and comparable observations and are not computed in manual mode.'],
  ['Freshness', 'A batch older than its window (4 or 24 hours) is flagged stale.'],
];

export default function Methodology() {
  return (
    <Screen header={false} tab={false}>
      <Card tone="red"><Body style={{ fontSize: 13 }}>{SOURCE_LIMITATION}</Body></Card>
      {ITEMS.map(([t, b]) => (
        <React.Fragment key={t}>
          <SectionLabel>{t}</SectionLabel>
          <H style={{ fontSize: 14, fontFamily: 'Inter_400Regular', lineHeight: 21 }}>{b}</H>
        </React.Fragment>
      ))}
    </Screen>
  );
}
