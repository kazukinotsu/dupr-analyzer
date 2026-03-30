#!/usr/bin/env node
/**
 * DUPR Analyzer - OpenClaw Skill
 * Fetches players from pickleballtournaments.com and looks up DUPR ratings
 */

const https = require('https');
const http = require('http');

// ── Utility: HTTP GET ────────────────────────────────────────────────────────
function get(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http;
    lib.get(url, { headers: { 'User-Agent': 'Mozilla/5.0', ...headers } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    }).on('error', reject);
  });
}

// ── Step 1: Get tournament page HTML and extract UUID ────────────────────────
async function getTournamentUUID(slug) {
  const url = `https://pickleballtournaments.com/tournaments/${slug}`;
  const res = await get(url);
  const html = typeof res.body === 'string' ? res.body : JSON.stringify(res.body);
  const match = html.match(/contact\.pickleball\.com\/contacts\/tournament\/([0-9a-f-]{36})/);
  if (!match) throw new Error('Tournament UUID not found in page');
  return match[1];
}

// ── Step 2: Get players from pickleballbrackets API ──────────────────────────
async function getPlayers(uuid) {
  const url = `https://pickleballbrackets.com/ptapi.aspx?op=getregistrantsfortournament&eid=${uuid}`;
  const res = await get(url);
  if (res.status !== 200) throw new Error(`Players API returned ${res.status}`);
  // Response is array of player objects
  return Array.isArray(res.body) ? res.body : [];
}

// ── Step 3: Look up DUPR rating ──────────────────────────────────────────────
async function getDUPR(playerName, duprToken = null) {
  const encoded = encodeURIComponent(playerName);
  const url = `https://api.dupr.gg/player/v1.0/search?query=${encoded}&limit=3`;
  const headers = duprToken ? { 'Authorization': `Bearer ${duprToken}` } : {};
  try {
    const res = await get(url, headers);
    if (res.status === 200 && res.body?.players?.length > 0) {
      const p = res.body.players[0];
      return {
        name: `${p.firstName} ${p.lastName}`,
        singles: p.ratings?.singles ?? null,
        doubles: p.ratings?.doubles ?? null,
        id: p.id,
      };
    }
  } catch (e) {
    // silently fail
  }
  return null;
}

// ── Step 4: Calculate win probability and score advice ───────────────────────
function analyze(myRating, opponentRating) {
  const diff = opponentRating - myRating;
  const winProb = Math.round(100 / (1 + Math.pow(10, diff / 400)));
  
  let advice, emoji;
  if (diff > 0.3) {
    emoji = '🔴';
    advice = `Score 8+ points even in a loss to protect your rating`;
  } else if (diff > -0.15) {
    emoji = '🟡';
    advice = `Key match! Win = rating gain. Aim for 11-7 or better`;
  } else {
    emoji = '🟢';
    advice = `Must win 11-6 or better to gain rating`;
  }

  const ratingChange = diff > 0
    ? `Win = +${(0.15 * (1 - winProb/100)).toFixed(2)} DUPR`
    : `Win = +${(0.08 * (1 - winProb/100)).toFixed(2)} DUPR`;

  return { winProb, emoji, advice, ratingChange };
}

// ── Step 5: Format output ────────────────────────────────────────────────────
function formatReport(tournamentName, myRating, players) {
  const sorted = players
    .filter(p => p.dupr !== null)
    .sort((a, b) => b.dupr - a.dupr);

  const noRating = players.filter(p => p.dupr === null);

  let report = `📊 *DUPR Tournament Analysis*\n`;
  report += `Tournament: ${tournamentName}\n`;
  report += `Your DUPR: ${myRating}\n\n`;
  report += `*Player Rankings:*\n`;

  sorted.forEach((player, i) => {
    const { winProb, emoji, advice, ratingChange } = analyze(myRating, player.dupr);
    report += `${i + 1}. ${emoji} ${player.name} — ${player.dupr.toFixed(2)} (win prob: ${winProb}%)\n`;
    report += `   → ${advice}\n`;
    report += `   ${ratingChange}\n\n`;
  });

  if (noRating.length > 0) {
    report += `*DUPR not found:* ${noRating.map(p => p.name).join(', ')}\n\n`;
  }

  // Key match = most similar rating
  const keyMatch = sorted.reduce((prev, curr) =>
    Math.abs(curr.dupr - myRating) < Math.abs(prev.dupr - myRating) ? curr : prev
  , sorted[0]);

  if (keyMatch) {
    const { winProb, ratingChange } = analyze(myRating, keyMatch.dupr);
    report += `⚠️ *Focus match: ${keyMatch.name} (${keyMatch.dupr.toFixed(2)})*\n`;
    report += `Most impactful for your rating. Win prob: ${winProb}% | ${ratingChange}`;
  }

  return report;
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const args = process.argv.slice(2);
  const tournamentUrl = args[0];
  const myRating = parseFloat(args[1]);

  if (!tournamentUrl || isNaN(myRating)) {
    console.log('Usage: node index.js <tournament-url> <your-dupr-rating>');
    console.log('Example: node index.js https://pickleballtournaments.com/tournaments/bay-area-open 3.85');
    process.exit(1);
  }

  // Extract slug from URL
  const slug = tournamentUrl.replace(/.*\/tournaments\//, '').replace(/\/.*/, '');
  console.log(`🔍 Analyzing tournament: ${slug}`);

  try {
    // Get UUID
    console.log('📡 Fetching tournament page...');
    const uuid = await getTournamentUUID(slug);
    console.log(`✅ Tournament UUID: ${uuid}`);

    // Get players
    console.log('👥 Fetching player list...');
    const rawPlayers = await getPlayers(uuid);
    console.log(`✅ Found ${rawPlayers.length} players`);

    // Get DUPR for each
    console.log('🎯 Looking up DUPR ratings...');
    const players = [];
    for (const p of rawPlayers.slice(0, 30)) { // limit to 30 to avoid rate limits
      const name = p.fullName || `${p.firstName} ${p.lastName}` || p.name;
      if (!name?.trim()) continue;
      const duprData = await getDUPR(name);
      players.push({
        name,
        dupr: duprData?.singles ?? duprData?.doubles ?? null,
      });
      await new Promise(r => setTimeout(r, 200)); // rate limit
    }

    // Output report
    const report = formatReport(slug, myRating, players);
    console.log('\n' + report);

  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

main();
