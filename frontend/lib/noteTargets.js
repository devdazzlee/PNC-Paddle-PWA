// Where each notification leads when it is tapped: a tab (and list view or filter), plus the card to
// scroll to. A copy of backend/src/noteTargets.js, which builds the phone push links, so a tap in the app
// and a tap on the phone notification open the same place. Change both together.

const PLAYER = {
  pair_invite: { tab: 'invites', view: 'received' },
  pair_invite_cancelled: { tab: 'invites', view: 'received' },
  pair_not_picked: { tab: 'invites', view: 'received' },
  pair_you_said_yes: { tab: 'invites', view: 'received' },
  pair_you_declined: { tab: 'invites', view: 'received' },
  pair_said_yes: { tab: 'invites', view: 'sent' },
  pair_declined: { tab: 'invites', view: 'sent' },
  pair_invite_closed: { tab: 'invites', view: 'sent' },
  pair_invite_sent: { tab: 'invites', view: 'sent' },
  pair_invite_withdrawn: { tab: 'invites', view: 'sent' },
  pair_accepted: { tab: 'teams' },
  pair_confirmed: { tab: 'teams' },
  pair_joined: { tab: 'teams' },
  pair_picked: { tab: 'teams' },
  payment_submitted: { tab: 'teams' },
  payment_sent: { tab: 'teams' },
  team_approved: { tab: 'teams' },
  team_rejected: { tab: 'teams' },
  pair_cancelled: { tab: 'invites' },
  pair_left: { tab: 'invites' },
  event_published: { tab: 'events' },
  event_updated: { tab: 'events' },
  event_cancelled: { tab: 'events' },
  match_scheduled: { tab: 'matches' },
  match_updated: { tab: 'matches' },
  match_result: { tab: 'matches' },
  match_cancelled: { tab: 'matches' },
  password_changed: { tab: 'profile' },
};

const ADMIN = {
  payment_submitted: { tab: 'payments' },
  team_paired: { tab: 'teams' },
  team_unpaired: { tab: 'teams', filter: 'cancelled' },
  team_reviewed: { tab: 'teams' },
  invite_sent: { tab: 'teams', filter: 'invites' },
  invite_said_yes: { tab: 'teams', filter: 'invites' },
  invite_declined: { tab: 'teams', filter: 'cancelled' },
  invite_cancelled: { tab: 'teams', filter: 'cancelled' },
  player_joined: { tab: 'players' },
  event_created: { tab: 'events' },
  event_published: { tab: 'events' },
  event_updated: { tab: 'events' },
  event_cancelled: { tab: 'events' },
  match_scheduled: { tab: 'schedule' },
  match_updated: { tab: 'schedule' },
  match_result: { tab: 'schedule' },
  match_cancelled: { tab: 'schedule' },
};

function focusFor(target, data = {}) {
  if (data.matchId) return `match-${data.matchId}`;
  if (target.tab === 'events' && data.eventSlug) return `event-${data.eventSlug}`;
  if (target.tab === 'players' && data.playerId) return `player-${data.playerId}`;
  if (data.teamId) return target.tab === 'invites' ? `inv-${data.teamId}` : `team-${data.teamId}`;
  return '';
}

export function playerTarget(type, data = {}) {
  const base = PLAYER[type] || { tab: 'alerts' };
  // An unpaired team shows in the invite history of whoever sent the invite (sent) or got it (received).
  const view = base.view || (base.tab === 'invites' ? (data.view === 'sent' ? 'sent' : 'received') : '');
  return { tab: base.tab, view, focus: focusFor(base, data) };
}

export function adminTarget(type, data = {}) {
  const base = ADMIN[type] || { tab: 'alerts' };
  return { tab: base.tab, filter: base.filter || '', focus: focusFor(base, data) };
}

/** What the "Open" link on a notification says. */
export function targetLabel(tab) {
  return {
    invites: 'Open invites', teams: 'Open team', events: 'Open tournament', matches: 'Open match', profile: 'Open profile',
    payments: 'Review payment', players: 'Open player', schedule: 'Open schedule',
  }[tab] || '';
}
