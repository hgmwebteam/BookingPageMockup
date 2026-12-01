/* Experiences: the hero film and every experience film play on their own (never for guests who prefer reduced motion);
   the docked category row follows the reader. */
(function () {
  const U = window.UI;
  const { $, $$ } = U;
  const motion = !U.reduceMotion();
  const glide = () => (U.reduceMotion() ? 'auto' : 'smooth');

  if (motion) $('.xp-hero-media').play().catch(() => {});

  // a film fades in over its still once 40% of it is on screen, and back to the still once it leaves
  const onScreen = new IntersectionObserver((es) => {
    for (const e of es) {
      const v = $('video', e.target);
      if (e.isIntersecting && motion) v.play().then(() => e.target.classList.add('is-playing')).catch(() => {});
      else { v.pause(); e.target.classList.remove('is-playing'); }
    }
  }, { threshold: 0.4 });
  $$('.x-film').forEach((fig) => onScreen.observe(fig));

  /* the docked category row: a tap glides to its section, and the row underlines whichever section is under the reader */
  const row = $('.xcat-inner'), tabs = $$('a', row);
  function mark(id) {
    tabs.forEach((a) => (a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    const on = tabs.find((a) => a.hash === '#' + id);
    // on a narrow screen the row scrolls: bring the current one into view (the row only, never the page)
    if (on && row.scrollWidth > row.clientWidth) row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior: glide() });
  }
  row.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    $(a.hash).scrollIntoView({ behavior: glide() });
    history.replaceState(null, '', a.hash);
  });
  // a section counts as current while it crosses a line a third of the way down the screen; above the first, none is
  const spy = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) mark(e.target.classList.contains('xp-hero') ? '' : e.target.id);
  }, { rootMargin: '-33% 0px -66% 0px' });
  $$('.xp-hero, .xsec').forEach((s) => spy.observe(s));

  U.initHeader($('.xp-hero'));
  U.reveal();
})();
