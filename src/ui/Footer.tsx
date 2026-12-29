const CHANGELOG_URL = 'https://github.com/codePascal/ti4-companion/blob/main/CHANGELOG.md';

/** Version line, so you can tell which build an installed copy of the app is running. */
export function Footer() {
  return (
    <footer class="footer">
      TI4 Companion{' '}
      <a href={CHANGELOG_URL} target="_blank" rel="noopener noreferrer" title="What's new">
        v{__APP_VERSION__}
      </a>{' '}
      · {__BUILD_COMMIT__}
      <div>Unofficial fan-made companion for Twilight Imperium 4th Edition. Not affiliated with or endorsed by Fantasy Flight Games or Asmodee.</div>
    </footer>
  );
}
