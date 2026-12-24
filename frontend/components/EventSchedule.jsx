import { fmtDayLong } from '@/lib/eventInfo';
import { fmtTime, day } from '@/lib/format';

// Schedule and standings for one tournament. Plain markup, no hooks, so the public event page (server)
// and the player dashboard (client) both use it. `mine` (a team id) highlights the player's own matches.

const STATUS = { scheduled: 'Scheduled', live: 'Live', finished: 'Final', cancelled: 'Cancelled' };

export function groupByDay(matches) {
  const days = new Map();
  for (const match of matches) {
    const key = match.startsAt ? day(match.startsAt) : 'tba';
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(match);
  }
  return [...days.entries()].sort(([a], [b]) => (a === 'tba' ? 1 : b === 'tba' ? -1 : a.localeCompare(b)));
}

function Side({ team, won, mine }) {
  return (
    <span className={`sch-team${won ? ' won' : ''}${mine ? ' mine' : ''}`}>
      {team.name}
      {won && <em>Winner</em>}
    </span>
  );
}

export function MatchRow({ match, mine: mineProp }) {
  // The player's own matches carry myTeamId (GET /api/me/matches); elsewhere `mine` names the team.
  const mine = match.myTeamId ?? mineProp;
  const ours = mine && (match.teamA.id === mine || match.teamB.id === mine);
  return (
    <li className={`sch-row ${match.status}${ours ? ' ours' : ''}`} id={`match-${match.id}`}>
      <span className="sch-time">
        <b>{match.startsAt ? fmtTime(match.startsAt) : 'TBA'}</b>
        {match.court && <small>Court {match.court}</small>}
      </span>
      <span className="sch-teams">
        <Side team={match.teamA} won={match.winnerTeamId === match.teamA.id} mine={mine === match.teamA.id} />
        <i>vs</i>
        <Side team={match.teamB} won={match.winnerTeamId === match.teamB.id} mine={mine === match.teamB.id} />
      </span>
      <span className="sch-meta">
        <small>{[match.categoryLabel, match.round].filter(Boolean).join(' · ')}</small>
        {match.score ? <b className="sch-score">{match.score}</b> : <span className={`sch-st ${match.status}`}>{STATUS[match.status] || match.status}</span>}
      </span>
    </li>
  );
}

export function ScheduleByDay({ matches, mine = null, empty = 'The schedule will be published here once pairs are confirmed.' }) {
  if (!matches.length) return <p className="sch-empty">{empty}</p>;
  return (
    <div className="sch">
      {groupByDay(matches).map(([key, list]) => (
        <section className="sch-day" key={key} aria-label={key === 'tba' ? 'Time to be announced' : fmtDayLong(key)}>
          <h3>{key === 'tba' ? 'Time to be announced' : fmtDayLong(key)}<span>{list.length} {list.length === 1 ? 'match' : 'matches'}</span></h3>
          <ol>{list.map((match) => <MatchRow key={match.id} match={match} mine={mine} />)}</ol>
        </section>
      ))}
    </div>
  );
}

export function StandingsTable({ group, mine = null }) {
  if (!group.rows.length) return null;
  return (
    <div className="stn">
      <h3>{group.label}</h3>
      <div className="stn-scroll">
        <table>
          <thead>
            <tr><th scope="col">#</th><th scope="col">Pair</th><th scope="col">P</th><th scope="col">W</th><th scope="col">L</th><th scope="col">Sets</th><th scope="col">Games</th></tr>
          </thead>
          <tbody>
            {group.rows.map((row) => (
              <tr key={row.teamId} className={row.teamId === mine ? 'mine' : ''}>
                <td>{row.rank}</td>
                <th scope="row">{row.name}</th>
                <td>{row.played}</td>
                <td>{row.won}</td>
                <td>{row.lost}</td>
                <td>{row.setsFor}–{row.setsAgainst}</td>
                <td>{row.gamesFor}–{row.gamesAgainst}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
