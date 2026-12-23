import { useCountUp } from '../lib/useCountUp';
import { factTone, fmtChange, fmtForecast, fmtLevel, fmtValue } from '../lib/numbers';
import type { ReportFact } from '../store/gameStore';

/**
 * One number that moved: label, before to after, and a bar. A month stat inside a card is that
 * move's share ("Approval, from this: −3"): the month's own value lives on the tiles, so the two
 * never show different "after" numbers (lib/numbers.ts). Colour follows good or bad for you.
 * Every figure is whole (the formatter), the count-up included: it never shows a decimal on its way.
 */
export function FactRow({ f, i }: { f: ReportFact; i: number }) {
  const v = useCountUp(f.after - f.before, 900, 300 + i * 180);
  const tone = factTone(f);
  const unit = f.unit && f.unit !== 'troops' ? f.unit : '';
  const scale = Math.max(Math.abs(f.before), Math.abs(f.after), 1);
  if (f.share)
    return (
      <li className={`fact share ${tone}`} style={{ animationDelay: `${0.2 + i * 0.15}s` }}>
        <span className="fact-label">
          {f.label}
          {/ from your move$/.test(f.label) ? '' : ', from this'}
        </span>
        <span className="fact-nums num">
          <em className="fact-chip">{fmtForecast(f.after - f.before, f.unit)}</em>
          {unit && <small>{unit}</small>}
        </span>
      </li>
    );
  return (
    <li className={`fact ${tone}`} style={{ animationDelay: `${0.2 + i * 0.15}s` }}>
      <span className="fact-label">{f.label}</span>
      <span className="fact-nums num">
        {fmtValue(f.before, f.unit)}
        <i aria-hidden> → </i>
        <b>{fmtValue(f.before + v, f.unit)}</b>
        {unit && <small>{unit}</small>}
        {tone !== 'flat' && <em className="fact-chip">{fmtChange(f.before, f.after, f.unit)}</em>}
      </span>
      <span className="fact-bar" aria-hidden>
        <span className="fb-before" style={{ width: `${(Math.abs(f.before) / scale) * 100}%` }} />
        <span className="fb-after" style={{ width: `${(Math.abs(f.before + v) / scale) * 100}%` }} />
      </span>
    </li>
  );
}

/**
 * A HUD stat counting from its value last month to now. The delta is coloured good or bad for the
 * player (a drop in world tension is good), the same rule as every fact (lib/numbers.ts). Whole
 * numbers on the way and at the end; the change is the difference of the two shown figures.
 */
export function StatCount({ label, before, after, i, suffix = '' }: { label: string; before: number; after: number; i: number; suffix?: string }) {
  const d = after - before;
  const v = useCountUp(d, 900, 400 + i * 150);
  const tone = Math.abs(d) <= 0.4 ? 'flat' : factTone({ label, before, after });
  return (
    <div className={`db-stat ${tone}`}>
      <span className="db-stat-label">{label}</span>
      <span className="db-stat-value num">
        {fmtLevel(before + v)}
        {suffix}
      </span>
      <span className="db-stat-delta num">{fmtChange(before, after)}</span>
    </div>
  );
}
