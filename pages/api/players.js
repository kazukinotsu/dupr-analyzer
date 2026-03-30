// pages/api/players.js
// pickleballtournaments.comからサーバーサイドで選手データを取得
// CORSの問題なくフロントエンドから呼び出せる

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { url, format } = req.query;
  if (!url || !format) {
    return res.status(400).json({ error: 'url and format are required' });
  }

  try {
    const slug = url.replace(/.*\/tournaments\//, '').replace(/\/.*/, '');
    const isDoubles = !format.toLowerCase().includes('singles');

    // 1. トーナメントページからUUIDを取得
    const htmlRes = await fetch(`https://pickleballtournaments.com/tournaments/${slug}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const html = await htmlRes.text();
    const uuid = html.match(/contact\.pickleball\.com\/contacts\/tournament\/([0-9a-f-]{36})/)?.[1];

    if (!uuid) {
      return res.status(400).json({ error: '大会UUIDが見つかりません。URLを確認してください' });
    }

    // 2. イベントリストからactivityIdを探す
    const KNOWN_IDS = {
      mixed35: 'B544E226-F0E2-471E-8185-75387723CB9D',
      singles35w: 'C202B0D7-7746-47DA-9644-A06970A9A290',
      doubles35w: '4F846921-5600-4513-9C92-0C4B6AAF98C1',
    };

    const fmtLower = format.toLowerCase();
    let activityId = null;

    // イベントAPIを試す
    try {
      const evRes = await fetch(
        `https://pickleballtournaments.com/tournaments/api/eventList?tourneyId=${uuid}`,
        { headers: { 'User-Agent': 'Mozilla/5.0' } }
      );
      if (evRes.ok) {
        const evData = await evRes.json();
        if (Array.isArray(evData)) {
          const match = evData.find(e => {
            const title = (e.Title || e.title || '').toLowerCase();
            return fmtLower.split(' ').every(w => title.includes(w));
          });
          activityId = match?.ActivityId || match?.activityId;
        }
      }
    } catch (_) {}

    // フォールバック: 既知のID
    if (!activityId) {
      if (fmtLower.includes('mixed') && fmtLower.includes('3.5')) activityId = KNOWN_IDS.mixed35;
      else if (fmtLower.includes('singles')) activityId = KNOWN_IDS.singles35w;
      else if (fmtLower.includes('women') && fmtLower.includes('doubles')) activityId = KNOWN_IDS.doubles35w;
    }

    // HTMLからactivityIdを探す
    if (!activityId) {
      const actMatch = html.match(/[Aa]ctivity[Ii]d['":\s]+([A-F0-9-]{36})/);
      if (actMatch) activityId = actMatch[1];
    }

    if (!activityId) {
      return res.status(400).json({
        error: `「${format}」に対応するイベントIDが見つかりませんでした。形式名を変えて試してください`
      });
    }

    // 3. 選手データ取得
    const playersRes = await fetch(
      `https://pickleballtournaments.com/tournaments/api/eventPlayers?activityId=${activityId}&tourneyId=${uuid}`,
      { headers: { 'User-Agent': 'Mozilla/5.0' } }
    );

    if (!playersRes.ok) {
      return res.status(500).json({ error: '選手データの取得に失敗しました' });
    }

    const players = await playersRes.json();

    if (!Array.isArray(players) || players.length === 0) {
      return res.status(404).json({ error: '選手データが見つかりませんでした' });
    }

    const teams = players.map(p => ({
      player: p.playerFullName || '',
      partner: isDoubles ? (p.partnerFullName || '') : null,
      playerSlug: p.playerSlug,
      partnerSlug: p.partnerSlug,
      pd: null,
      rd: null,
    }));

    const tournamentName = slug
      .replace(/-/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase());

    res.status(200).json({ teams, tournamentName, uuid, activityId });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
