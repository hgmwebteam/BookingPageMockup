/* Experiences: the hero film, then each experience's own film, which plays only when the guest asks
   (its play button, or hovering the frame with a mouse) and stops once it scrolls away. */
(function () {
  const U = window.UI;
  const { $, $$ } = U;
  const motion = !U.reduceMotion();

  /* hero film: plays unless the guest prefers reduced motion; the button stops it */
  const film = $('.xp-hero-media'), filmBtn = $('#film-btn');
  function setFilm(on) {
    if (on) film.play().catch(() => {}); else film.pause();
    filmBtn.setAttribute('aria-label', on ? 'Pause film' : 'Play film');
    $('use', filmBtn).setAttribute('href', on ? '#i-pause' : '#i-play');
  }
  filmBtn.addEventListener('click', () => setFilm(film.paused));
  setFilm(motion);

  /* experience films */
  const hover = matchMedia('(hover: hover) and (pointer: fine)').matches && motion;
  function setPlaying(fig, on, { reset = false } = {}) {
    const v = $('video', fig), btn = $('.xf-play', fig);
    if (on) v.play().then(() => fig.classList.add('is-playing')).catch(() => {});
    else { v.pause(); if (reset) fig.classList.remove('is-playing'); } // a paused film holds its frame; leaving it fades back to the still
    btn.setAttribute('aria-label', (on ? 'Pause film: ' : 'Play film: ') + btn.dataset.name);
    $('use', btn).setAttribute('href', on ? '#i-pause' : '#i-play');
  }
  const away = new IntersectionObserver((es) => { for (const e of es) if (!e.isIntersecting) setPlaying(e.target, false, { reset: true }); });
  $$('.xf-media').forEach((fig) => {
    $('.xf-play', fig).addEventListener('click', () => setPlaying(fig, $('video', fig).paused));
    if (hover) {
      fig.addEventListener('pointerenter', () => setPlaying(fig, true));
      fig.addEventListener('pointerleave', () => setPlaying(fig, false, { reset: true }));
    }
    away.observe(fig);
  });

  U.initHeader($('.xp-hero'));
  U.reveal();
})();
