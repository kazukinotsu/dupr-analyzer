---
name: pickleball-dupr-analyzer
description: >
  Analyze a pickleballtournaments.com tournament URL to fetch registered players,
  look up their DUPR ratings, and show who is toughest, who is easiest, and what
  score you need to maintain your rating. Triggered by messages containing
  pickleballtournaments.com URLs or phrases like "DUPR分析", "トーナメント分析",
  "dupr analyze", "who should I watch out for".
version: "1.0.0"
author: kazuki
triggers:
  - pickleballtournaments.com
  - DUPR分析
  - トーナメント分析
  - dupr analyze
  - ピックルボール分析
---

# Pickleball DUPR Analyzer

## What this skill does
Given a pickleballtournaments.com tournament URL and the user's DUPR rating,
this skill fetches the registered players list, looks up each player's DUPR rating,
and returns:
1. A ranked table of all players by DUPR rating
2. Who is the toughest opponent
3. Who is the easiest opponent  
4. What score you need to maintain/improve your rating against each player

## How to run

### Step 1: Extract tournament UUID from the page
The tournament UUID is embedded in contact links:
`https://contact.pickleball.com/contacts/tournament/{UUID}`

Use fetch to get the tournament page HTML and extract the UUID with regex:
```
/contact\.pickleball\.com\/contacts\/tournament\/([0-9a-f-]{36})/
```

### Step 2: Fetch players from pickleballbrackets.com API
```
GET https://pickleballbrackets.com/ptapi.aspx?op=getregistrantsfortournament&eid={UUID}
```
This returns JSON with player names and registration info.

### Step 3: For each player, search DUPR
```
GET https://api.dupr.gg/player/v1.0/search?query={playerName}&limit=3
Authorization: Bearer {DUPR_TOKEN}
```
Match by name (fuzzy if needed). Extract `ratings.singles` or `ratings.doubles`.

### Step 4: Calculate match analysis
For each opponent, calculate:
- Win probability using Elo formula: `1 / (1 + 10^((opponent_rating - my_rating) / 400))`
- Minimum score needed to maintain rating (rough guide):
  - vs higher rated: even losing is OK, but try to get 8+ points
  - vs similar rated: need to win or get 9+ points
  - vs lower rated: must win convincingly (11-6 or better)

### Step 5: Return formatted report
Return a WhatsApp-friendly formatted message with:
- Player list sorted by DUPR (highest first)
- Color indicators: 🔴 (much higher) 🟡 (similar) 🟢 (lower rated)
- Your win probability against each
- Key match to focus on

## Example output
```
📊 *DUPR Tournament Analysis*
Tournament: Bay Area Open
Your DUPR: 3.85

*Player Rankings:*
1. 🔴 John Smith — 4.12 (win prob: 23%)
   → Score 8+ points to protect your rating
2. 🟡 Mike Lee — 3.90 (win prob: 44%)  
   → Key match! Win this to gain rating
3. 🟡 David Chen — 3.78 (win prob: 54%)
   → Slight favorite, play your game
4. 🟢 Tom Park — 3.42 (win prob: 81%)
   → Must win 11-6 or better

⚠️ *Focus match: Mike Lee (3.90)*
Most impactful for your rating. Win = +0.08 DUPR
```

## Notes
- DUPR API may require authentication token
- If DUPR lookup fails for a player, skip and note "DUPR not found"
- Ask user for their DUPR rating if not provided
- The pickleballbrackets API may require cookies from pickleballtournaments.com session
