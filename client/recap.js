// Plenrip Audio — Listening Recap (Vanilla JS port of Photon RecapView + utils/recap.ts)
// Self-contained fullscreen story-card modal over the local/synced play-event log.

window.PlenripRecap = (function () {
  'use strict';

  const RECAP_TOP_LIMIT = 5;
  const RECAP_MIN_RANKED_ITEMS = 3;
  const RECAP_MIN_RHYTHM_DAYS = 3;
  const RECAP_MIN_MOMENT_PLAYS = 5;
  const RECAP_MIN_LISTENING_STARTS = 10;
  const RECAP_ON_REPEAT_MIN_PLAYS = 3;
  const RECAP_LABEL_MIN_PLAYS = 20;
  const RECAP_LABEL_MIN_ACTIVE_DAYS = 3;
  const RECAP_LABEL_MIN_SCORE = 0.5;
  const RECAP_LABEL_MIN_ARTISTS = 8;

  const SYNTHETIC_ID_SUFFIX = ':sync';
  const SWIPE_MIN_PX = 48;
  const TAP_BACK_FRACTION = 1 / 3;

  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const SOURCE_ORDER = ['album', 'playlist', 'radio', 'home', 'search', 'artists', 'songs', 'queue', 'other'];
  const SOURCE_LABELS = {
    album: 'Album pages',
    playlist: 'Playlists',
    radio: 'Radio',
    home: 'Home',
    search: 'Search',
    artists: 'Artist pages',
    songs: 'All songs',
    queue: 'Queue',
    other: 'Elsewhere',
  };
  const LABEL_NAMES = {
    devoted: 'Devoted',
    'wide-ranging': 'Wide-ranging',
    night: 'Night listener',
    early: 'Early listener',
    'on-repeat': 'Repeat listener',
    'every-day': 'Daily listener',
    album: 'Album listener',
  };
  const CARD_NAMES = {
    cover: 'Cover',
    time: 'Time listened',
    'top-songs': 'Top songs',
    'top-artists': 'Top artists',
    'top-albums': 'Top albums',
    rhythm: 'Rhythm',
    moments: 'First listen and on repeat',
    listening: 'How you listen',
    label: 'Your label',
  };

  // ---------------------------------------------------------------------------
  // Pure helpers & Recap stats engine (1:1 with Photon utils/recap.ts)
  // ---------------------------------------------------------------------------
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function localDayKey(ms) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function parseDayKey(dayKey) {
    const [y, m, d] = String(dayKey || '').split('-').map((n) => parseInt(n, 10));
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
      const now = new Date();
      return { year: now.getFullYear(), monthIndex: now.getMonth(), day: now.getDate() };
    }
    return { year: y, monthIndex: m - 1, day: d };
  }

  function shiftDayKey(dayKey, deltaDays) {
    const { year, monthIndex, day } = parseDayKey(dayKey);
    const d = new Date(year, monthIndex, day + deltaDays);
    return localDayKey(d.getTime());
  }

  function isSkippedPlay(ev) {
    if (!ev) return false;
    if (ev.endReason === 'completed') return false;
    const listened = Number(ev.listenedSeconds) || 0;
    const dur = Number(ev.duration) || 0;
    if (window.PlenripDiscovery?.isThresholdCrossed && dur > 30) {
      return !window.PlenripDiscovery.isThresholdCrossed(dur, listened);
    }
    if (dur > 0) return listened < Math.min(dur * 0.5, 30);
    return listened < 15;
  }

  function isSyntheticPlay(ev) {
    return typeof ev?.id === 'string' && ev.id.endsWith(SYNTHETIC_ID_SUFFIX);
  }

  function hasUsableStart(ev) {
    return Number.isFinite(ev?.startedAt) && ev.startedAt > 0;
  }

  function listenedOf(ev) {
    return Number.isFinite(ev?.listenedSeconds) && ev.listenedSeconds > 0 ? ev.listenedSeconds : 0;
  }

  function periodRange(period) {
    if (period.kind === 'month') {
      return {
        startMs: new Date(period.year, period.monthIndex, 1).getTime(),
        endMs: new Date(period.year, period.monthIndex + 1, 1).getTime(),
      };
    }
    return {
      startMs: new Date(period.year, 0, 1).getTime(),
      endMs: new Date(period.year + 1, 0, 1).getTime(),
    };
  }

  function periodKey(period) {
    return period.kind === 'month'
      ? `m:${period.year}-${String(period.monthIndex + 1).padStart(2, '0')}`
      : `y:${period.year}`;
  }

  function periodOf(kind, ms) {
    const d = new Date(ms);
    return kind === 'month'
      ? { kind: 'month', year: d.getFullYear(), monthIndex: d.getMonth() }
      : { kind: 'year', year: d.getFullYear() };
  }

  function shiftPeriod(period, delta) {
    if (period.kind === 'year') return { kind: 'year', year: period.year + delta };
    const d = new Date(period.year, period.monthIndex + delta, 1);
    return { kind: 'month', year: d.getFullYear(), monthIndex: d.getMonth() };
  }

  function comparePeriods(a, b) {
    return periodRange(a).startMs - periodRange(b).startMs;
  }

  function firstLoggedMs(events) {
    let first = null;
    for (const ev of events || []) {
      if (!hasUsableStart(ev) || isSyntheticPlay(ev)) continue;
      if (first === null || ev.startedAt < first) first = ev.startedAt;
    }
    return first;
  }

  function recapBounds(events, kind, now) {
    const max = periodOf(kind, now);
    const first = firstLoggedMs(events);
    if (first === null || first > now) return { min: max, max };
    return { min: periodOf(kind, first), max };
  }

  function defaultRecapPeriod(events, kind, now) {
    let latest = null;
    for (const ev of events || []) {
      if (!hasUsableStart(ev) || isSyntheticPlay(ev) || ev.startedAt > now) continue;
      if (isSkippedPlay(ev)) continue;
      if (latest === null || ev.startedAt > latest) latest = ev.startedAt;
    }
    return periodOf(kind, latest ?? now);
  }

  function switchPeriodKind(events, period, toKind, now) {
    if (period.kind === toKind) return period;
    if (toKind === 'year') return { kind: 'year', year: period.year };
    const { startMs, endMs } = periodRange(period);
    let latest = null;
    for (const ev of events || []) {
      if (!hasUsableStart(ev) || isSyntheticPlay(ev)) continue;
      if (ev.startedAt < startMs || ev.startedAt >= endMs || ev.startedAt > now) continue;
      if (latest === null || ev.startedAt > latest) latest = ev.startedAt;
    }
    if (latest !== null) return periodOf('month', latest);
    if (now >= startMs && now < endMs) return periodOf('month', now);
    return { kind: 'month', year: period.year, monthIndex: 11 };
  }

  function selectRecapEvents(events, period) {
    const { startMs, endMs } = periodRange(period);
    const local = [];
    const synthetic = [];
    for (const ev of events || []) {
      if (!hasUsableStart(ev) || ev.startedAt < startMs || ev.startedAt >= endMs) continue;
      if (isSyntheticPlay(ev)) synthetic.push(ev);
      else local.push(ev);
    }
    local.sort((a, b) => a.startedAt - b.startedAt);
    synthetic.sort((a, b) => a.startedAt - b.startedAt);
    return { local, synthetic };
  }

  function recapTotals(local) {
    let listenedSeconds = 0;
    let plays = 0;
    let skipped = 0;
    const days = new Set();
    for (const ev of local) {
      listenedSeconds += listenedOf(ev);
      if (isSkippedPlay(ev)) {
        skipped += 1;
        continue;
      }
      plays += 1;
      days.add(localDayKey(ev.startedAt));
    }
    return { listenedSeconds, plays, skipped, activeDays: days.size };
  }

  function rankRecapSongs(local, limit = RECAP_TOP_LIMIT, rankBy = 'plays') {
    const bySong = new Map();
    for (const ev of local) {
      if (isSkippedPlay(ev)) continue;
      let entry = bySong.get(ev.songId);
      if (!entry) {
        entry = { songId: ev.songId, plays: 0, listenedSeconds: 0, lastPlayedAt: 0 };
        bySong.set(ev.songId, entry);
      }
      entry.plays += 1;
      entry.listenedSeconds += listenedOf(ev);
      if (ev.startedAt >= entry.lastPlayedAt) {
        entry.lastPlayedAt = ev.startedAt;
        if (ev.albumId) entry.albumId = ev.albumId;
        if (ev.artistId) entry.artistId = ev.artistId;
      }
    }
    return [...bySong.values()]
      .sort((a, b) => {
        const primary =
          rankBy === 'time'
            ? b.listenedSeconds - a.listenedSeconds || b.plays - a.plays
            : b.plays - a.plays || b.listenedSeconds - a.listenedSeconds;
        return primary || b.lastPlayedAt - a.lastPlayedAt || (a.songId < b.songId ? -1 : a.songId > b.songId ? 1 : 0);
      })
      .slice(0, Math.max(0, Math.floor(limit)));
  }

  function mostPlayedKey(counts) {
    let best;
    let bestCount = 0;
    for (const [key, count] of counts) {
      if (count > bestCount || (count === bestCount && best !== undefined && key < best)) {
        best = key;
        bestCount = count;
      }
    }
    return best;
  }

  function groupPlays(local, keyOf) {
    const groups = new Map();
    for (const ev of local) {
      if (isSkippedPlay(ev)) continue;
      const id = keyOf(ev);
      if (!id) continue;
      let g = groups.get(id);
      if (!g) {
        g = {
          id,
          plays: 0,
          listenedSeconds: 0,
          lastPlayedAt: 0,
          songPlays: new Map(),
          albumPlays: new Map(),
        };
        groups.set(id, g);
      }
      g.plays += 1;
      g.listenedSeconds += listenedOf(ev);
      g.songPlays.set(ev.songId, (g.songPlays.get(ev.songId) ?? 0) + 1);
      if (ev.albumId) g.albumPlays.set(ev.albumId, (g.albumPlays.get(ev.albumId) ?? 0) + 1);
      if (ev.startedAt >= g.lastPlayedAt) {
        g.lastPlayedAt = ev.startedAt;
        if (ev.artistId) g.artistId = ev.artistId;
      }
    }
    return [...groups.values()];
  }

  function compareGroups(rankBy) {
    return (a, b) => {
      const primary =
        rankBy === 'time'
          ? b.listenedSeconds - a.listenedSeconds || b.plays - a.plays
          : b.plays - a.plays || b.listenedSeconds - a.listenedSeconds;
      return primary || b.lastPlayedAt - a.lastPlayedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    };
  }

  function rankRecapArtists(local, limit = RECAP_TOP_LIMIT, rankBy = 'plays') {
    return groupPlays(local, (ev) => ev.artistId)
      .sort(compareGroups(rankBy))
      .slice(0, Math.max(0, Math.floor(limit)))
      .map((g) => ({
        artistId: g.id,
        plays: g.plays,
        listenedSeconds: g.listenedSeconds,
        lastPlayedAt: g.lastPlayedAt,
        songs: g.songPlays.size,
        topAlbumId: mostPlayedKey(g.albumPlays),
        topSongId: mostPlayedKey(g.songPlays),
      }));
  }

  function rankRecapAlbums(local, limit = RECAP_TOP_LIMIT, rankBy = 'plays') {
    return groupPlays(local, (ev) => ev.albumId)
      .sort(compareGroups(rankBy))
      .slice(0, Math.max(0, Math.floor(limit)))
      .map((g) => ({
        albumId: g.id,
        plays: g.plays,
        listenedSeconds: g.listenedSeconds,
        lastPlayedAt: g.lastPlayedAt,
        songs: g.songPlays.size,
        artistId: g.artistId,
        topSongId: mostPlayedKey(g.songPlays),
      }));
  }

  function recapVariety(local) {
    const songs = new Set();
    const artists = new Set();
    const albums = new Set();
    let creditedPlays = 0;
    for (const ev of local) {
      if (isSkippedPlay(ev)) continue;
      songs.add(ev.songId);
      if (ev.artistId) {
        artists.add(ev.artistId);
        creditedPlays += 1;
      }
      if (ev.albumId) albums.add(ev.albumId);
    }
    return { songs: songs.size, artists: artists.size, albums: albums.size, creditedPlays };
  }

  function indexOfBest(counts, seconds) {
    let best = null;
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] <= 0) continue;
      if (best === null || counts[i] > counts[best] || (counts[i] === counts[best] && seconds[i] > seconds[best])) {
        best = i;
      }
    }
    return best;
  }

  function recapRhythm(local) {
    const byHour = new Array(24).fill(0);
    const hourSeconds = new Array(24).fill(0);
    const byWeekday = new Array(7).fill(0);
    const weekdaySeconds = new Array(7).fill(0);
    const days = new Map();
    for (const ev of local) {
      if (isSkippedPlay(ev)) continue;
      const d = new Date(ev.startedAt);
      const seconds = listenedOf(ev);
      byHour[d.getHours()] += 1;
      hourSeconds[d.getHours()] += seconds;
      byWeekday[d.getDay()] += 1;
      weekdaySeconds[d.getDay()] += seconds;
      const key = localDayKey(ev.startedAt);
      const day = days.get(key);
      if (day) {
        day.plays += 1;
        day.listenedSeconds += seconds;
      } else {
        days.set(key, { plays: 1, listenedSeconds: seconds });
      }
    }

    const dayKeys = [...days.keys()].sort();
    let busiestDay = null;
    for (const key of dayKeys) {
      const day = days.get(key);
      if (
        busiestDay === null ||
        day.plays > busiestDay.plays ||
        (day.plays === busiestDay.plays && day.listenedSeconds > busiestDay.listenedSeconds)
      ) {
        busiestDay = { day: key, plays: day.plays, listenedSeconds: day.listenedSeconds };
      }
    }

    let longestStreak = null;
    let runStart = null;
    let runLength = 0;
    let previous = null;
    for (const key of dayKeys) {
      if (previous !== null && shiftDayKey(previous, 1) === key) {
        runLength += 1;
      } else {
        runStart = key;
        runLength = 1;
      }
      if (longestStreak === null || runLength > longestStreak.days) {
        longestStreak = { days: runLength, fromDay: runStart, toDay: key };
      }
      previous = key;
    }

    return {
      byHour,
      byWeekday,
      peakHour: indexOfBest(byHour, hourSeconds),
      favouriteWeekday: indexOfBest(byWeekday, weekdaySeconds),
      busiestDay,
      longestStreak,
    };
  }

  function recapFirstListen(local) {
    for (const ev of local) {
      if (isSkippedPlay(ev)) continue;
      const first = { songId: ev.songId, startedAt: ev.startedAt };
      if (ev.albumId) first.albumId = ev.albumId;
      if (ev.artistId) first.artistId = ev.artistId;
      return first;
    }
    return null;
  }

  function recapOnRepeat(local) {
    const buckets = new Map();
    for (const ev of local) {
      if (isSkippedPlay(ev)) continue;
      const day = localDayKey(ev.startedAt);
      const key = `${day}|${ev.songId}`;
      let b = buckets.get(key);
      if (!b) {
        b = { songId: ev.songId, day, plays: 0, listenedSeconds: 0 };
        buckets.set(key, b);
      }
      b.plays += 1;
      b.listenedSeconds += listenedOf(ev);
      if (ev.albumId) b.albumId = ev.albumId;
    }
    let best = null;
    for (const b of buckets.values()) {
      if (
        best === null ||
        b.plays > best.plays ||
        (b.plays === best.plays && b.listenedSeconds > best.listenedSeconds) ||
        (b.plays === best.plays && b.listenedSeconds === best.listenedSeconds && b.day < best.day)
      ) {
        best = b;
      }
    }
    return best && best.plays >= RECAP_ON_REPEAT_MIN_PLAYS ? best : null;
  }

  function recapListening(local) {
    const counts = new Map();
    let plays = 0;
    let skipped = 0;
    let completed = 0;
    for (const ev of local) {
      if (ev.endReason === 'completed') completed += 1;
      if (isSkippedPlay(ev)) {
        skipped += 1;
        continue;
      }
      plays += 1;
      const src = ev.source || 'other';
      counts.set(src, (counts.get(src) ?? 0) + 1);
    }
    const starts = plays + skipped;
    const sources = [...counts.entries()]
      .map(([source, count]) => ({ source, plays: count, share: plays > 0 ? count / plays : 0 }))
      .sort((a, b) => b.plays - a.plays || SOURCE_ORDER.indexOf(a.source) - SOURCE_ORDER.indexOf(b.source));
    return {
      starts,
      plays,
      skipped,
      completed,
      skipRate: starts > 0 ? skipped / starts : 0,
      completionRate: starts > 0 ? completed / starts : 0,
      sources,
    };
  }

  const unit = (x) => Math.max(0, Math.min(1, x));
  const NIGHT_HOURS = [22, 23, 0, 1, 2, 3, 4];
  const MORNING_HOURS = [5, 6, 7, 8, 9];
  const LABEL_FLOORS = { devoted: 0.3, night: 0.3, early: 0.25, onRepeat: 2, everyDay: 0.7, album: 0.5 };

  function hourShare(byHour, hours, plays) {
    if (plays <= 0) return 0;
    let sum = 0;
    for (const h of hours) sum += byHour[h] ?? 0;
    return sum / plays;
  }

  function scoreRecapLabels(input) {
    const { totals, variety, topArtists, rhythm, listening, coveredDays } = input;
    const plays = totals.plays;
    if (plays <= 0) return [];
    const out = [];

    const top = topArtists[0];
    if (top && variety.creditedPlays > 0) {
      const share = top.plays / variety.creditedPlays;
      if (share >= LABEL_FLOORS.devoted) {
        out.push({ id: 'devoted', score: unit(share / 0.6), value: share, artistId: top.artistId });
      }
    }
    if (variety.artists >= RECAP_LABEL_MIN_ARTISTS) {
      out.push({ id: 'wide-ranging', score: unit(variety.artists / plays / 0.5), value: variety.artists });
    }
    const night = hourShare(rhythm.byHour, NIGHT_HOURS, plays);
    if (night >= LABEL_FLOORS.night) out.push({ id: 'night', score: unit(night / 0.5), value: night });
    const morning = hourShare(rhythm.byHour, MORNING_HOURS, plays);
    if (morning >= LABEL_FLOORS.early) out.push({ id: 'early', score: unit(morning / 0.4), value: morning });
    if (variety.songs > 0) {
      const perSong = plays / variety.songs;
      if (perSong >= LABEL_FLOORS.onRepeat) {
        out.push({ id: 'on-repeat', score: unit((perSong - 1) / 4), value: perSong });
      }
    }
    if (coveredDays > 0) {
      const ratio = Math.min(totals.activeDays, coveredDays) / coveredDays;
      if (ratio >= LABEL_FLOORS.everyDay) {
        out.push({ id: 'every-day', score: ratio * 0.9, value: totals.activeDays, of: coveredDays });
      }
    }
    const album = listening.sources.find((s) => s.source === 'album');
    if (album && album.share >= LABEL_FLOORS.album) {
      out.push({ id: 'album', score: album.share * 0.9, value: album.share });
    }

    const order = ['devoted', 'wide-ranging', 'night', 'early', 'on-repeat', 'every-day', 'album'];
    return out.sort((a, b) => b.score - a.score || order.indexOf(a.id) - order.indexOf(b.id));
  }

  function pickRecapLabel(input) {
    if (input.totals.plays < RECAP_LABEL_MIN_PLAYS) return null;
    if (input.totals.activeDays < RECAP_LABEL_MIN_ACTIVE_DAYS) return null;
    const best = scoreRecapLabels(input)[0];
    return best && best.score >= RECAP_LABEL_MIN_SCORE ? best : null;
  }

  function daysBetweenInclusive(fromDay, toDay) {
    const a = parseDayKey(fromDay);
    const b = parseDayKey(toDay);
    const ms = new Date(b.year, b.monthIndex, b.day, 12).getTime() - new Date(a.year, a.monthIndex, a.day, 12).getTime();
    return Math.round(ms / 86_400_000) + 1;
  }

  function recapCoverage(events, period, now) {
    const first = firstLoggedMs(events);
    if (first === null) return null;
    const { startMs, endMs } = periodRange(period);
    if (first >= endMs || now < startMs || first > now) return null;

    const loggedSinceDay = localDayKey(first);
    const periodFirstDay = localDayKey(startMs);
    const periodLastDay = localDayKey(endMs - 1);
    const startsLate = loggedSinceDay > periodFirstDay;
    const inProgress = now < endMs;
    const fromDay = startsLate ? loggedSinceDay : periodFirstDay;
    const toDay = inProgress ? localDayKey(now) : periodLastDay;
    return {
      fromDay,
      toDay,
      days: daysBetweenInclusive(fromDay, toDay),
      startsLate,
      inProgress,
      loggedSinceDay,
    };
  }

  function buildRecap(events, period, now, options = {}) {
    const { local, synthetic } = selectRecapEvents(events, period);
    const limit = options.topLimit ?? RECAP_TOP_LIMIT;
    const rankBy = options.rankBy ?? 'plays';
    const coverage = recapCoverage(events, period, now);
    const totals = recapTotals(local);
    const variety = recapVariety(local);
    const topArtists = rankRecapArtists(local, limit, rankBy);
    const rhythm = recapRhythm(local);
    const listening = recapListening(local);
    return {
      period,
      coverage,
      totals,
      otherDevicePlays: synthetic.length,
      topSongs: rankRecapSongs(local, limit, rankBy),
      topArtists,
      topAlbums: rankRecapAlbums(local, limit, rankBy),
      variety,
      rhythm,
      firstListen: recapFirstListen(local),
      onRepeat: recapOnRepeat(local),
      listening,
      label: pickRecapLabel({
        totals,
        variety,
        topArtists: rankBy === 'plays' ? topArtists : rankRecapArtists(local, 1, 'plays'),
        rhythm,
        listening,
        coveredDays: coverage?.days ?? 0,
      }),
    };
  }

  function isRecapEmpty(summary) {
    return summary.coverage === null || summary.totals.plays === 0;
  }

  function recapCards(summary) {
    if (isRecapEmpty(summary)) return [];
    const cards = ['cover', 'time'];
    if (summary.topSongs.length >= RECAP_MIN_RANKED_ITEMS) cards.push('top-songs');
    if (summary.topArtists.length >= RECAP_MIN_RANKED_ITEMS) cards.push('top-artists');
    if (summary.topAlbums.length >= RECAP_MIN_RANKED_ITEMS) cards.push('top-albums');
    if (summary.totals.activeDays >= RECAP_MIN_RHYTHM_DAYS) cards.push('rhythm');
    if (summary.firstListen && summary.totals.plays >= RECAP_MIN_MOMENT_PLAYS) cards.push('moments');
    if (summary.listening.starts >= RECAP_MIN_LISTENING_STARTS) cards.push('listening');
    if (summary.label) cards.push('label');
    return cards;
  }

  function formatPeriodLabel(period, short = false) {
    if (period.kind === 'year') return String(period.year);
    return `${(short ? MONTHS_SHORT : MONTHS_LONG)[period.monthIndex]} ${period.year}`;
  }

  function formatLongDate(ms) {
    const d = new Date(ms);
    return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
  }

  function formatWeekdayDay(dayKey) {
    const { year, monthIndex, day } = parseDayKey(dayKey);
    const weekday = new Date(year, monthIndex, day).getDay();
    return `${WEEKDAYS_SHORT[weekday]} ${day} ${MONTHS_SHORT[monthIndex]}`;
  }

  function formatShortDay(dayKey) {
    const { monthIndex, day } = parseDayKey(dayKey);
    return `${day} ${MONTHS_SHORT[monthIndex]}`;
  }

  function formatCoverageRange(fromDay, toDay) {
    const a = parseDayKey(fromDay);
    const b = parseDayKey(toDay);
    const end = `${b.day} ${MONTHS_SHORT[b.monthIndex]} ${b.year}`;
    if (fromDay === toDay) return end;
    if (a.year !== b.year) return `${a.day} ${MONTHS_SHORT[a.monthIndex]} ${a.year} to ${end}`;
    if (a.monthIndex !== b.monthIndex) return `${a.day} ${MONTHS_SHORT[a.monthIndex]} to ${end}`;
    return `${a.day} to ${end}`;
  }

  function recapTitle(summary) {
    const label = formatPeriodLabel(summary.period);
    if (summary.coverage?.startsLate) {
      return `Recap since ${formatShortDay(summary.coverage.loggedSinceDay)}`;
    }
    return `${label} Recap`;
  }

  function recapSubtitle(summary) {
    const c = summary.coverage;
    if (!c) return null;
    const label = formatPeriodLabel(summary.period);
    if (c.startsLate) return c.inProgress ? `${label}, still in progress` : label;
    return c.inProgress ? 'Still in progress' : null;
  }

  function recapMinutes(listenedSeconds) {
    if (!Number.isFinite(listenedSeconds) || listenedSeconds <= 0) return 0;
    return Math.round(listenedSeconds / 60);
  }

  function formatHoursMins(seconds) {
    const mins = recapMinutes(seconds);
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }

  function formatWeekday(weekday) {
    return WEEKDAYS_LONG[((Math.floor(weekday) % 7) + 7) % 7];
  }

  function formatHourSpan(hour) {
    const h = ((Math.floor(hour) % 24) + 24) % 24;
    const pad = (n) => `${String(n).padStart(2, '0')}:00`;
    return `${pad(h)} to ${pad((h + 1) % 24)}`;
  }

  function formatShare(share) {
    if (!Number.isFinite(share) || share <= 0) return '0%';
    return `${Math.round(Math.min(1, share) * 100)}%`;
  }

  function formatSourceLabel(source) {
    return SOURCE_LABELS[source] ?? SOURCE_LABELS.other;
  }

  function recapLabelName(label) {
    return LABEL_NAMES[label.id] || 'Listener';
  }

  function recapLabelSentence(label, artistName) {
    switch (label.id) {
      case 'devoted':
        return `${artistName || 'One artist'} took ${formatShare(label.value)} of your plays.`;
      case 'wide-ranging':
        return `You played ${Math.round(label.value)} different artists.`;
      case 'night':
        return `${formatShare(label.value)} of your plays started between 22:00 and 05:00.`;
      case 'early':
        return `${formatShare(label.value)} of your plays started between 05:00 and 10:00.`;
      case 'on-repeat':
        return `You played each song ${label.value.toFixed(1)} times on average.`;
      case 'every-day': {
        const of = label.of ?? 0;
        return `You listened on ${Math.round(label.value)} of ${of} ${of === 1 ? 'day' : 'days'}.`;
      }
      case 'album':
        return `${formatShare(label.value)} of your plays started from an album page.`;
      default:
        return '';
    }
  }

  // ---------------------------------------------------------------------------
  // Fullscreen Recap Story Modal Controller
  // ---------------------------------------------------------------------------
  const FOCUSABLE_SELECTOR =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  const modalState = {
    open: false,
    events: null,
    error: null,
    now: Date.now(),
    kind: 'month',
    period: null,
    index: 0,
    rankBy: 'plays',
    dir: 1,
    rootEl: null,
    previousFocus: null,
    opts: {},
  };

  function getSong(songId) {
    return songId && typeof modalState.opts.lookupSong === 'function'
      ? modalState.opts.lookupSong(songId)
      : null;
  }

  function getAlbum(albumId) {
    return albumId && typeof modalState.opts.lookupAlbum === 'function'
      ? modalState.opts.lookupAlbum(albumId)
      : null;
  }

  function getArtist(artistId) {
    return artistId && typeof modalState.opts.lookupArtist === 'function'
      ? modalState.opts.lookupArtist(artistId)
      : null;
  }

  function getCoverUrl(coverId, size = 500) {
    if (!coverId) return '';
    if (typeof modalState.opts.getCoverUrl === 'function') {
      return modalState.opts.getCoverUrl(coverId, size) || '';
    }
    return '';
  }

  function coverForSongId(songId, fallbackAlbumId, size = 400) {
    const song = getSong(songId);
    const cid = song?.coverArt || song?.albumId || fallbackAlbumId || '';
    return cid ? getCoverUrl(cid, size) : '';
  }

  function coverForAlbumId(albumId, fallbackSongId, size = 400) {
    const alb = getAlbum(albumId);
    const cid = alb?.coverArt || albumId || '';
    if (cid) return getCoverUrl(cid, size);
    return fallbackSongId ? coverForSongId(fallbackSongId, '', size) : '';
  }

  function pickBackdropUrl(summary, cardId) {
    if (!summary) return '';
    if (cardId === 'top-artists' && summary.topArtists[0]) {
      const a = summary.topArtists[0];
      return coverForAlbumId(a.topAlbumId, a.topSongId, 500);
    }
    if (cardId === 'top-albums' && summary.topAlbums[0]) {
      const al = summary.topAlbums[0];
      return coverForAlbumId(al.albumId, al.topSongId, 500);
    }
    if (cardId === 'moments' && (summary.onRepeat || summary.firstListen)) {
      const m = summary.onRepeat || summary.firstListen;
      return coverForSongId(m.songId, m.albumId, 500);
    }
    if (summary.topSongs[0]) {
      const s = summary.topSongs[0];
      return coverForSongId(s.songId, s.albumId, 500);
    }
    if (summary.firstListen) {
      return coverForSongId(summary.firstListen.songId, summary.firstListen.albumId, 500);
    }
    return '';
  }

  function renderCoverBox(url, iconName = 'disc-3', cls = 'w-11 h-11') {
    return `
      <div class="${cls} shrink-0 bg-zinc-950 border border-zinc-700/80 overflow-hidden flex items-center justify-center radius-inner">
        ${url ? `<img src="${escapeHtml(url)}" alt="" class="w-full h-full object-cover" />` : `<i data-lucide="${iconName}" class="w-5 h-5 text-zinc-500"></i>`}
      </div>`;
  }

  function renderHeroAside(url, captionTitle, captionSub) {
    if (!url) return '';
    return `
      <div class="hidden lg:flex flex-col items-center justify-center shrink-0 w-72 xl:w-80 gap-3 recap-hero">
        <div class="w-full aspect-square bg-zinc-950 border border-zinc-700/80 overflow-hidden shadow-2xl radius-card">
          <img src="${escapeHtml(url)}" alt="" class="w-full h-full object-cover" />
        </div>
        ${captionTitle ? `<div class="text-center min-w-0 w-full">
          <div class="text-sm font-medium text-zinc-100 truncate">${escapeHtml(captionTitle)}</div>
          ${captionSub ? `<div class="text-xs text-zinc-400 truncate mt-0.5">${escapeHtml(captionSub)}</div>` : ''}
        </div>` : ''}
      </div>`;
  }

  function renderCardBody(summary, cardId) {
    const c = summary.coverage;
    const rangeStr = c ? formatCoverageRange(c.fromDay, c.toDay) : '';

    if (cardId === 'cover') {
      const title = recapTitle(summary);
      const sub = recapSubtitle(summary);
      const topSong = summary.topSongs[0];
      const topSongMeta = topSong ? getSong(topSong.songId) : null;
      const heroUrl = topSong ? coverForSongId(topSong.songId, topSong.albumId, 600) : '';
      return `
        <div class="flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-12 w-full">
          <div class="flex-1 min-w-0 space-y-4 text-center lg:text-left">
            <div class="inline-flex items-center gap-2 px-2.5 py-1 bg-zinc-900/80 border border-zinc-700/80 text-[11px] font-mono text-zinc-300 radius-action recap-rise">
              <span>${escapeHtml(rangeStr)}</span>
            </div>
            <h2 class="font-display text-4xl sm:text-5xl xl:text-6xl font-medium tracking-[-0.03em] text-zinc-100 leading-[0.98] recap-rise">
              ${escapeHtml(title)}
            </h2>
            ${sub ? `<p class="text-sm sm:text-base text-zinc-300 recap-rise">${escapeHtml(sub)}</p>` : ''}
            <div class="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-4 text-xs font-mono text-zinc-400 recap-rise">
              <span><strong class="text-zinc-100">${summary.totals.plays.toLocaleString()}</strong> plays</span>
              <span>·</span>
              <span><strong class="text-zinc-100">${formatHoursMins(summary.totals.listenedSeconds)}</strong> listened</span>
              <span>·</span>
              <span><strong class="text-zinc-100">${summary.totals.activeDays}</strong> active ${summary.totals.activeDays === 1 ? 'day' : 'days'}</span>
            </div>
            ${summary.otherDevicePlays > 0 ? `<p class="text-[11px] font-mono text-zinc-500 recap-rise">Plus ${summary.otherDevicePlays} synced ${summary.otherDevicePlays === 1 ? 'play' : 'plays'} from other devices (not timed or ranked).</p>` : ''}
          </div>
          ${renderHeroAside(heroUrl, topSongMeta?.title || '', topSongMeta?.artist || '')}
        </div>`;
    }

    if (cardId === 'time') {
      const mins = recapMinutes(summary.totals.listenedSeconds);
      return `
        <div class="w-full space-y-8">
          <div class="space-y-2">
            <div class="text-xs font-mono uppercase tracking-wider text-zinc-400 recap-rise">Time listened</div>
            <div class="font-display text-5xl sm:text-7xl font-medium tracking-[-0.03em] text-zinc-100 tabular-nums recap-rise">
              ${mins.toLocaleString()} <span class="text-2xl sm:text-3xl text-zinc-400 font-sans font-normal">minutes</span>
            </div>
            <p class="text-sm text-zinc-300 recap-rise">${escapeHtml(formatHoursMins(summary.totals.listenedSeconds))} across ${summary.totals.activeDays} active ${summary.totals.activeDays === 1 ? 'day' : 'days'} (${escapeHtml(rangeStr)}).</p>
          </div>
          <dl class="grid grid-cols-2 sm:grid-cols-4 gap-3 recap-rise">
            <div class="p-4 bg-zinc-900/75 border border-zinc-800 radius-card">
              <dt class="text-[11px] text-zinc-400">Plays</dt>
              <dd class="mt-1 text-2xl font-mono font-medium tabular-nums text-zinc-100">${summary.totals.plays.toLocaleString()}</dd>
            </div>
            <div class="p-4 bg-zinc-900/75 border border-zinc-800 radius-card">
              <dt class="text-[11px] text-zinc-400">Songs</dt>
              <dd class="mt-1 text-2xl font-mono font-medium tabular-nums text-zinc-100">${summary.variety.songs.toLocaleString()}</dd>
            </div>
            <div class="p-4 bg-zinc-900/75 border border-zinc-800 radius-card">
              <dt class="text-[11px] text-zinc-400">Artists</dt>
              <dd class="mt-1 text-2xl font-mono font-medium tabular-nums text-zinc-100">${summary.variety.artists.toLocaleString()}</dd>
            </div>
            <div class="p-4 bg-zinc-900/75 border border-zinc-800 radius-card">
              <dt class="text-[11px] text-zinc-400">Albums</dt>
              <dd class="mt-1 text-2xl font-mono font-medium tabular-nums text-zinc-100">${summary.variety.albums.toLocaleString()}</dd>
            </div>
          </dl>
        </div>`;
    }

    if (cardId === 'top-songs') {
      const top = summary.topSongs;
      const firstSong = getSong(top[0]?.songId);
      const heroUrl = top[0] ? coverForSongId(top[0].songId, top[0].albumId, 600) : '';
      const rowsHtml = top.map((entry, i) => {
        const s = getSong(entry.songId);
        const url = coverForSongId(entry.songId, entry.albumId, 120);
        const metric = modalState.rankBy === 'time' ? formatHoursMins(entry.listenedSeconds) : `${entry.plays}×`;
        return `
          <div class="flex items-center gap-3 p-2.5 bg-zinc-900/70 border border-zinc-800/80 radius-inner">
            <span class="w-5 text-center text-xs font-mono tabular-nums ${i === 0 ? 'text-primary font-semibold' : 'text-zinc-500'}">${i + 1}</span>
            ${renderCoverBox(url, 'music-2', 'w-11 h-11')}
            <div class="min-w-0 flex-1">
              <div class="text-sm font-medium text-zinc-100 truncate">${escapeHtml(s?.title || 'Unavailable track')}</div>
              <div class="text-xs text-zinc-400 truncate">${escapeHtml(s?.artist || 'Unknown Artist')}</div>
            </div>
            <span class="shrink-0 text-xs font-mono tabular-nums text-zinc-300">${escapeHtml(metric)}</span>
          </div>`;
      }).join('');
      return `
        <div class="flex flex-col lg:flex-row items-center gap-8 lg:gap-12 w-full">
          <div class="flex-1 min-w-0 w-full space-y-4">
            <div class="space-y-1 recap-rise">
              <div class="text-xs font-mono uppercase tracking-wider text-zinc-400">Top songs</div>
              <h2 class="font-display text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-zinc-100">Your most played tracks</h2>
            </div>
            <div class="space-y-2 recap-rise">${rowsHtml}</div>
          </div>
          ${renderHeroAside(heroUrl, firstSong?.title || '', firstSong?.artist || '')}
        </div>`;
    }

    if (cardId === 'top-artists') {
      const top = summary.topArtists;
      const firstArtist = getArtist(top[0]?.artistId) || getSong(top[0]?.topSongId);
      const firstName = firstArtist?.name || firstArtist?.artist || 'Unknown Artist';
      const heroUrl = top[0] ? coverForAlbumId(top[0].topAlbumId, top[0].topSongId, 600) : '';
      const rowsHtml = top.map((entry, i) => {
        const a = getArtist(entry.artistId);
        const s = getSong(entry.topSongId);
        const name = a?.name || s?.artist || 'Unknown Artist';
        const url = coverForAlbumId(entry.topAlbumId, entry.topSongId, 120);
        const metric = modalState.rankBy === 'time' ? formatHoursMins(entry.listenedSeconds) : `${entry.plays}×`;
        return `
          <div class="flex items-center gap-3 p-2.5 bg-zinc-900/70 border border-zinc-800/80 radius-inner">
            <span class="w-5 text-center text-xs font-mono tabular-nums ${i === 0 ? 'text-primary font-semibold' : 'text-zinc-500'}">${i + 1}</span>
            ${renderCoverBox(url, 'user', 'w-11 h-11')}
            <div class="min-w-0 flex-1">
              <div class="text-sm font-medium text-zinc-100 truncate">${escapeHtml(name)}</div>
              <div class="text-xs text-zinc-400 truncate">${entry.songs} ${entry.songs === 1 ? 'song' : 'songs'}</div>
            </div>
            <span class="shrink-0 text-xs font-mono tabular-nums text-zinc-300">${escapeHtml(metric)}</span>
          </div>`;
      }).join('');
      return `
        <div class="flex flex-col lg:flex-row items-center gap-8 lg:gap-12 w-full">
          <div class="flex-1 min-w-0 w-full space-y-4">
            <div class="space-y-1 recap-rise">
              <div class="text-xs font-mono uppercase tracking-wider text-zinc-400">Top artists</div>
              <h2 class="font-display text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-zinc-100">Artists on heavy rotation</h2>
            </div>
            <div class="space-y-2 recap-rise">${rowsHtml}</div>
          </div>
          ${renderHeroAside(heroUrl, firstName, `${top[0]?.plays || 0} plays`)}
        </div>`;
    }

    if (cardId === 'top-albums') {
      const top = summary.topAlbums;
      const firstAlb = getAlbum(top[0]?.albumId);
      const firstSong = getSong(top[0]?.topSongId);
      const heroName = firstAlb?.name || firstSong?.album || 'Unknown Album';
      const heroSub = firstAlb?.artist || firstSong?.artist || '';
      const heroUrl = top[0] ? coverForAlbumId(top[0].albumId, top[0].topSongId, 600) : '';
      const rowsHtml = top.map((entry, i) => {
        const al = getAlbum(entry.albumId);
        const s = getSong(entry.topSongId);
        const name = al?.name || s?.album || 'Unknown Album';
        const artist = al?.artist || s?.artist || 'Unknown Artist';
        const url = coverForAlbumId(entry.albumId, entry.topSongId, 120);
        const metric = modalState.rankBy === 'time' ? formatHoursMins(entry.listenedSeconds) : `${entry.plays}×`;
        return `
          <div class="flex items-center gap-3 p-2.5 bg-zinc-900/70 border border-zinc-800/80 radius-inner">
            <span class="w-5 text-center text-xs font-mono tabular-nums ${i === 0 ? 'text-primary font-semibold' : 'text-zinc-500'}">${i + 1}</span>
            ${renderCoverBox(url, 'disc-3', 'w-11 h-11')}
            <div class="min-w-0 flex-1">
              <div class="text-sm font-medium text-zinc-100 truncate">${escapeHtml(name)}</div>
              <div class="text-xs text-zinc-400 truncate">${escapeHtml(artist)}</div>
            </div>
            <span class="shrink-0 text-xs font-mono tabular-nums text-zinc-300">${escapeHtml(metric)}</span>
          </div>`;
      }).join('');
      return `
        <div class="flex flex-col lg:flex-row items-center gap-8 lg:gap-12 w-full">
          <div class="flex-1 min-w-0 w-full space-y-4">
            <div class="space-y-1 recap-rise">
              <div class="text-xs font-mono uppercase tracking-wider text-zinc-400">Top albums</div>
              <h2 class="font-display text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-zinc-100">Records you lived inside</h2>
            </div>
            <div class="space-y-2 recap-rise">${rowsHtml}</div>
          </div>
          ${renderHeroAside(heroUrl, heroName, heroSub)}
        </div>`;
    }

    if (cardId === 'rhythm') {
      const r = summary.rhythm;
      const maxHour = Math.max(1, ...r.byHour);
      const barsHtml = r.byHour.map((cnt, h) => {
        const pct = Math.max(4, Math.round((cnt / maxHour) * 100));
        const isPeak = r.peakHour === h;
        return `
          <div class="flex-1 flex flex-col items-center justify-end h-24 gap-1" title="${formatHourSpan(h)}: ${cnt} plays">
            <div class="w-full rounded-t-sm ${isPeak ? 'bg-primary' : cnt > 0 ? 'bg-zinc-500/70' : 'bg-zinc-800/60'}" style="height:${pct}%"></div>
          </div>`;
      }).join('');
      return `
        <div class="w-full space-y-6">
          <div class="space-y-1 recap-rise">
            <div class="text-xs font-mono uppercase tracking-wider text-zinc-400">Listening rhythm</div>
            <h2 class="font-display text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-zinc-100">When the music played</h2>
          </div>
          <div class="p-4 bg-zinc-900/75 border border-zinc-800 radius-card space-y-2 recap-rise">
            <div class="flex items-end gap-1">${barsHtml}</div>
            <div class="flex justify-between text-[10px] font-mono text-zinc-500">
              <span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span>
            </div>
          </div>
          <dl class="grid grid-cols-1 sm:grid-cols-2 gap-3 recap-rise">
            ${r.peakHour !== null ? `<div class="p-4 bg-zinc-900/75 border border-zinc-800 radius-card">
              <dt class="text-[11px] text-zinc-400">Peak hour</dt>
              <dd class="mt-1 text-lg font-mono font-medium text-zinc-100">${escapeHtml(formatHourSpan(r.peakHour))}</dd>
            </div>` : ''}
            ${r.favouriteWeekday !== null ? `<div class="p-4 bg-zinc-900/75 border border-zinc-800 radius-card">
              <dt class="text-[11px] text-zinc-400">Favourite day</dt>
              <dd class="mt-1 text-lg font-mono font-medium text-zinc-100">${escapeHtml(formatWeekday(r.favouriteWeekday))}</dd>
            </div>` : ''}
            ${r.busiestDay ? `<div class="p-4 bg-zinc-900/75 border border-zinc-800 radius-card">
              <dt class="text-[11px] text-zinc-400">Busiest day</dt>
              <dd class="mt-1 text-lg font-mono font-medium text-zinc-100">${escapeHtml(formatWeekdayDay(r.busiestDay.day))} · ${r.busiestDay.plays} plays</dd>
            </div>` : ''}
            ${r.longestStreak ? `<div class="p-4 bg-zinc-900/75 border border-zinc-800 radius-card">
              <dt class="text-[11px] text-zinc-400">Longest streak</dt>
              <dd class="mt-1 text-lg font-mono font-medium text-zinc-100">${r.longestStreak.days} ${r.longestStreak.days === 1 ? 'day' : 'days'}</dd>
            </div>` : ''}
          </dl>
        </div>`;
    }

    if (cardId === 'moments') {
      const fl = summary.firstListen;
      const flSong = fl ? getSong(fl.songId) : null;
      const flUrl = fl ? coverForSongId(fl.songId, fl.albumId, 160) : '';
      const rep = summary.onRepeat;
      const repSong = rep ? getSong(rep.songId) : null;
      const repUrl = rep ? coverForSongId(rep.songId, rep.albumId, 160) : '';
      return `
        <div class="w-full space-y-6">
          <div class="space-y-1 recap-rise">
            <div class="text-xs font-mono uppercase tracking-wider text-zinc-400">Moments</div>
            <h2 class="font-display text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-zinc-100">First listen &amp; on repeat</h2>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 recap-rise">
            ${fl ? `<div class="p-5 bg-zinc-900/75 border border-zinc-800 radius-card space-y-4">
              <div class="text-[11px] font-mono uppercase tracking-wider text-zinc-400">${summary.coverage?.startsLate ? 'First play on record' : 'First play'}</div>
              <div class="flex items-center gap-3.5">
                ${renderCoverBox(flUrl, 'music-2', 'w-16 h-16')}
                <div class="min-w-0">
                  <div class="text-base font-medium text-zinc-100 truncate">${escapeHtml(flSong?.title || 'Unavailable track')}</div>
                  <div class="text-xs text-zinc-400 truncate">${escapeHtml(flSong?.artist || 'Unknown Artist')}</div>
                  <div class="text-[11px] font-mono text-zinc-500 mt-1">${escapeHtml(formatLongDate(fl.startedAt))}</div>
                </div>
              </div>
            </div>` : ''}
            ${rep ? `<div class="p-5 bg-zinc-900/75 border border-zinc-800 radius-card space-y-4">
              <div class="text-[11px] font-mono uppercase tracking-wider text-primary">On repeat</div>
              <div class="flex items-center gap-3.5">
                ${renderCoverBox(repUrl, 'repeat', 'w-16 h-16')}
                <div class="min-w-0">
                  <div class="text-base font-medium text-zinc-100 truncate">${escapeHtml(repSong?.title || 'Unavailable track')}</div>
                  <div class="text-xs text-zinc-400 truncate">${escapeHtml(repSong?.artist || 'Unknown Artist')}</div>
                  <div class="text-[11px] font-mono text-zinc-400 mt-1">${rep.plays} plays on ${escapeHtml(formatWeekdayDay(rep.day))}</div>
                </div>
              </div>
            </div>` : ''}
          </div>
        </div>`;
    }

    if (cardId === 'listening') {
      const l = summary.listening;
      const srcHtml = l.sources.slice(0, 5).map((s) => `
        <div class="space-y-1">
          <div class="flex items-center justify-between text-xs">
            <span class="text-zinc-200">${escapeHtml(formatSourceLabel(s.source))}</span>
            <span class="font-mono tabular-nums text-zinc-400">${s.plays} (${formatShare(s.share)})</span>
          </div>
          <div class="h-1.5 w-full bg-zinc-800 overflow-hidden rounded-full">
            <div class="h-full bg-primary rounded-full" style="width:${Math.max(4, Math.round(s.share * 100))}%"></div>
          </div>
        </div>`).join('');
      return `
        <div class="w-full space-y-6">
          <div class="space-y-1 recap-rise">
            <div class="text-xs font-mono uppercase tracking-wider text-zinc-400">How you listen</div>
            <h2 class="font-display text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-zinc-100">Where plays started</h2>
          </div>
          <dl class="grid grid-cols-3 gap-3 recap-rise">
            <div class="p-4 bg-zinc-900/75 border border-zinc-800 radius-card">
              <dt class="text-[11px] text-zinc-400">Starts</dt>
              <dd class="mt-1 text-2xl font-mono font-medium tabular-nums text-zinc-100">${l.starts.toLocaleString()}</dd>
            </div>
            <div class="p-4 bg-zinc-900/75 border border-zinc-800 radius-card">
              <dt class="text-[11px] text-zinc-400">Completed</dt>
              <dd class="mt-1 text-2xl font-mono font-medium tabular-nums text-zinc-100">${formatShare(l.completionRate)}</dd>
            </div>
            <div class="p-4 bg-zinc-900/75 border border-zinc-800 radius-card">
              <dt class="text-[11px] text-zinc-400">Skipped</dt>
              <dd class="mt-1 text-2xl font-mono font-medium tabular-nums text-zinc-100">${formatShare(l.skipRate)}</dd>
            </div>
          </dl>
          <div class="p-5 bg-zinc-900/75 border border-zinc-800 radius-card space-y-3 recap-rise">${srcHtml}</div>
        </div>`;
    }

    if (cardId === 'label' && summary.label) {
      const artistObj = summary.label.artistId ? getArtist(summary.label.artistId) : null;
      const artistName = artistObj?.name || null;
      return `
        <div class="w-full text-center space-y-4 py-6">
          <div class="text-xs font-mono uppercase tracking-wider text-primary recap-rise">Your listening style</div>
          <h2 class="font-display text-4xl sm:text-6xl font-medium tracking-[-0.03em] text-zinc-100 recap-rise">
            ${escapeHtml(recapLabelName(summary.label))}
          </h2>
          <p class="text-base sm:text-lg text-zinc-300 max-w-md mx-auto recap-rise">
            ${escapeHtml(recapLabelSentence(summary.label, artistName))}
          </p>
        </div>`;
    }

    return '';
  }

  function ensureModalRoot() {
    if (modalState.rootEl && document.body.contains(modalState.rootEl)) return modalState.rootEl;
    const el = document.createElement('div');
    el.id = 'recap-modal';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Listening Recap');
    el.tabIndex = -1;
    el.className = 'hidden fixed inset-0 z-[55] isolate bg-zinc-950 text-zinc-100 flex flex-col overflow-hidden outline-none select-none';
    document.body.appendChild(el);
    modalState.rootEl = el;
    return el;
  }

  function renderModal() {
    const root = ensureModalRoot();
    if (!modalState.open) {
      root.classList.add('hidden');
      return;
    }
    root.classList.remove('hidden');

    const events = modalState.events;
    const now = modalState.now;
    const kind = modalState.kind;
    const period = modalState.period || defaultRecapPeriod(events || [], kind, now);
    modalState.period = period;

    const bounds = recapBounds(events || [], kind, now);
    const canPrevPeriod = comparePeriods(period, bounds.min) > 0;
    const canNextPeriod = comparePeriods(period, bounds.max) < 0;

    const summary = events ? buildRecap(events, period, now, { rankBy: modalState.rankBy }) : null;
    const cards = summary ? recapCards(summary) : [];
    const safeIdx = cards.length > 0 ? Math.max(0, Math.min(modalState.index, cards.length - 1)) : 0;
    modalState.index = safeIdx;
    const currentCard = cards[safeIdx] || null;
    const isRankingCard = currentCard === 'top-songs' || currentCard === 'top-artists' || currentCard === 'top-albums';

    const backdropUrl = summary && currentCard ? pickBackdropUrl(summary, currentCard) : '';
    const progressHtml = cards.map((cid, i) => `
      <button type="button" data-recap-jump="${i}" aria-label="${escapeHtml(CARD_NAMES[cid] || cid)}"
        class="flex-1 h-1 rounded-full overflow-hidden bg-zinc-800 cursor-pointer transition-opacity">
        <span class="block h-full ${i <= safeIdx ? 'bg-zinc-100' : 'bg-transparent'} transition-all duration-200"></span>
      </button>`).join('');

    let stageContent = '';
    if (modalState.error) {
      stageContent = `
        <div class="text-center space-y-3 py-12">
          <p class="text-sm text-zinc-300">${escapeHtml(modalState.error)}</p>
          <button type="button" id="recap-retry-btn" class="pressable h-8 px-4 btn-primary-neutral text-xs radius-action">Retry</button>
        </div>`;
    } else if (!events) {
      stageContent = `<div class="text-center py-12 text-xs font-mono text-zinc-400">Loading your listening history...</div>`;
    } else if (!currentCard || !summary) {
      stageContent = `
        <div class="text-center space-y-2 py-12 max-w-md mx-auto">
          <i data-lucide="sparkles" class="w-8 h-8 text-zinc-500 mx-auto mb-2"></i>
          <h2 class="font-display text-2xl text-zinc-100">Nothing recorded for ${escapeHtml(formatPeriodLabel(period))}</h2>
          <p class="text-xs text-zinc-400">Play a few tracks or switch to another month or year above.</p>
        </div>`;
    } else {
      stageContent = renderCardBody(summary, currentCard);
    }

    root.innerHTML = `
      <div class="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        ${backdropUrl ? `<div class="absolute -inset-16 bg-cover bg-center scale-110 blur-[80px] opacity-30 transition-all duration-700" style="background-image:url(&quot;${escapeHtml(backdropUrl)}&quot;)"></div>` : ''}
        <div class="absolute inset-0 bg-gradient-to-b from-zinc-950/75 via-zinc-950/55 to-zinc-950/90"></div>
      </div>

      <header class="relative z-10 shrink-0 px-4 sm:px-8 pt-3 pb-2 space-y-3 max-w-[1360px] w-full mx-auto">
        ${cards.length > 0 ? `<div class="flex items-center gap-1.5">${progressHtml}</div>` : ''}
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <button type="button" id="recap-prev-period" ${canPrevPeriod ? '' : 'disabled'} aria-label="Previous period"
              class="pressable h-8 w-8 bg-zinc-900/80 border border-zinc-700/80 text-zinc-300 hover:text-zinc-100 disabled:opacity-30 inline-flex items-center justify-center radius-action">
              <i data-lucide="chevron-left" class="w-4 h-4"></i>
            </button>
            <span class="text-sm font-medium text-zinc-100 min-w-[120px] text-center">${escapeHtml(formatPeriodLabel(period))}</span>
            <button type="button" id="recap-next-period" ${canNextPeriod ? '' : 'disabled'} aria-label="Next period"
              class="pressable h-8 w-8 bg-zinc-900/80 border border-zinc-700/80 text-zinc-300 hover:text-zinc-100 disabled:opacity-30 inline-flex items-center justify-center radius-action">
              <i data-lucide="chevron-right" class="w-4 h-4"></i>
            </button>
          </div>

          <div class="flex items-center gap-2">
            <div class="inline-flex border border-zinc-700/80 bg-zinc-900/80 p-0.5 radius-inner" role="radiogroup" aria-label="Recap period kind">
              <button type="button" data-recap-kind="month" role="radio" aria-checked="${kind === 'month'}"
                class="px-2.5 py-1 text-xs font-sans radius-action ${kind === 'month' ? 'bg-zinc-800 text-zinc-100 font-medium' : 'text-zinc-400 hover:text-zinc-100'}">Month</button>
              <button type="button" data-recap-kind="year" role="radio" aria-checked="${kind === 'year'}"
                class="px-2.5 py-1 text-xs font-sans radius-action ${kind === 'year' ? 'bg-zinc-800 text-zinc-100 font-medium' : 'text-zinc-400 hover:text-zinc-100'}">Year</button>
            </div>

            ${isRankingCard ? `<div class="inline-flex border border-zinc-700/80 bg-zinc-900/80 p-0.5 radius-inner" role="radiogroup" aria-label="Rank by">
              <button type="button" data-recap-rank="plays" role="radio" aria-checked="${modalState.rankBy === 'plays'}"
                class="px-2.5 py-1 text-xs font-sans radius-action ${modalState.rankBy === 'plays' ? 'bg-zinc-800 text-zinc-100 font-medium' : 'text-zinc-400 hover:text-zinc-100'}">Plays</button>
              <button type="button" data-recap-rank="time" role="radio" aria-checked="${modalState.rankBy === 'time'}"
                class="px-2.5 py-1 text-xs font-sans radius-action ${modalState.rankBy === 'time' ? 'bg-zinc-800 text-zinc-100 font-medium' : 'text-zinc-400 hover:text-zinc-100'}">Time</button>
            </div>` : ''}

            <button type="button" id="recap-close-btn" aria-label="Close Recap"
              class="pressable h-8 w-8 bg-zinc-900/80 border border-zinc-700/80 text-zinc-300 hover:text-zinc-100 inline-flex items-center justify-center radius-action">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      </header>

      <main id="recap-stage" class="relative z-10 flex-1 min-h-0 flex items-center justify-center px-4 sm:px-10 py-6 overflow-y-auto">
        <div class="w-full max-w-[672px] lg:max-w-[1120px] min-[1600px]:max-w-[1360px] mx-auto">
          ${stageContent}
        </div>
      </main>

      ${cards.length > 1 ? `<footer class="relative z-10 shrink-0 px-4 sm:px-8 pb-5 pt-2 flex items-center justify-between max-w-[1360px] w-full mx-auto text-xs font-mono text-zinc-400">
        <button type="button" id="recap-prev-card" ${safeIdx <= 0 ? 'disabled' : ''}
          class="pressable h-8 px-3 bg-zinc-900/80 border border-zinc-700/80 text-zinc-200 hover:text-zinc-100 disabled:opacity-30 inline-flex items-center gap-1.5 radius-action">
          <i data-lucide="chevron-left" class="w-3.5 h-3.5"></i><span>Back</span>
        </button>
        <span>${safeIdx + 1} / ${cards.length}</span>
        <button type="button" id="recap-next-card" ${safeIdx >= cards.length - 1 ? 'disabled' : ''}
          class="pressable h-8 px-3 bg-zinc-900/80 border border-zinc-700/80 text-zinc-200 hover:text-zinc-100 disabled:opacity-30 inline-flex items-center gap-1.5 radius-action">
          <span>Next</span><i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
        </button>
      </footer>` : ''}
    `;

    bindRenderedControls(root, cards.length);
    window.lucide?.createIcons?.();
  }

  function stepCard(delta, totalCards) {
    const next = Math.max(0, Math.min(totalCards - 1, modalState.index + delta));
    if (next === modalState.index) return;
    modalState.dir = delta >= 0 ? 1 : -1;
    modalState.index = next;
    renderModal();
  }

  function bindRenderedControls(root, totalCards) {
    root.querySelector('#recap-close-btn')?.addEventListener('click', close);
    root.querySelector('#recap-retry-btn')?.addEventListener('click', () => loadEvents());
    root.querySelector('#recap-prev-card')?.addEventListener('click', () => stepCard(-1, totalCards));
    root.querySelector('#recap-next-card')?.addEventListener('click', () => stepCard(1, totalCards));
    root.querySelector('#recap-prev-period')?.addEventListener('click', () => {
      modalState.period = shiftPeriod(modalState.period, -1);
      modalState.index = 0;
      renderModal();
    });
    root.querySelector('#recap-next-period')?.addEventListener('click', () => {
      modalState.period = shiftPeriod(modalState.period, 1);
      modalState.index = 0;
      renderModal();
    });
    root.querySelectorAll('[data-recap-kind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextKind = btn.getAttribute('data-recap-kind') === 'year' ? 'year' : 'month';
        if (nextKind === modalState.kind) return;
        modalState.kind = nextKind;
        modalState.period = switchPeriodKind(modalState.events || [], modalState.period, nextKind, modalState.now);
        modalState.index = 0;
        renderModal();
      });
    });
    root.querySelectorAll('[data-recap-rank]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextRank = btn.getAttribute('data-recap-rank') === 'time' ? 'time' : 'plays';
        if (nextRank === modalState.rankBy) return;
        modalState.rankBy = nextRank;
        renderModal();
      });
    });
    root.querySelectorAll('[data-recap-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-recap-jump') || '0', 10);
        if (Number.isFinite(idx) && idx !== modalState.index) {
          modalState.dir = idx > modalState.index ? 1 : -1;
          modalState.index = idx;
          renderModal();
        }
      });
    });

    const stage = root.querySelector('#recap-stage');
    if (stage && totalCards > 1) {
      let downX = null;
      let downY = null;
      stage.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, a, input, [role="radio"]')) return;
        downX = e.clientX;
        downY = e.clientY;
      });
      stage.addEventListener('pointerup', (e) => {
        if (downX === null || downY === null) return;
        const dx = e.clientX - downX;
        const dy = e.clientY - downY;
        downX = null;
        downY = null;
        if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy) * 1.2) {
          stepCard(dx < 0 ? 1 : -1, totalCards);
          return;
        }
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && !e.target.closest('button, a, input, [role="radio"]')) {
          const rect = stage.getBoundingClientRect();
          const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
          stepCard(relX < TAP_BACK_FRACTION ? -1 : 1, totalCards);
        }
      });
    }
  }

  function onKeyDown(e) {
    if (!modalState.open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key === 'Tab' && modalState.rootEl) {
      const focusables = Array.from(modalState.rootEl.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        (el) => el.getClientRects().length > 0
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
      return;
    }
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (['input', 'textarea', 'select'].includes(tag) || document.activeElement?.closest('[role="radiogroup"]')) return;
    const summary = modalState.events ? buildRecap(modalState.events, modalState.period, modalState.now) : null;
    const total = summary ? recapCards(summary).length : 0;
    if (total <= 1) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepCard(1, total);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepCard(-1, total);
    }
  }

  async function loadEvents() {
    modalState.error = null;
    modalState.events = null;
    renderModal();
    try {
      let rows = [];
      if (typeof modalState.opts.getEvents === 'function') {
        rows = await modalState.opts.getEvents();
      } else if (window.PlenripDiscovery?.getPlayEventLog) {
        rows = await window.PlenripDiscovery.getPlayEventLog();
      }
      modalState.events = Array.isArray(rows) ? rows : [];
      if (!modalState.period) {
        modalState.period = defaultRecapPeriod(modalState.events, modalState.kind, modalState.now);
      }
    } catch (err) {
      modalState.error = err?.message || 'Could not load listening history';
      modalState.events = [];
    }
    if (modalState.open) renderModal();
  }

  function open(options = {}) {
    modalState.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalState.opts = options || {};
    modalState.now = Date.now();
    modalState.kind = options.initialKind === 'year' ? 'year' : 'month';
    modalState.index = 0;
    modalState.rankBy = 'plays';
    modalState.dir = 1;
    modalState.period = Number.isFinite(options.initialYear) && Number.isFinite(options.initialMonth)
      ? { kind: 'month', year: options.initialYear, monthIndex: options.initialMonth }
      : null;
    modalState.open = true;

    window.addEventListener('keydown', onKeyDown, true);
    renderModal();
    modalState.rootEl?.focus({ preventScroll: true });
    void loadEvents();
  }

  function close() {
    if (!modalState.open) return;
    modalState.open = false;
    window.removeEventListener('keydown', onKeyDown, true);
    if (modalState.rootEl) modalState.rootEl.classList.add('hidden');
    if (modalState.previousFocus && document.body.contains(modalState.previousFocus)) {
      modalState.previousFocus.focus({ preventScroll: true });
    }
    modalState.previousFocus = null;
  }

  function isOpen() {
    return modalState.open;
  }

  return {
    open,
    close,
    isOpen,
    buildRecap,
    recapCards,
    isRecapEmpty,
    defaultRecapPeriod,
    recapBounds,
  };
})();
