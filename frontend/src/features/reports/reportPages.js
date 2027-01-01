const FIRST_PAGE = 18 // shares its page with the heading and the totals
const NEXT_PAGES = 26

/** Splits the academy report's rows into printed pages; always at least one page. */
export function reportPages(rows = []) {
  const pages = [rows.slice(0, FIRST_PAGE)]
  for (let i = FIRST_PAGE; i < rows.length; i += NEXT_PAGES) pages.push(rows.slice(i, i + NEXT_PAGES))
  return pages
}
