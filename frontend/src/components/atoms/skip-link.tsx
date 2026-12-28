/** First thing a keyboard reaches on a page: jumps over the menu to `<main id="main">`. Hidden until it has focus. */
export function SkipLink({ children }: { children: string }) {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-toast focus:rounded-site-control focus:bg-site focus:px-5 focus:py-3 focus:text-site-small focus:font-semibold focus:text-ink focus:shadow-lg"
    >
      {children}
    </a>
  );
}
