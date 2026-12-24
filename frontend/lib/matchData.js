import { SITE } from './site';

export const PT = ['0', '15', '30', '40', 'AD'];
// The sample live scores below belong to this tournament. Swap for real scoring data when it exists.
export const SAMPLE_EVENT = { slug: 'ramzan-league-2027', name: 'PNC Padel Ramzan League', venue: 'Maidan KMC' };
const EV = SAMPLE_EVENT.slug;
export const build = () => {
  const live = SITE.liveDemo;
  const mk = (id, court, a, b, start, sc) => ({
    id, event: EV, court, n: [a, b], start,
    status: live && sc ? 'live' : 'scheduled',
    s: live && sc ? sc.s : null, g: live && sc ? sc.g : null, p: live && sc ? sc.p : null, sample: true,
  });
  return [
    mk('rl27-01', 1, 'A. Khan / S. Ali', 'R. Shah / M. Raza', '2027-02-10T22:30:00+05:00', { s: [1, 0], g: [4, 3], p: [2, 1] }),
    mk('rl27-02', 2, 'Z. Ahmed / F. Noor', 'H. Baig / L. Sheikh', '2027-02-10T22:30:00+05:00', { s: [0, 1], g: [2, 5], p: [1, 3] }),
    mk('rl27-03', 3, 'D. Malik / O. Farooq', 'T. Hasan / J. Iqbal', '2027-02-10T22:30:00+05:00', { s: [0, 0], g: [1, 1], p: [0, 2] }),
    mk('rl27-04', 1, 'N. Rizvi / K. Zaidi', 'S. Anwar / M. Dar', '2027-02-10T23:45:00+05:00'),
    mk('rl27-05', 2, 'O. Farooq / K. Zaidi', 'A. Khan / N. Rizvi', '2027-02-10T23:45:00+05:00'),
    mk('rl27-06', 3, 'F. Noor / H. Baig', 'R. Shah / T. Hasan', '2027-02-11T22:30:00+05:00'),
  ];
};
export const getMatches = build;
