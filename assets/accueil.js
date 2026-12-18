/* Progressive enhancement: links and content remain usable without JavaScript. */
(() => {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('main-nav');
  const header = document.querySelector('.site-header');
  const compact = window.matchMedia('(max-width: 1200px)');
  if (toggle && nav && header) {
    document.documentElement.classList.add('js');
    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
      nav.hidden = compact.matches && !open;
    };
    const sync = () => {
      toggle.hidden = !compact.matches;
      setOpen(false);
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', (event) => {
      if (event.target.closest('a') && compact.matches) setOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
    document.addEventListener('click', (event) => {
      if (compact.matches && !header.contains(event.target)) setOpen(false);
    });
    header.addEventListener('focusout', (event) => {
      if (compact.matches && event.relatedTarget && !header.contains(event.relatedTarget)) setOpen(false);
    });
    compact.addEventListener('change', sync);
    sync();
  }
  const hero = document.getElementById('accueil');
  const quote = document.querySelector('.eiffa-sticky-quote');
  if (hero && quote && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      quote.classList.toggle('is-visible', !entry.isIntersecting);
    });
    observer.observe(hero);
  }
})();
