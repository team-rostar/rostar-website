(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const ENTRY_KEY = 'rostarEntryPassV1';
  const players = [
  {
    name: 'YUGEON',
    korean: '유건',
    number: '17',
    index: '01',
    intro: "Hi everyone! I'm Yugeon from ROSTAR! I hope every moment we share becomes a happy memory for you. Looking forward to being with you!'"
  },
  {
    name: 'REN',
    korean: '렌',
    number: '23',
    index: '02',
    intro: 'Hey everyone! I’m Ren! I’ll do my best to show you lots of different sides of me. Let’s make some amazing memories together!'
  },
  {
    name: 'YUHYEON',
    korean: '유현',
    number: '06',
    index: '03',
    intro: 'Hello! I’m Yuhyeon. There’s still so much I want to show you, so let’s get to know each other little by little!'
  },
  {
    name: 'YUNJE',
    korean: '윤제',
    number: '99',
    index: '04',
    intro: 'Hi! I’m Yunje. I’ll keep bringing you new sides of myself, both on and off the stage. Are you ready to join us?'
  },
  {
    name: 'JOOWON',
    korean: '주원',
    number: '56',
    index: '05',
    intro: 'Hey everyone! I’m Joowon! I’m so happy to be here as a member of ROSTAR. Please look forward to our journey together!'
  }
];

  let activePlayerIndex = 0;
  let toastTimer = null;
  const showToast = (message) => {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2700);
  };

  const readEntryPass = () => {
    try {
      const saved = localStorage.getItem(ENTRY_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch (error) {
      return null;
    }
  };

  // This page is a separate destination and requires an Entry ID issued on index.html.
  const pass = readEntryPass();
  const accessGate = $('#lockerAccessGate');
  const pageContent = $('#lockerPageContent');
  if (!pass?.code) {
    accessGate.hidden = false;
    pageContent.hidden = true;
    $('#headerEntryCode').textContent = 'ACCESS / LOCKED';
  } else {
    accessGate.hidden = true;
    pageContent.hidden = false;
    $('#headerEntryCode').textContent = pass.code;
    $('#lockerGuestName').textContent = pass.name || 'GUEST';
    $('#lockerGuestCode').textContent = pass.code;
    const fanNumber = String(pass.fanNumber || '--');
    $('#lockerFanNumber').textContent = `#${fanNumber}`;
    const accessLabel = $('#lockerAccessLabel');
  }

  $('#deleteLockerPass')?.addEventListener('click', () => {
    if (!pass?.code) return;
    const confirmed = window.confirm('현재 ENTRY ID를 삭제하고 메인 페이지로 돌아갈까요?');
    if (!confirmed) return;
    try {
      localStorage.removeItem(ENTRY_KEY);
      window.location.replace('index.html#entry');
    } catch (error) {
      showToast('ENTRY ID를 삭제하지 못했습니다.');
    }
  });

  // Profile content is opened only after selecting a locker on this page.
  const playerView = $('#playerView');
  const setPlayer = (index) => {
    activePlayerIndex = (index + players.length) % players.length;
    const player = players[activePlayerIndex];
    $('#profileIndex')?.textContent && ($('#profileIndex').textContent = `ROSTER / ${player.index}`);
    $('#profileName').textContent = player.name;
    $('#profileNumberLarge').textContent = `#${player.number}`;
    $('#profileKoreanName').textContent = player.korean;
    $('#profileDataNumber').textContent = player.number;
    $('.profile-placeholder-copy').textContent = player.intro;
    $('#profileNumberBottom')?.textContent && ($('#profileNumberBottom').textContent = `#${player.number}`);
    $('#figureNumber').textContent = player.number;
    $('#playerCounter').textContent = `${player.index} / 05`;

    const slug = player.name.toLowerCase();
    const figure = $('#playerFigure');
    const fullImage = $('#profileFullImage');
    figure.classList.remove('has-full-image');
    fullImage.hidden = true;
    fullImage.onload = () => { fullImage.hidden = false; figure.classList.add('has-full-image'); };
    fullImage.onerror = () => { fullImage.hidden = true; figure.classList.remove('has-full-image'); };
    fullImage.src = (slug === 'yugeon' || slug === 'ren' || slug === 'yuhyeon' || slug === 'yunje' || slug === 'joowon') ? `assets/${slug}-full.webp` : `assets/${slug}-full.jpg`;

    $$('.player-media-tile').forEach((tile, mediaIndex) => {
      const image = $('img.player-media-image', tile);
      tile.classList.remove('has-media-image');
      image.hidden = true;
      image.onload = () => { image.hidden = false; tile.classList.add('has-media-image'); };
      image.onerror = () => { image.hidden = true; tile.classList.remove('has-media-image'); };
      const video = $('video.player-media-video', tile);
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.hidden = true;
      }
      if ((slug === 'yugeon' || slug === 'ren' || slug === 'yuhyeon' || slug === 'yunje' || slug === 'joowon') && mediaIndex === 2 && video) {
        image.hidden = true;
        image.removeAttribute('src');
        video.src = `assets/${slug}-short-01.mp4`;
        video.poster = `assets/${slug}-short-01-poster.jpg`;
        video.hidden = false;
        video.onloadeddata = () => tile.classList.add('has-media-video');
        video.onerror = () => { video.hidden = true; tile.classList.remove('has-media-video'); };
        tile.classList.remove('has-media-image');
        return;
      }
      const extension = (slug === 'yugeon' || slug === 'ren' || slug === 'yuhyeon' || slug === 'yunje' || slug === 'joowon') ? 'webp' : 'jpg';
      const fileName = `${slug}-media-0${mediaIndex + 1}.${extension}`;
      image.src = `assets/${fileName}`;
    });
  };

  const openPlayerView = (index) => {
    if (!pass?.code) {
      showToast('ENTRY ID가 필요합니다. 메인 페이지에서 먼저 발급해 주세요.');
      return;
    }
    setPlayer(index);
    playerView.classList.add('is-open');
    playerView.setAttribute('aria-hidden', 'false');
    document.body.classList.add('player-open');
    playerView.scrollTop = 0;
  };

  const closePlayerView = () => {
    playerView.classList.remove('is-open');
    playerView.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('player-open');
  };

  if (pass?.code) {
    $$('.locker-card').forEach((card) => card.addEventListener('click', () => openPlayerView(Number(card.dataset.playerIndex))));
  }
  $('#closePlayer').addEventListener('click', closePlayerView);
  $('#backLocker').addEventListener('click', closePlayerView);
  $('#prevPlayer').addEventListener('click', () => setPlayer(activePlayerIndex - 1));
  $('#nextPlayer').addEventListener('click', () => setPlayer(activePlayerIndex + 1));
  const mediaLightbox = $('#mediaLightbox');
  const lightboxImage = $('#mediaLightboxImage');
  const lightboxVideo = $('#mediaLightboxVideo');

  const closeMediaLightbox = () => {
    mediaLightbox.classList.remove('is-open');
    mediaLightbox.setAttribute('aria-hidden', 'true');
    lightboxVideo.pause();
    lightboxVideo.removeAttribute('src');
    lightboxVideo.load();
    lightboxImage.hidden = true;
    lightboxVideo.hidden = true;
    document.body.classList.remove('media-lightbox-open');
  };

  const openMediaLightbox = (kind, source, poster = '') => {
    lightboxImage.hidden = true;
    lightboxVideo.hidden = true;
    lightboxVideo.pause();
    if (kind === 'video') {
      lightboxVideo.src = source;
      lightboxVideo.poster = poster;
      lightboxVideo.hidden = false;
      lightboxVideo.currentTime = 0;
    } else {
      lightboxImage.src = source;
      lightboxImage.hidden = false;
    }
    mediaLightbox.classList.add('is-open');
    mediaLightbox.setAttribute('aria-hidden', 'false');
    document.body.classList.add('media-lightbox-open');
    if (kind === 'video') {
      lightboxVideo.play().catch(() => {
        // Native controls remain available if autoplay is blocked.
      });
    }
  };

  $$('.player-media-tile').forEach((tile) => tile.addEventListener('click', () => {
    const video = $('video.player-media-video', tile);
    const image = $('img.player-media-image', tile);
    if (video && !video.hidden && video.getAttribute('src')) {
      openMediaLightbox('video', video.currentSrc || video.src, video.poster);
      return;
    }
    if (image && !image.hidden && image.currentSrc) {
      openMediaLightbox('image', image.currentSrc);
      return;
    }
    showToast(`${tile.dataset.profileMedia} · 미디어를 불러오지 못했습니다.`);
  }));

  $('#closeMediaLightbox').addEventListener('click', closeMediaLightbox);
  mediaLightbox.addEventListener('click', (event) => {
    if (event.target === mediaLightbox) closeMediaLightbox();
  });



  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (mediaLightbox.classList.contains('is-open')) closeMediaLightbox();
      else closePlayerView();
    }
  });

  $('.brand-logo')?.addEventListener('error', (event) => { event.currentTarget.style.display = 'none'; });
})();
