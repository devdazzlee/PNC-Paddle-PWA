/* eslint-disable @next/next/no-img-element */
// Static markup. It is only displayed when the page script adds the "anim" class (humans, motion allowed).
// Crawlers and no-JS visitors never see it, so it can not hide any text.
export default function Intro() {
  return (
    <div id="intro" aria-hidden="true">
      <div className="lp l" /><div className="lp r" />
      <div className="lc">
        <img className="ll" src="/pnc-logo.svg" alt="" width="130" height="106" />
        <div className="lk"><div className="tx o">PNC<br />PADEL</div><div className="tx f">PNC<br />PADEL</div></div>
        <div className="rl"><div className="rf" /><div className="rb" /></div>
        <div className="ln"><span id="pc">0</span><small>%</small></div>
        <div className="lt" id="pt">Building the court</div>
      </div>
    </div>
  );
}
