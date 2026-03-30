import { useState, useMemo, useEffect, useRef } from 'react';
import Head from 'next/head';

// ── Pre-loaded data ──────────────────────────────────────────────────────────
const DEFAULT_TOURNAMENTS = {
  'bay-area-amateur-open-2026': {
    name: 'Bay Area Amateur Open @ The Hub Alameda',
    url: 'https://pickleballtournaments.com/tournaments/the-bay-area-amateur-open-at-the-hub-alameda',
    events: {
      mixed35: {
        name: 'Mixed Doubles 3.5',
        isDoubles: true,
        teams: [
          { player: 'Rico Notsu',        partner: 'Ryan Tran',           pd: 3.484, rd: 3.438 },
          { player: 'Yuki Kimura',       partner: 'Hiroshi Akiba',       pd: 3.927, rd: null  },
          { player: 'Jaimelynn Alvarez', partner: 'Wylie Michael Yuen',  pd: 2.959, rd: 4.186 },
          { player: 'Christine Chan',    partner: 'Klint Rose',          pd: 3.595, rd: 3.321 },
          { player: 'Joyce De Leon',     partner: 'Fernando Bernados',   pd: null,  rd: 3.247 },
          { player: 'Phung Gip',         partner: 'Theo Goguely',        pd: null,  rd: 3.475 },
          { player: 'Keenan Graham',     partner: 'Karen Liu',           pd: 3.461, rd: null  },
          { player: 'Tasha Hodgson',     partner: 'Rohan Virgincar',     pd: null,  rd: null  },
          { player: 'Aishika Kumar',     partner: 'Gaurav Kumar',        pd: 3.574, rd: null  },
          { player: 'Terri Main',        partner: 'William Main',        pd: 3.448, rd: 3.448 },
          { player: 'Vivian Mih',        partner: 'David Ta',            pd: 3.196, rd: 3.517 },
          { player: 'mia ocampo',        partner: 'Henry Whittle',       pd: null,  rd: null  },
          { player: 'Olivia Rosenfeld',  partner: 'Matteo Santamaria',   pd: 3.321, rd: 3.491 },
          { player: 'Geonette Woods',    partner: 'Jason Carlay',        pd: 4.035, rd: 3.724 },
        ],
      },
      singles35: {
        name: "Women's Singles 3.5-4.0",
        isDoubles: false,
        teams: [
          { player: 'Rico Notsu',       partner: null, pd: 3.114, rd: null },
          { player: 'Olivia Giddens',   partner: null, pd: 3.916, rd: null },
          { player: 'Karina Lohman',    partner: null, pd: 3.250, rd: null },
          { player: 'Tiffany Robinson', partner: null, pd: 4.250, rd: null },
          { player: 'Eva Trahan',       partner: null, pd: 3.750, rd: null },
        ],
      },
    },
  },
};

const FORMAT_SUGGESTIONS = [
  "Mixed Doubles 2.5","Mixed Doubles 3.0","Mixed Doubles 3.5","Mixed Doubles 4.0","Mixed Doubles 4.5","Mixed Doubles 5.0",
  "Men's Doubles 2.5","Men's Doubles 3.0","Men's Doubles 3.5","Men's Doubles 4.0","Men's Doubles 4.5","Men's Doubles 5.0",
  "Women's Doubles 2.5","Women's Doubles 3.0","Women's Doubles 3.5","Women's Doubles 4.0","Women's Doubles 4.5","Women's Doubles 5.0",
  "Men's Singles 2.5","Men's Singles 3.0","Men's Singles 3.5","Men's Singles 4.0","Men's Singles 4.5","Men's Singles 5.0",
  "Women's Singles 2.5","Women's Singles 3.0","Women's Singles 3.5","Women's Singles 4.0","Women's Singles 4.5","Women's Singles 5.0",
];

function isDoublesFormat(fmt) { return !fmt.toLowerCase().includes('singles'); }
function pn(v) { const n = parseFloat(v); return isNaN(n) ? null : n; }
function calcAvg(pd, rd, isDoubles) {
  if (!isDoubles) return pd ?? null;
  if (pd != null && rd != null) return (pd + rd) / 2;
  return pd ?? rd ?? null;
}

function scoreTargets(myAvg, oppAvg) {
  if (myAvg == null || oppAvg == null) return null;
  const diff = oppAvg - myAvg;
  const myRatio = 1 / (1 + Math.pow(10, diff / 400));
  const oppRatio = 1 - myRatio;
  const winTarget = Math.max(0, Math.min(10, Math.floor(11 / myRatio - 11)));
  const loseTarget = Math.min(10, Math.max(0, Math.ceil(11 * myRatio / oppRatio)));
  return { myRatio, winTarget, loseTarget };
}

function scoreMessage(targets) {
  if (!targets) return null;
  const { myRatio, winTarget, loseTarget } = targets;
  if (myRatio >= 0.5) {
    return [
      `📈 勝つなら 11-${winTarget} 以上でDUPR⬆️`,
      `📉 負けても ${loseTarget}-11 以上なら微減か維持`,
    ];
  }
  return [
    `📈 勝てばどんなスコアでも大幅DUPR⬆️`,
    `📊 負けても ${loseTarget}-11 以上でDUPR維持〜微増`,
    `📉 ${loseTarget - 1}-11 以下はDUPR⬇️`,
  ];
}

// ── Styles ───────────────────────────────────────────────────────────────────
const C = {
  bg: '#0f172a', card: 'rgba(255,255,255,0.04)', border: 'rgba(255,255,255,0.08)',
  gold: '#f6d365', orange: '#fda085', muted: '#64748b', text: '#e2e8f0',
};
const inp = {
  width: '100%', padding: '9px 12px', background: '#1e293b',
  border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8,
  color: '#e2e8f0', fontSize: 13, boxSizing: 'border-box',
};
const lbl = { display: 'block', color: '#64748b', fontSize: 11, marginBottom: 5 };

function AutoComplete({ value, onChange, suggestions, placeholder }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  const filtered = value
    ? suggestions.filter(s => s.toLowerCase().includes(value.toLowerCase()))
    : suggestions;

  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <input value={value} onChange={e => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)} placeholder={placeholder} style={inp} />
      {open && filtered.length > 0 && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 200,
          background: '#1e293b', border: '1px solid rgba(255,255,255,0.15)',
          borderRadius: 8, marginTop: 4, maxHeight: 200, overflowY: 'auto',
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
        }}>
          {filtered.map((s, i) => (
            <div key={i} onMouseDown={() => { onChange(s); setOpen(false); }}
              style={{
                padding: '8px 12px', cursor: 'pointer', fontSize: 13,
                color: s === value ? C.gold : C.text,
                borderBottom: i < filtered.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.07)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >{s}</div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [tournaments, setTournaments] = useState(DEFAULT_TOURNAMENTS);
  const [tab, setTab] = useState('analyze');
  const [tourneyKey, setTourneyKey] = useState(Object.keys(DEFAULT_TOURNAMENTS)[0]);
  const [mode, setMode] = useState('mixed35');
  const [myPlayer, setMyPlayer] = useState('Rico Notsu');
  const [overrideDupr, setOverrideDupr] = useState('');
  const [overridePartner, setOverridePartner] = useState('');
  const [overridePartnerDupr, setOverridePartnerDupr] = useState('');
  const [expandedIdx, setExpandedIdx] = useState(null);
  const [editingDupr, setEditingDupr] = useState({});

  // Add form
  const [newUrl, setNewUrl] = useState('');
  const [newFormat, setNewFormat] = useState("Mixed Doubles 3.5");
  const [myName, setMyName] = useState('');
  const [myPartner, setMyPartner] = useState('');
  const [myDuprInput, setMyDuprInput] = useState('');
  const [myPartnerDuprInput, setMyPartnerDuprInput] = useState('');
  const [fetching, setFetching] = useState(false);
  const [fetchErr, setFetchErr] = useState('');
  const [fetchedTeams, setFetchedTeams] = useState(null);

  const tourney = tournaments[tourneyKey];
  const event = tourney?.events[mode];
  const isDoubles = event?.isDoubles ?? true;
  const newIsDoubles = isDoublesFormat(newFormat);

  useEffect(() => {
    if (tourney && !tourney.events[mode]) setMode(Object.keys(tourney.events)[0]);
  }, [tourneyKey]);

  useEffect(() => {
    if (event?.teams?.length) setMyPlayer(event.teams[0].player);
    setOverrideDupr(''); setOverridePartner(''); setOverridePartnerDupr('');
    setExpandedIdx(null); setEditingDupr({});
  }, [mode, tourneyKey]);

  const myEntry = event?.teams.find(t =>
    myPlayer && t.player.toLowerCase().includes(myPlayer.toLowerCase().split(' ')[0])
  );
  const myDupr = overrideDupr !== '' ? pn(overrideDupr) : myEntry?.pd ?? null;
  const partnerDuprR = overridePartnerDupr !== '' ? pn(overridePartnerDupr) : myEntry?.rd ?? null;
  const partnerNameR = overridePartner !== '' ? overridePartner : myEntry?.partner ?? '';

  const myAvg = useMemo(() => {
    if (myDupr == null) return null;
    if (!isDoubles) return myDupr;
    if (partnerDuprR != null) return (myDupr + partnerDuprR) / 2;
    return myDupr;
  }, [myDupr, partnerDuprR, isDoubles]);

  const teamsWithEdits = useMemo(() => {
    if (!event) return [];
    return event.teams.map((t, i) => ({
      ...t,
      pd: editingDupr[`${i}_p`] !== undefined ? pn(editingDupr[`${i}_p`]) : t.pd,
      rd: editingDupr[`${i}_r`] !== undefined ? pn(editingDupr[`${i}_r`]) : t.rd,
    }));
  }, [event, editingDupr]);

  const opponents = useMemo(() => {
    if (!event) return [];
    return teamsWithEdits
      .filter(t => !myPlayer || !t.player.toLowerCase().includes(myPlayer.toLowerCase().split(' ')[0]))
      .map(t => {
        const avg = calcAvg(t.pd, t.rd, isDoubles);
        const diff = myAvg != null && avg != null ? avg - myAvg : null;
        const wp = diff != null ? Math.round(100 / (1 + Math.pow(10, diff / 400))) : null;
        const em = diff == null ? '❓' : diff > 0.3 ? '🔴' : diff > -0.3 ? '🟡' : '🟢';
        const adv = diff == null ? 'DUPR未入力' : diff > 0.3 ? '格上' : diff > -0.3 ? '同格' : '格下';
        const targets = myAvg != null && avg != null ? scoreTargets(myAvg, avg) : null;
        const scoreLines = scoreMessage(targets);
        const wName = isDoubles && t.pd != null && t.rd != null ? (t.pd < t.rd ? t.player : t.partner) : null;
        const wDupr = wName ? Math.min(t.pd, t.rd) : null;
        return { ...t, avg, diff, wp, em, adv, scoreLines, wName, wDupr };
      })
      .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
  }, [teamsWithEdits, myPlayer, myAvg, isDoubles]);

  const valid = opponents.filter(o => o.avg != null && o.diff != null);
  const avgOpp = valid.length ? valid.reduce((s, o) => s + o.avg, 0) / valid.length : null;
  const keyMatch = valid.reduce((b, o) => b == null || Math.abs(o.diff) < Math.abs(b.diff) ? o : b, null);
  const stars = avgOpp == null || myAvg == null ? 0
    : Math.abs(avgOpp - myAvg) < 0.2 ? 5 : Math.abs(avgOpp - myAvg) < 0.5 ? 4 : 3;

  // ── サーバーサイドAPIで選手取得 ──
  const handleFetch = async () => {
    setFetchErr(''); setFetching(true); setFetchedTeams(null);
    try {
      const res = await fetch(`/api/players?url=${encodeURIComponent(newUrl)}&format=${encodeURIComponent(newFormat)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '取得に失敗しました');
      setFetchedTeams(data.teams);
    } catch (e) {
      setFetchErr(e.message);
    } finally {
      setFetching(false);
    }
  };

  const handleAdd = () => {
    if (!fetchedTeams?.length) { setFetchErr('先に「選手を取得」してください'); return; }
    const isDb = newIsDoubles;
    const key = `custom-${Date.now()}`;
    const name = newUrl.replace(/.*\/tournaments\//, '').replace(/\/.*/, '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const myNameTrimmed = myName.trim();
    let teams = [...fetchedTeams];
    if (myNameTrimmed && !teams.find(t => t.player.toLowerCase().includes(myNameTrimmed.toLowerCase().split(' ')[0]))) {
      teams = [{ player: myNameTrimmed, partner: myPartner.trim() || '', pd: pn(myDuprInput) ?? null, rd: pn(myPartnerDuprInput) ?? null }, ...teams];
    } else {
      teams = teams.map(t => {
        if (myNameTrimmed && t.player.toLowerCase().includes(myNameTrimmed.toLowerCase().split(' ')[0])) {
          return { ...t, partner: myPartner.trim() || t.partner, pd: pn(myDuprInput) ?? t.pd, rd: pn(myPartnerDuprInput) ?? t.rd };
        }
        return t;
      });
    }
    setTournaments(prev => ({ ...prev, [key]: { name, url: newUrl, events: { event1: { name: newFormat, isDoubles: isDb, teams } } } }));
    setTourneyKey(key); setMode('event1'); setTab('analyze');
    setMyPlayer(myNameTrimmed || teams[0]?.player || '');
    setNewUrl(''); setNewFormat('Mixed Doubles 3.5');
    setMyName(''); setMyPartner(''); setMyDuprInput(''); setMyPartnerDuprInput('');
    setFetchedTeams(null); setFetchErr('');
  };

  const emBg = em => em === '🔴' ? 'rgba(239,68,68,0.07)' : em === '🟡' ? 'rgba(234,179,8,0.07)' : em === '🟢' ? 'rgba(34,197,94,0.07)' : C.card;
  const emBr = em => em === '🔴' ? 'rgba(239,68,68,0.25)' : em === '🟡' ? 'rgba(234,179,8,0.25)' : em === '🟢' ? 'rgba(34,197,94,0.25)' : C.border;

  return (
    <>
      <Head>
        <title>DUPR Bracket Analyzer 🏓</title>
        <meta name="description" content="ピックルボールのトーナメントブラケットをDUPRで分析" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <div style={{ minHeight: '100vh', background: C.bg, color: C.text, fontFamily: "'Trebuchet MS', sans-serif", padding: '20px 16px', boxSizing: 'border-box' }}>

        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 40 }}>🏓</div>
          <h1 style={{ margin: '4px 0 4px', fontSize: 24, fontWeight: 'bold', background: `linear-gradient(90deg,${C.gold},${C.orange})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            DUPR Bracket Analyzer
          </h1>
          <p style={{ color: C.muted, fontSize: 12, margin: 0 }}>対戦相手のDUPRを分析して試合戦略を立てよう</p>
        </div>

        {/* Tabs */}
        <div style={{ maxWidth: 660, margin: '0 auto 20px', display: 'flex', gap: 8 }}>
          {[['analyze', '📊 分析'], ['add', '➕ 大会を追加']].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} style={{
              flex: 1, padding: '10px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 13,
              background: tab === k ? `linear-gradient(135deg,${C.gold},${C.orange})` : 'rgba(255,255,255,0.06)',
              color: tab === k ? '#1a1a2e' : C.muted, fontWeight: tab === k ? 'bold' : 'normal',
            }}>{l}</button>
          ))}
        </div>

        {/* ── ANALYZE TAB ── */}
        {tab === 'analyze' && (
          <>
            <div style={{ maxWidth: 660, margin: '0 auto 16px', background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={lbl}>大会</label>
                  <select value={tourneyKey} onChange={e => setTourneyKey(e.target.value)} style={inp}>
                    {Object.entries(tournaments).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={lbl}>カテゴリ</label>
                  <select value={mode} onChange={e => setMode(e.target.value)} style={inp}>
                    {Object.entries(tourney?.events || {}).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={lbl}>自分の名前</label>
                <select value={myPlayer} onChange={e => { setMyPlayer(e.target.value); setOverrideDupr(''); setOverridePartner(''); setOverridePartnerDupr(''); }} style={inp}>
                  {event?.teams.map(t => <option key={t.player} value={t.player}>{t.player}</option>)}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: isDoubles ? '1fr 1fr 1fr' : '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={lbl}>自分のDUPR（任意）{myEntry?.pd != null && overrideDupr === '' && <span style={{ color: C.gold, marginLeft: 6 }}>✨{myEntry.pd}</span>}</label>
                  <input type="number" step="0.001" value={overrideDupr !== '' ? overrideDupr : (myEntry?.pd ?? '')} onChange={e => setOverrideDupr(e.target.value)} placeholder="例: 3.484" style={inp} />
                </div>
                {isDoubles && <>
                  <div>
                    <label style={lbl}>パートナー名（任意）</label>
                    <input value={overridePartner} onChange={e => setOverridePartner(e.target.value)} placeholder={myEntry?.partner || 'パートナー名'} style={inp} />
                  </div>
                  <div>
                    <label style={lbl}>パートナーDUPR（任意）{myEntry?.rd != null && overridePartnerDupr === '' && <span style={{ color: C.gold, marginLeft: 6 }}>✨{myEntry.rd}</span>}</label>
                    <input type="number" step="0.001" value={overridePartnerDupr !== '' ? overridePartnerDupr : (myEntry?.rd ?? '')} onChange={e => setOverridePartnerDupr(e.target.value)} placeholder="例: 3.438" style={inp} />
                  </div>
                </>}
              </div>
            </div>

            {myAvg != null && (
              <div style={{ maxWidth: 660, margin: '0 auto 16px', background: 'rgba(246,211,101,0.07)', border: '1px solid rgba(246,211,101,0.2)', borderRadius: 12, padding: '12px 16px', fontSize: 14 }}>
                <span style={{ color: C.gold, fontWeight: 'bold' }}>あなたのチーム: </span>
                {myPlayer}{isDoubles && ` & ${partnerNameR || '?'}`}
                <span style={{ color: C.muted, marginLeft: 8 }}>avg DUPR: {myAvg.toFixed(3)}</span>
              </div>
            )}

            {opponents.length > 0 && (
              <div style={{ maxWidth: 660, margin: '0 auto 16px' }}>
                <div style={{ color: C.muted, fontSize: 11, marginBottom: 8, paddingLeft: 2 }}>
                  ブラケット（強い順）{myAvg == null && <span style={{ marginLeft: 8, color: '#475569' }}>※DUPRを入力すると勝率・スコア目標が表示されます</span>}
                </div>
                {opponents.map((t, i) => {
                  const isExp = expandedIdx === i;
                  const origIdx = event.teams.findIndex(ot => ot.player === t.player);
                  return (
                    <div key={i} style={{ background: emBg(t.em), border: `1px solid ${emBr(t.em)}`, borderRadius: 12, marginBottom: 8, overflow: 'hidden' }}>
                      <div style={{ padding: '12px 14px', cursor: 'pointer' }} onClick={() => setExpandedIdx(isExp ? null : i)}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div style={{ fontWeight: 'bold', fontSize: 15 }}>
                            {i + 1}. {myAvg != null ? t.em : ''} {t.player}{t.partner ? ` & ${t.partner}` : ''}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {t.avg != null && (
                              <div style={{ fontSize: 13, color: C.muted, textAlign: 'right' }}>
                                {t.avg.toFixed(3)}
                                {t.diff != null && <span style={{ marginLeft: 6, color: t.diff > 0 ? '#f87171' : '#4ade80' }}>{t.diff >= 0 ? '+' : ''}{t.diff.toFixed(3)}</span>}
                              </div>
                            )}
                            <span style={{ color: C.muted, fontSize: 11 }}>{isExp ? '▲' : '▼'}</span>
                          </div>
                        </div>
                        {t.avg != null && t.diff != null && (
                          <div style={{ fontSize: 13, marginTop: 4 }}>
                            <span style={{ color: '#94a3b8' }}>勝率{t.wp}%</span>
                            <span style={{ color: '#64748b', marginLeft: 8 }}>{t.adv}</span>
                          </div>
                        )}
                        {t.avg == null && <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>▼ タップしてDUPRを入力</div>}
                        {t.wName && <div style={{ fontSize: 12, color: C.orange, marginTop: 3 }}>💡 狙い目: {t.wName} (DUPR {t.wDupr.toFixed(3)})</div>}
                      </div>
                      {isExp && (
                        <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', background: 'rgba(0,0,0,0.2)', padding: '12px 14px' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: isDoubles ? '1fr 1fr' : '1fr', gap: 8, marginBottom: 12 }}>
                            <div>
                              <label style={{ ...lbl, color: '#94a3b8' }}>{t.player} のDUPR</label>
                              <input type="number" step="0.001" value={editingDupr[`${origIdx}_p`] ?? t.pd ?? ''} placeholder="例: 3.484"
                                onChange={e => setEditingDupr(prev => ({ ...prev, [`${origIdx}_p`]: e.target.value }))}
                                style={{ ...inp, background: 'rgba(255,255,255,0.06)' }} />
                            </div>
                            {isDoubles && t.partner && (
                              <div>
                                <label style={{ ...lbl, color: '#94a3b8' }}>{t.partner} のDUPR</label>
                                <input type="number" step="0.001" value={editingDupr[`${origIdx}_r`] ?? t.rd ?? ''} placeholder="例: 3.438"
                                  onChange={e => setEditingDupr(prev => ({ ...prev, [`${origIdx}_r`]: e.target.value }))}
                                  style={{ ...inp, background: 'rgba(255,255,255,0.06)' }} />
                              </div>
                            )}
                          </div>
                          {t.scoreLines ? (
                            <>
                              <div style={{ fontSize: 11, color: C.muted, marginBottom: 6, fontWeight: 'bold', letterSpacing: 1 }}>DUPR増減のスコア目標</div>
                              {t.scoreLines.map((line, li) => <div key={li} style={{ fontSize: 13, color: C.text, marginBottom: 4, paddingLeft: 4 }}>{line}</div>)}
                              <div style={{ marginTop: 8, fontSize: 11, color: '#475569' }}>※ EloベースDUPR期待値より算出。実際の増減はマッチ数・信頼度により変動</div>
                            </>
                          ) : (
                            <div style={{ fontSize: 12, color: '#475569' }}>DUPRを入力するとスコア目標が表示されます</div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {avgOpp != null && myAvg != null && (
              <div style={{ maxWidth: 660, margin: '0 auto', background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
                {keyMatch && (
                  <div style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)', borderRadius: 10, padding: '10px 14px', marginBottom: 12, fontSize: 14 }}>
                    ⚠️ <span style={{ color: '#fbbf24', fontWeight: 'bold' }}>最重要試合: </span>
                    {keyMatch.player}{keyMatch.partner ? ` & ${keyMatch.partner}` : ''}
                    <span style={{ color: C.muted }}> 勝率{keyMatch.wp}%</span>
                  </div>
                )}
                <div style={{ fontSize: 14 }}>
                  <span style={{ color: C.muted }}>📈 おすすめ度: </span>
                  {'⭐️'.repeat(stars)}
                  <span style={{ color: C.muted, fontSize: 12, marginLeft: 8 }}>
                    avg対戦相手: {avgOpp.toFixed(3)}　差: {(avgOpp - myAvg) >= 0 ? '+' : ''}{(avgOpp - myAvg).toFixed(3)}
                  </span>
                </div>
              </div>
            )}
          </>
        )}

        {/* ── ADD TAB ── */}
        {tab === 'add' && (
          <div style={{ maxWidth: 660, margin: '0 auto', background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24 }}>
            <h3 style={{ margin: '0 0 4px', fontSize: 16, color: C.gold }}>➕ 新しい大会を追加</h3>
            <p style={{ margin: '0 0 20px', fontSize: 12, color: C.muted }}>URLと形式を入力して「選手を自動取得」を押すと参加者一覧が取得されます</p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 200px', gap: 12, marginBottom: 16 }}>
              <div>
                <label style={lbl}>大会URL *</label>
                <input value={newUrl} onChange={e => setNewUrl(e.target.value)} placeholder="https://pickleballtournaments.com/tournaments/..." style={inp} />
              </div>
              <div>
                <label style={lbl}>形式 *</label>
                <AutoComplete value={newFormat} onChange={setNewFormat} suggestions={FORMAT_SUGGESTIONS} placeholder="例: Men's Doubles 4.5" />
                {newFormat && <div style={{ marginTop: 4, fontSize: 11, color: C.muted }}>{newIsDoubles ? 'ダブルス' : 'シングルス'}形式</div>}
              </div>
            </div>

            <div style={{ background: 'rgba(246,211,101,0.05)', border: '1px solid rgba(246,211,101,0.15)', borderRadius: 10, padding: 12, marginBottom: 16 }}>
              <div style={{ fontSize: 11, color: C.gold, marginBottom: 10, fontWeight: 'bold' }}>自分の情報</div>
              <div style={{ display: 'grid', gridTemplateColumns: newIsDoubles ? '1fr 1fr 80px 80px' : '1fr 80px', gap: 8 }}>
                <div>
                  <label style={lbl}>本人名</label>
                  <input value={myName} onChange={e => setMyName(e.target.value)} placeholder="例: Kazuki Notsu" style={inp} />
                </div>
                {newIsDoubles && <div>
                  <label style={lbl}>パートナー名</label>
                  <input value={myPartner} onChange={e => setMyPartner(e.target.value)} placeholder="例: Mikey Sasagawa" style={inp} />
                </div>}
                <div>
                  <label style={lbl}>DUPR（任意）</label>
                  <input type="number" step="0.001" value={myDuprInput} onChange={e => setMyDuprInput(e.target.value)} placeholder="4.05" style={inp} />
                </div>
                {newIsDoubles && <div>
                  <label style={lbl}>相手DUPR（任意）</label>
                  <input type="number" step="0.001" value={myPartnerDuprInput} onChange={e => setMyPartnerDuprInput(e.target.value)} placeholder="3.5" style={inp} />
                </div>}
              </div>
            </div>

            <button onClick={handleFetch} disabled={fetching || !newUrl.trim() || !newFormat.trim()} style={{
              width: '100%', padding: 12, marginBottom: 12,
              background: (!newUrl.trim() || !newFormat.trim() || fetching) ? 'rgba(255,255,255,0.08)' : 'linear-gradient(135deg,#3b82f6,#6366f1)',
              border: 'none', borderRadius: 10,
              color: (!newUrl.trim() || !newFormat.trim() || fetching) ? '#475569' : 'white',
              fontSize: 14, fontWeight: 'bold', cursor: fetching || !newUrl.trim() || !newFormat.trim() ? 'not-allowed' : 'pointer',
            }}>
              {fetching ? '⏳ 取得中...' : '🔄 選手を自動取得'}
            </button>

            {fetchErr && <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, padding: '10px 12px', marginBottom: 12, fontSize: 13, color: '#fca5a5' }}>⚠️ {fetchErr}</div>}

            {fetchedTeams && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, color: '#4ade80', marginBottom: 10 }}>✅ {fetchedTeams.length}チームを取得しました</div>
                <div style={{ maxHeight: 200, overflowY: 'auto', background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: 8 }}>
                  {fetchedTeams.map((t, i) => (
                    <div key={i} style={{ fontSize: 13, color: C.text, padding: '4px 8px', borderBottom: i < fetchedTeams.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}>
                      {t.player}{t.partner ? ` & ${t.partner}` : ''}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button onClick={handleAdd} disabled={!fetchedTeams?.length} style={{
              width: '100%', padding: 13,
              background: fetchedTeams?.length ? `linear-gradient(135deg,${C.gold},${C.orange})` : 'rgba(255,255,255,0.08)',
              border: 'none', borderRadius: 10,
              color: fetchedTeams?.length ? '#1a1a2e' : '#475569',
              fontSize: 15, fontWeight: 'bold', cursor: fetchedTeams?.length ? 'pointer' : 'not-allowed',
            }}>
              {fetchedTeams?.length ? '分析を開始する →' : '① URLと形式を入力して選手を取得してください'}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
