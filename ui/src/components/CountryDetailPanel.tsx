import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { countryNames, useGameStore, useViewCountry } from '../store/gameStore';
import { useLayout } from '../lib/layout';
import { useModalFocus } from '../lib/useModalFocus';
import type { UncertainRange } from '../store/gameStore';
import { ordersFor } from '../lib/orders';
import { OrderCard } from './orders/OrderCard';
import { ExplainText } from './learn/ExplainText';
import { LeaderLink } from './learn/LeaderLink';
import { useCodex } from './learn/explain';
import { CountryPicker, RelationChip } from './orders/CountryPicker';

function fmtMoney(n: number): string {
  if (n >= 1e12) return `$${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(0)}B`;
  return `$${(n / 1e6).toFixed(0)}M`;
}

function Range({ r, fmt }: { r: UncertainRange; fmt: (n: number) => string }) {
  if (r.confidence > 85) return <b>{fmt((r.low + r.high) / 2)}</b>;
  return (
    <b title={`Confidence: ${Math.round(r.confidence)}%`}>
      {fmt(r.low)} – {fmt(r.high)}
    </b>
  );
}

const S = {
  panel: {
    position: 'absolute' as const,
    top: 64,
    right: 12,
    width: 'min(380px, calc(100vw - 24px))',
    maxHeight: 'calc(100% - 100px)',
    overflowY: 'auto' as const,
    background: 'rgba(20,27,39,0.96)',
    border: '1px solid #2a3546',
    borderRadius: 10,
    padding: 14,
    color: '#ddd',
    zIndex: 6,
    fontSize: 13,
  },
  h: { margin: '0 0 2px 0', fontSize: 18, color: '#fff' },
  sub: { color: '#9aa', fontSize: 11, marginBottom: 8 },
  section: { borderTop: '1px solid #2a2e3a', marginTop: 10, paddingTop: 8 },
  sectionTitle: {
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
    color: '#778',
    marginBottom: 6,
  },
  row: { display: 'flex', justifyContent: 'space-between', marginBottom: 3 },
  actionBtn: {
    display: 'block',
    width: '100%',
    textAlign: 'left' as const,
    background: '#1a1e28',
    border: '1px solid #2a2e3a',
    color: '#dde',
    borderRadius: 6,
    padding: '6px 10px',
    marginBottom: 4,
    cursor: 'pointer',
    fontSize: 12,
  },
};

const LEVEL_COLORS: Record<string, string> = {
  MILITARY_PACT: '#39c46a',
  PROFITABLE: '#74c476',
  BENEFICIAL: '#a1d99b',
  FAVOURABLE: '#c7e9c0',
  SATISFACTORY: '#aaa',
  LAMENTABLE: '#fc9272',
  WAR: '#ff4040',
};

export function CountryDetailPanel({ inline = false }: { inline?: boolean } = {}) {
  const selectedCountryId = useGameStore((s) => s.selectedCountryId);
  const selectCountry = useGameStore((s) => s.selectCountry);
  const ref = useRef<HTMLDivElement>(null);
  // As the order menu: on the short screen's Map mode the map is a 240 px column beside the scene
  // card, so the dossier opens over the card's column, in front of it and wholly in view, and while
  // it covers the card it is a layer, the Desk switch kept live (F-02-5). Elsewhere it is unchanged.
  const low = useLayout().low;
  const mapMode = useGameStore((s) => s.deskMode === 'map');
  const cover = !inline && low && mapMode;
  useModalFocus(cover, { ref, onDismiss: () => selectCountry(null), keep: () => [document.querySelector('[data-desk-switch]')] });
  // Closed with the focus in it, the focus goes back to the map, not to the page
  useEffect(
    () => () => {
      requestAnimationFrame(() => {
        const a = document.activeElement;
        if (!a || a === document.body) document.querySelector<HTMLElement>('.maplibregl-canvas')?.focus({ preventScroll: true });
      });
    },
    [],
  );
  const setFocus = useGameStore((s) => s.setFocus);
  const gameOver = useGameStore((s) => s.gameOver);
  const me = useGameStore((s) => s.worldState?.countries.find((c) => c.id === s.worldState?.playerCountryId));
  const view = useViewCountry(selectedCountryId);
  const [showHistory, setShowHistory] = useState(false);
  const [allOrders, setAllOrders] = useState(false);
  // The dossier never marks its own subject (density rule 4: Russia's dossier does not mark "Russia")
  const codex = useCodex();
  const selfIds = codex && view ? codex.entries.filter((e) => e.kind === 'place' && e.countryId === view.id && e.name === view.name).map((e) => e.id) : [];

  if (!view) return null;

  const sys = view.politicalSystem;
  const election =
    sys.electionCycleMonths > 0 && sys.nextElectionTurn !== null
      ? `every ${Math.round(sys.electionCycleMonths / 12)} yrs`
      : 'none scheduled';

  const panel = (
    <div ref={ref} className={cover ? 'dossier cover' : 'dossier'} style={S.panel} role="region" aria-label={`Dossier: ${view.name}`}>
      <button
        onClick={() => selectCountry(null)}
        style={{ float: 'right', background: 'none', border: 'none', color: '#888', cursor: 'pointer', fontSize: 20, width: 44, height: 44, margin: '-10px -10px 0 0' }}
        aria-label="Close the dossier"
      >
        ×
      </button>
      <h3 style={S.h}>
        {view.name}
        {(view.nuclearStatus === 'ARMED' || view.nuclearStatus === 'TESTED') && ' ☢'}
      </h3>
      <div style={S.sub}>
        {view.leader.title} <LeaderLink countryId={view.id} style={{ color: '#ccd' }} /> ·{' '}
        {view.leader.style.toLowerCase()} · {view.leader.sinceTurn === 0 ? 'in power before your term' : `in power since month ${view.leader.sinceTurn}`}
      </div>

      {!view.isPlayer && (
        <div className="dossier-pick">
          <CountryPicker value={view.id} onChange={(id) => selectCountry(id)} compact label="Dossier" />
        </div>
      )}
      {!view.isPlayer && (
        <div
          style={{
            background: '#161a24',
            borderRadius: 6,
            padding: '6px 10px',
            marginBottom: 6,
            border: `1px solid ${LEVEL_COLORS[view.diplomaticLevel] ?? '#2a2e3a'}`,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          Relations: <RelationChip id={view.id} />
          <b style={{ color: LEVEL_COLORS[view.diplomaticLevel] ?? '#ccc', textTransform: 'lowercase' }}>
            {view.diplomaticLevel.replace(/_/g, ' ')}
          </b>
        </div>
      )}

      <div style={S.section}>
        <div style={S.sectionTitle}>Government</div>
        <div style={S.row}><span>System</span><b>{sys.type.replace(/_/g, ' ')}</b></div>
        <div style={S.row}><span>Power centers</span><b>{sys.powerCenters.map((p) => p.replace('_', ' ')).join(', ')}</b></div>
        <div style={S.row}><span>Elections</span><b>{election}</b></div>
        {view.insurgencyLevel !== 'NONE' && (
          <div style={S.row}><span>🔥 Insurgency</span><b style={{ color: '#ff922b' }}>{view.insurgencyLevel}</b></div>
        )}
      </div>

      <div style={S.section}>
        <div style={S.sectionTitle}>
          Intelligence estimate {!view.isPlayer && `(${Math.round(view.intelConfidence)}% confidence)`}
        </div>
        {!view.isPlayer && (
          <div style={{ height: 4, background: '#222', borderRadius: 2, marginBottom: 8 }}>
            <div
              style={{
                height: 4,
                width: `${view.intelConfidence}%`,
                background: view.intelConfidence > 65 ? '#39c46a' : view.intelConfidence > 35 ? '#e6a23c' : '#c92a2a',
                borderRadius: 2,
              }}
            />
          </div>
        )}
        <div style={S.row}><span>GDP</span><Range r={view.gdp} fmt={fmtMoney} /></div>
        <div style={S.row}><span>Stability</span><Range r={view.stability} fmt={(x) => `${Math.round(x)}%`} /></div>
        <div style={S.row}><span>Manpower</span><Range r={view.manpower} fmt={(x) => `${Math.round(x / 1000)}k`} /></div>
        <div style={S.row}>
          <span>Nuclear</span>
          <b style={{ color: view.nuclearStatus === 'ARMED' || view.nuclearStatus === 'TESTED' ? '#ffd43b' : '#ccc' }}>
            {view.nuclearStatus}
            {view.nuclearProgress && view.nuclearStatus === 'DEVELOPING'
              ? ` (~${Math.round(view.nuclearProgress.estimate)}%)`
              : ''}
          </b>
        </div>
        {view.alliances.length > 0 && (
          <div style={S.row}><span>Pacts</span><b>{countryNames(view.alliances)}</b></div>
        )}
        {view.atWarWith.length > 0 && (
          <div style={S.row}><span>⚔️ At war with</span><b style={{ color: '#ff4040' }}>{countryNames(view.atWarWith)}</b></div>
        )}
      </div>

      {view.history.narrative && (
        <div style={S.section}>
          <div style={S.sectionTitle}>National character</div>
          <ExplainText as="div" style={{ color: '#bbc', fontSize: 12, fontStyle: 'italic' }} text={view.history.narrative} exclude={selfIds} info where={view.name} />
          <button
            onClick={() => setShowHistory(!showHistory)}
            style={{ ...S.actionBtn, marginTop: 6, textAlign: 'center' }}
          >
            {showHistory ? 'Hide' : 'Show'} historical record
          </button>
          {showHistory && (
            <div style={{ marginTop: 4 }}>
              {view.history.keyEvents.map((e) => (
                <div key={e.year + e.event} style={{ marginBottom: 5, fontSize: 11 }}>
                  <b style={{ color: '#9ab' }}>{e.year}</b>, <ExplainText text={e.event} exclude={selfIds} where={view.name} />
                  <div style={{ color: '#788' }}>{e.impact}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!view.isPlayer && !gameOver && me && (
        <div style={S.section}>
          <div style={S.sectionTitle}>Orders for {view.name}</div>
          {(() => {
            // The same registry, cards and ordering as the map menu; "All" is the desk's list
            const all = ordersFor(me, view, { expanded: true });
            const short = ordersFor(me, view);
            const list = allOrders || short.length === 0 ? all : short;
            return (
              <div className="ord-list dossier-orders">
                {list.map((def) => (
                  <OrderCard key={def.id} def={def} targetId={view.id} variant="row" compact onOpen={(i) => setFocus({ kind: 'order', id: String(i) })} />
                ))}
                {all.length > short.length && short.length > 0 && (
                  <button className="ord-more" onClick={() => setAllOrders((v) => !v)} aria-expanded={allOrders}>
                    {allOrders ? 'Fewer orders' : `All ${all.length} orders for ${view.name}`}
                  </button>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
  return cover ? createPortal(panel, document.body) : panel;
}
