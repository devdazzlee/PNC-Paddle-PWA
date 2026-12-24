'use client';

import { useEffect, useState } from 'react';

// Long lists show one page at a time. They go back to the first page when resetKey changes
// (pass the filters for lists that refresh on their own, so a new item doesn't fold the list up).
export function useShowMore(items, { pageSize = 50, resetKey = items.length } = {}) {
  const [limit, setLimit] = useState(pageSize);
  useEffect(() => { setLimit(pageSize); }, [resetKey, pageSize]);
  const total = items.length;
  return {
    shown: total > limit ? items.slice(0, limit) : items,
    total,
    left: Math.max(0, total - limit),
    pageSize,
    more: () => setLimit((n) => n + pageSize),
    all: () => setLimit(total),
  };
}

export function ShowMore({ pager, noun = 'rows' }) {
  if (!pager.left) return null;
  const next = Math.min(pager.pageSize, pager.left);
  return (
    <div className="show-more">
      <span>Showing {pager.total - pager.left} of {pager.total} {noun}</span>
      <button type="button" className="btn o" onClick={pager.more}>Show {next} more</button>
      {pager.left > next ? <button type="button" className="dash-link-btn" onClick={pager.all}>Show all</button> : null}
    </div>
  );
}
