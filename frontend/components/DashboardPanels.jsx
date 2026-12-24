'use client';
import { useState } from 'react';
import { fmtDay } from '@/lib/format';
import { fmtDate, fmtWhen, money } from '@/lib/eventInfo';
import { ScheduleByDay, StandingsTable } from './EventSchedule';
import { Spinner } from './Loader';
import Icon from './DashIcon';

// The player dashboard's Matches and Payments tabs, and the "next match" card on the overview.

const isUpcoming = (match) => match.status === 'scheduled' || match.status === 'live';

/** The player's next match (live first, then the soonest scheduled), or null. */
export function nextMatchOf(matches = []) {
  return matches.find((match) => match.status === 'live') || matches.find((match) => match.status === 'scheduled') || null;
}

function opponentOf(match) {
  return match.mine === 'a' ? match.teamB : match.teamA;
}

export function NextMatchCard({ match, onOpen }) {
  if (!match) return null;
  const rival = opponentOf(match);
  return (
    <section className="glass dash-panel dash-next">
      <div className="dash-panel-head">
        <div>
          <p className="rk">{match.status === 'live' ? 'Playing now' : 'Your next match'}</p>
          <h3>vs {rival.name}</h3>
        </div>
        <span className={`dash-badge ${match.status === 'live' ? 'on' : 'open'}`}>{match.status === 'live' ? 'Live' : 'Scheduled'}</span>
      </div>
      <ul className="dash-focus-facts">
        <li><Icon name="clock" />{fmtWhen(match.startsAt)}</li>
        {match.court ? <li>Court {match.court}</li> : null}
        <li>{match.eventName} · {match.categoryLabel}</li>
        {match.round ? <li>{match.round}</li> : null}
      </ul>
      <button type="button" className="dash-link-btn dash-panel-more" onClick={() => onOpen(match)}>See all my matches</button>
    </section>
  );
}

const MATCH_VIEWS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'results', label: 'Results' },
  { id: 'standings', label: 'Standings' },
];

export function MatchesPanel({ data, loading, view, onView }) {
  const matches = data?.matches || [];
  const standings = data?.standings || [];
  const upcoming = matches.filter(isUpcoming);
  const results = matches.filter((match) => match.status === 'finished').reverse();
  const wins = results.filter((match) => match.winnerTeamId === match.myTeamId).length;
  const current = MATCH_VIEWS.some((item) => item.id === view) ? view : 'upcoming';

  return (
    <section className="glass dash-panel">
      <div className="dash-panel-head">
        <div>
          <p className="rk">Schedule</p>
          <h3>My matches</h3>
        </div>
        <dl className="dash-mini-stats">
          <div><dt>Upcoming</dt><dd>{upcoming.length}</dd></div>
          <div><dt>Played</dt><dd>{results.length}</dd></div>
          <div><dt>Won</dt><dd>{wins}</dd></div>
        </dl>
      </div>

      <div className="dash-tabs" role="tablist" aria-label="Matches">
        {MATCH_VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={current === item.id}
            className={`dash-tab ${current === item.id ? 'is-on' : ''}`}
            onClick={() => onView(item.id)}
          >
            {item.label}
            <small>{item.id === 'upcoming' ? upcoming.length : item.id === 'results' ? results.length : standings.length}</small>
          </button>
        ))}
      </div>

      {loading && !data ? (
        <p className="dash-hint"><Spinner size="xs" /> Loading your matches…</p>
      ) : null}

      {data && current === 'upcoming' ? (
        <ScheduleByDay
          matches={upcoming}
          empty="No matches scheduled for you yet. Once your team is approved, the club sets the schedule and you get a notification for each match."
        />
      ) : null}

      {data && current === 'results' ? (
        results.length === 0 ? (
          <p className="sch-empty">No results yet. Finished matches and scores show up here.</p>
        ) : (
          <ul className="dash-results">
            {results.map((match) => {
              const won = match.winnerTeamId === match.myTeamId;
              const rival = opponentOf(match);
              return (
                <li key={match.id} id={`match-${match.id}`} className={won ? 'is-won' : 'is-lost'}>
                  <span className={`dash-badge ${won ? 'on' : 'no'}`}>{won ? 'Won' : 'Lost'}</span>
                  <div>
                    <strong>vs {rival.name}</strong>
                    <span>{match.eventName} · {match.categoryLabel}{match.round ? ` · ${match.round}` : ''} · {match.startsAt ? fmtDay(match.startsAt) : ''}</span>
                  </div>
                  <b className="sch-score">{match.score || (match.note ? match.note : 'Walkover')}</b>
                </li>
              );
            })}
          </ul>
        )
      ) : null}

      {data && current === 'standings' ? (
        standings.length === 0 ? (
          <p className="sch-empty">Standings show here once your team is approved for a tournament.</p>
        ) : (
          <div className="stn-grid">
            {standings.map((group) => (
              <StandingsTable key={`${group.eventSlug}-${group.category}`} group={{ ...group, label: `${group.eventName} · ${group.label}` }} mine={group.myTeamId} />
            ))}
          </div>
        )
      ) : null}
    </section>
  );
}

const PAY_STATUS = {
  awaiting_payment: { label: 'To pay', tone: 'open' },
  awaiting_approval: { label: 'In review', tone: 'open' },
  approved: { label: 'Paid', tone: 'on' },
  rejected: { label: 'Rejected', tone: 'no' },
};

/** Every entry fee for this player's pairs: what is due, what is with the club, what was approved. */
export function PaymentsPanel({ teams, player, onOpenTeam }) {
  const [filter, setFilter] = useState('all');
  const rows = teams.filter((team) => PAY_STATUS[team.status]);
  const amount = (team) => Number(team.amountPaid ?? team.amountDue ?? 0);
  const sum = (list) => list.reduce((total, team) => total + amount(team), 0);
  const paid = rows.filter((team) => team.status === 'approved');
  const review = rows.filter((team) => team.status === 'awaiting_approval');
  const due = rows.filter((team) => team.status === 'awaiting_payment' || team.status === 'rejected');
  const shown = filter === 'paid' ? paid : filter === 'review' ? review : filter === 'due' ? due : rows;
  const chips = [
    { id: 'all', label: 'All', n: rows.length },
    { id: 'due', label: 'To pay', n: due.length },
    { id: 'review', label: 'In review', n: review.length },
    { id: 'paid', label: 'Paid', n: paid.length },
  ];

  return (
    <section className="glass dash-panel">
      <div className="dash-panel-head">
        <div>
          <p className="rk">Entry fees</p>
          <h3>Payments</h3>
        </div>
      </div>

      <dl className="dash-money">
        <div className="is-paid"><dt>Paid</dt><dd>{money(sum(paid))}</dd><small>{paid.length} {paid.length === 1 ? 'entry' : 'entries'}</small></div>
        <div><dt>In review</dt><dd>{money(sum(review))}</dd><small>With the club</small></div>
        <div className={due.length ? 'is-due' : ''}><dt>To pay</dt><dd>{money(sum(due))}</dd><small>{due.length ? 'Upload in My teams' : 'Nothing due'}</small></div>
      </dl>

      <div className="dash-chips" role="group" aria-label="Filter payments">
        {chips.map((chip) => (
          <button key={chip.id} type="button" className={`dash-chip${filter === chip.id ? ' is-on' : ''}`} aria-pressed={filter === chip.id} onClick={() => setFilter(chip.id)}>
            {chip.label}<small>{chip.n}</small>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="sch-empty">
          {rows.length === 0 ? 'No payments yet. Once your pair is confirmed, the entry fee shows here.' : 'Nothing in this list.'}
        </p>
      ) : (
        <ul className="dash-pay-list">
          {shown.map((team) => {
            const status = PAY_STATUS[team.status];
            const payer = team.captainId === player.id ? 'You' : team.captain?.name;
            const mate = team.captainId === player.id ? team.partner?.name : team.captain?.name;
            return (
              <li key={team.id}>
                <div className="dash-pay-row-main">
                  <strong>{team.eventName}</strong>
                  <span>{team.categoryLabel} · with {mate || 'your pair'}</span>
                  <small>
                    {team.paymentSubmittedAt ? `Sent ${fmtDate(team.paymentSubmittedAt)} by ${payer}` : `${payer === 'You' ? 'You pay' : `${payer} pays`} for the pair`}
                    {team.reviewedAt && team.status !== 'awaiting_approval' ? ` · Reviewed ${fmtDate(team.reviewedAt)}` : ''}
                    {team.paymentNote ? ` · Ref ${team.paymentNote}` : ''}
                  </small>
                  {team.status === 'rejected' && team.adminNote ? <small className="dash-pay-why">Reason: {team.adminNote}</small> : null}
                </div>
                <div className="dash-pay-row-side">
                  <b>{money(amount(team))}</b>
                  <span className={`dash-badge ${status.tone}`}>{status.label}</span>
                  {team.status === 'awaiting_payment' || team.status === 'rejected' ? (
                    <button type="button" className="dash-link-btn" onClick={() => onOpenTeam(team)}>
                      {team.captainId === player.id ? 'Upload payment' : 'View team'}
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
