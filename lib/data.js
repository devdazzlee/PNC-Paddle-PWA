// Content source. Replace with your database or CMS. Items with sample: true are placeholders.
export const EVENTS = [
  {
    slug: 'ramzan-league-2027',
    name: 'PNC Padel Ramzan League',
    start: '2027-02-10T22:00:00+05:00',
    end: '2027-02-15T23:59:00+05:00',
    venue: 'Maidan KMC',
    fee: 2500,
    prize: null, // set a number (PKR) when confirmed
    deadline: '2027-01-20T23:59:00+05:00',
    status: 'EventScheduled',
    summary: 'A night tournament played during Ramzan, with players grouped by level.',
  },
];

const T = (slug, year, name, d, c, e, w, r, s) => ({ slug, year, name, start: d, end: d, category: c, teams: e, winner: w, runnerUp: r, score: s, sample: true });
export const TOURNAMENTS = [
  T('autumn-club-open', 2026, 'Autumn Club Open', '2026-11-14', 'Open Doubles', 32, 'A. Khan / S. Ali', 'R. Shah / M. Raza', '6-4, 6-3'),
  T('summer-night-cup', 2026, 'Summer Night Cup', '2026-08-22', 'Mixed Doubles', 24, 'Z. Ahmed / F. Noor', 'H. Baig / L. Sheikh', '7-5, 6-4'),
  T('spring-classic', 2026, 'Spring Classic', '2026-04-18', 'Intermediate', 28, 'D. Malik / O. Farooq', 'T. Hasan / J. Iqbal', '6-2, 6-4'),
  T('winter-open', 2025, 'Winter Open', '2025-12-13', 'Open Doubles', 32, 'R. Shah / M. Raza', 'A. Khan / S. Ali', '6-3, 7-6'),
  T('club-championship', 2025, 'Club Championship', '2025-09-20', 'Open Doubles', 36, 'H. Baig / L. Sheikh', 'Z. Ahmed / F. Noor', '6-4, 6-4'),
  T('ladies-invitational', 2025, 'Ladies Invitational', '2025-06-07', 'Ladies Doubles', 16, 'N. Rizvi / K. Zaidi', 'S. Anwar / M. Dar', '6-1, 6-3'),
];

export const HIGHLIGHTS = [
  { slug: 'autumn-club-open-final', title: 'Autumn Club Open final: the longest rally', desc: 'A 31 shot rally from the final that decided the second set.', date: '2026-11-14', tournament: 'autumn-club-open', embedUrl: null, src: '/media/autumn-club-open-final.mp4', poster: '/media/autumn-club-open-final.jpg', sample: true },
  { slug: 'summer-night-cup-semi', title: 'Summer Night Cup semi final: the lob and the smash', desc: 'A defensive lob turns into a winning smash at the glass wall.', date: '2026-08-22', tournament: 'summer-night-cup', embedUrl: null, src: '/media/summer-night-cup-semi.mp4', poster: '/media/summer-night-cup-semi.jpg', sample: true },
  { slug: 'spring-classic-final-point', title: 'Spring Classic: match point', desc: 'The final point of the Spring Classic, played out in four wall bounces.', date: '2026-04-18', tournament: 'spring-classic', embedUrl: null, src: '/media/spring-classic-final-point.mp4', poster: '/media/spring-classic-final-point.jpg', sample: true },
];

export const nextEvent = () => EVENTS[0];
export const getEvent = (slug) => EVENTS.find((e) => e.slug === slug);
export const getTournament = (year, slug) => TOURNAMENTS.find((t) => String(t.year) === String(year) && t.slug === slug);
export const tournamentPath = (t) => `/tournaments/${t.year}/${t.slug}`;
export const fullName = (n) => (n.startsWith('PNC Padel') ? n : `PNC Padel ${n}`);
