'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  ExportButtons, FilterBar, Loading, PanelHead, SearchBox, SelectFilter, matches as search, useAdmin,
} from './AdminUi';

const EXPORT_COLUMNS = [
  { key: 'eventName', label: 'Tournament' },
  { key: 'label', label: 'Category' },
  { key: 'rank', label: 'Rank', type: 'number' },
  { key: 'name', label: 'Pair' },
  { key: 'played', label: 'Played', type: 'number' },
  { key: 'won', label: 'Won', type: 'number' },
  { key: 'lost', label: 'Lost', type: 'number' },
  { key: 'sets', label: 'Sets', value: (r) => `${r.setsFor}-${r.setsAgainst}` },
  { key: 'games', label: 'Games', value: (r) => `${r.gamesFor}-${r.gamesAgainst}` },
  { key: 'winRate', label: 'Win %', type: 'number' },
];

/** Standings for every category, ranked by wins, then set difference, then game difference. */
export default function LeaderboardTab({ initial = {} }) {
  const { api, events } = useAdmin();
  const [groups, setGroups] = useState(null);
  const [eventSlug, setEventSlug] = useState(initial.event || 'all');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [played, setPlayed] = useState('all');

  const load = useCallback(async () => {
    const { response, data } = await api('/api/admin/matches');
    if (response?.ok) setGroups(data.standings || []);
    else if (response) setGroups((prev) => prev || []);
  }, [api]);
  useEffect(() => { load().catch(() => setGroups((prev) => prev || [])); }, [load]);

  const list = events || [];
  const event = list.find((e) => e.slug === eventSlug);
  const shown = (groups || [])
    .filter((g) => (eventSlug === 'all' || g.eventSlug === eventSlug) && (category === 'all' || g.category === category))
    .map((g) => ({ ...g, rows: g.rows.filter((r) => search(query, [r.name]) && (played === 'all' || r.played > 0)) }))
    .filter((g) => g.rows.length);
  const flat = shown.flatMap((g) => g.rows.map((r) => ({ ...r, eventName: g.eventName, label: g.label })));

  return (
    <section className="glass dash-panel">
      <PanelHead kicker="Results" title="Leaderboard">
        <ExportButtons
          name="leaderboard"
          title="Leaderboard"
          filters={[
            { label: 'Tournament', value: event?.name },
            { label: 'Category', value: category !== 'all' ? event?.categories.find((c) => c.key === category)?.label : '' },
            { label: 'Search', value: query.trim() },
          ]}
          columns={EXPORT_COLUMNS}
          rows={flat}
        />
      </PanelHead>
      <FilterBar>
        <SearchBox value={query} onChange={setQuery} placeholder="Search a pair or player" />
        <SelectFilter
          label="Tournament"
          value={eventSlug}
          onChange={(value) => { setEventSlug(value); setCategory('all'); }}
          options={[{ value: 'all', label: 'All tournaments' }, ...list.map((e) => ({ value: e.slug, label: e.name }))]}
        />
        <SelectFilter
          label="Category"
          value={category}
          onChange={setCategory}
          options={[{ value: 'all', label: 'All categories' }, ...(event?.categories || []).map((c) => ({ value: c.key, label: c.label }))]}
        />
        <SelectFilter
          label="Pairs"
          value={played}
          onChange={setPlayed}
          options={[{ value: 'all', label: 'Every approved pair' }, { value: 'played', label: 'Played at least once' }]}
        />
      </FilterBar>
      <p className="dash-hint">Ranked by wins, then set difference, then game difference. Updates as soon as you save a result.</p>

      {groups === null ? <Loading label="Loading standings…" /> : shown.length === 0 ? (
        <div className="dash-empty-box adm-empty"><p>{groups.length ? 'No pair fits these filters.' : 'Standings appear once pairs are approved.'}</p></div>
      ) : (
        <div className="adm-boards">
          {shown.map((group) => (
            <div key={`${group.eventSlug}-${group.category}`} className="stn adm-board">
              <h3>{group.label}<small>{group.eventName}</small></h3>
              <div className="stn-scroll">
                <table>
                  <thead>
                    <tr><th scope="col">#</th><th scope="col">Pair</th><th scope="col">P</th><th scope="col">W</th><th scope="col">L</th><th scope="col">Sets</th><th scope="col">Games</th><th scope="col">Win %</th></tr>
                  </thead>
                  <tbody>
                    {group.rows.map((row) => (
                      <tr key={row.teamId} className={row.rank === 1 && row.played ? 'is-top' : ''}>
                        <td>{row.rank}</td>
                        <th scope="row">{row.name}</th>
                        <td>{row.played}</td>
                        <td>{row.won}</td>
                        <td>{row.lost}</td>
                        <td>{row.setsFor}–{row.setsAgainst}</td>
                        <td>{row.gamesFor}–{row.gamesAgainst}</td>
                        <td>{row.played ? `${row.winRate}%` : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
