(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const ENTRY_KEY = 'rostarEntryPassV1';
  let toastTimer = null;
  let currentVideoObjectUrl = null;

  const toast = $('#toast');
  const showToast = (message) => {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2700);
  };

  // Mobile navigation.
  const menuToggle = $('#menuToggle');
  const mobileNav = $('#mobileNav');
  const setMenuOpen = (open) => {
    if (!menuToggle || !mobileNav) return;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    mobileNav.classList.toggle('is-open', open);
    mobileNav.setAttribute('aria-hidden', String(!open));
    if (window.matchMedia('(max-width: 760px)').matches) {
      mobileNav.style.top = `${siteHeader?.getBoundingClientRect().height || 66}px`;
    }
    document.body.classList.toggle('menu-open', open);
  };
  menuToggle?.addEventListener('click', () => setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true'));
  $$('.mobile-nav a').forEach((link) => link.addEventListener('click', () => setMenuOpen(false)));

  // Scroll reveal and active section indicator.
  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    $$('.reveal').forEach((section) => revealObserver.observe(section));

    const navLinks = $$('.desktop-nav a');
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => link.classList.toggle('is-active', link.dataset.nav === entry.target.id));
      });
    }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });
    ['music', 'game', 'stadium', 'gallery', 'shorts', 'entry'].forEach((id) => {
      const section = document.getElementById(id);
      if (section) sectionObserver.observe(section);
    });
  } else {
    $$('.reveal').forEach((section) => section.classList.add('is-visible'));
  }

  // MUSIC enters gently when it scrolls into view; the EQ animates only during playback.
  const musicSection = $('#music');
  if (musicSection && 'IntersectionObserver' in window) {
    musicSection.classList.add('music-motion-ready');
    const musicMotionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          musicSection.classList.add('music-motion-visible');
          musicMotionObserver.unobserve(musicSection);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -6% 0px' });
    musicMotionObserver.observe(musicSection);
  } else {
    musicSection?.classList.add('music-motion-visible');
  }

  // Modal helpers.
  const modals = $$('.modal');
  const videoModal = $('#videoModal');
  const modalVideo = $('#modalVideo');
  const videoFallback = $('#videoFallback');
  const stopModalVideo = () => {
    if (!modalVideo) return;
    modalVideo.pause();
    modalVideo.removeAttribute('src');
    modalVideo.querySelectorAll('source').forEach((source) => source.remove());
    modalVideo.classList.remove('is-ready');
    modalVideo.load();
    if (videoFallback) videoFallback.hidden = false;
    if (currentVideoObjectUrl) {
      URL.revokeObjectURL(currentVideoObjectUrl);
      currentVideoObjectUrl = null;
    }
  };
  const openModal = (modal) => {
    if (!modal) return;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    const focusTarget = $('input, select, button:not([data-close-modal])', modal);
    if (focusTarget) window.setTimeout(() => focusTarget.focus(), 30);
  };
  const closeModal = (modal) => {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    if (modal.id === 'videoModal') stopModalVideo();
    if (!modals.some((item) => item.classList.contains('is-open'))) document.body.classList.remove('modal-open');
  };
  const closeAllModals = () => modals.forEach(closeModal);
  $$('[data-close-modal]').forEach((button) => button.addEventListener('click', () => closeAllModals()));
  modals.forEach((modal) => modal.addEventListener('click', (event) => {
    if (event.target === modal) closeModal(modal);
  }));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      setMenuOpen(false);
      closeAllModals();
    }
  });

  // ENTRY ID is issued directly on the opening screen and stored locally.
  const passForm = $('#passForm');
  const issuedPass = $('#issuedPass');
  const readEntryPass = () => {
    try {
      const saved = localStorage.getItem(ENTRY_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch (error) {
      return null;
    }
  };
  let entryPass = readEntryPass();
  const fanNumberInput = $('#fanNumber');
  fanNumberInput?.addEventListener('input', () => {
    fanNumberInput.value = fanNumberInput.value.replace(/[^0-9]/g, '').slice(0, 3);
  });

  const showIssuedPass = (pass) => {
    if (!pass || !passForm || !issuedPass) return;
    $('#issuedName').textContent = (pass.name || 'GUEST').toUpperCase();
    $('#issuedFanNumber').textContent = `FAN NUMBER / #${pass.fanNumber || '--'}`;
    $('#issuedCode').textContent = pass.code;
    passForm.hidden = true;
    issuedPass.hidden = false;
  };

  const showEntryForm = (pass = null) => {
    if (!passForm || !issuedPass) return;
    passForm.hidden = false;
    issuedPass.hidden = true;
    $('#guestName').value = pass?.name || '';
    $('#fanNumber').value = pass?.fanNumber || '';
    const deleteSavedPass = $('#deletePass');
    if (deleteSavedPass) deleteSavedPass.hidden = !pass?.code;
    $('#guestName')?.focus({ preventScroll: true });
  };

  // Returning visitors see their saved pass immediately; first-time visitors see the form.
  if (entryPass?.code && entryPass?.fanNumber) showIssuedPass(entryPass);
  else if (entryPass?.code) showEntryForm(entryPass);

  passForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('#guestName').value.trim().replace(/[<>]/g, '').slice(0, 16);
    const fanNumber = $('#fanNumber').value.trim();
    if (!name) {
      showToast('이름 또는 닉네임을 입력해 주세요.');
      $('#guestName').focus();
      return;
    }
    if (!/^\d{1,3}$/.test(fanNumber)) {
      showToast('팬 번호는 숫자 1~3자리로 입력해 주세요.');
      $('#fanNumber').focus();
      return;
    }
    const suffix = Math.floor(1000 + Math.random() * 9000);
    const code = `R-${new Date().getFullYear().toString().slice(-2)}-${suffix}`;
    entryPass = { name, fanNumber, code, issuedAt: new Date().toISOString() };
    try {
      localStorage.setItem(ENTRY_KEY, JSON.stringify(entryPass));
    } catch (error) {
      showToast('브라우저 저장이 제한되어 있습니다. 일반 브라우저 창에서 다시 시도해 주세요.');
      return;
    }
    showIssuedPass(entryPass);
    showToast('ENTRY ID 발급 완료! 이제 라커룸에서 선수를 만나보세요.');
  });

  $('#changePass')?.addEventListener('click', () => showEntryForm(entryPass));
  $('#deletePass')?.addEventListener('click', () => {
    if (!entryPass?.code) return;
    const confirmed = window.confirm('현재 발급된 ENTRY ID를 삭제할까요? 삭제하면 라커룸에 다시 입장할 수 없습니다.');
    if (!confirmed) return;
    try {
      localStorage.removeItem(ENTRY_KEY);
      entryPass = null;
      showEntryForm(null);
      $('#guestName').value = '';
      $('#fanNumber').value = '';
      showToast('ENTRY ID가 삭제되었습니다.');
    } catch (error) {
      showToast('ENTRY ID를 삭제하지 못했습니다. 브라우저 저장 설정을 확인해 주세요.');
    }
  });
  $('#enterLocker')?.addEventListener('click', () => {
    if (!entryPass?.code) {
      showToast('먼저 ENTRY ID를 발급해 주세요.');
      return;
    }
    window.location.href = 'locker-room.html';
  });

  // MUSIC PLAYER: add the matching MP3 files to assets/ to enable playback.
  const musicAudio = $('#rostarAudio');
  const musicTrackTitle = $('#musicTrackTitle');
  const musicTrackArtist = $('#musicTrackArtist');
  const musicPlayPause = $('#musicPlayPause');
  const musicSeek = $('#musicSeek');
  const musicCurrentTime = $('#musicCurrentTime');
  const musicDuration = $('#musicDuration');
  const musicPlayerNote = $('#musicPlayerNote');
  const musicTracks = [
    { title: 'BEST WRONG TURN', artist: 'ROSTAR / OFFICIAL AUDIO', src: 'assets/track-02-best-wrong-turn.mp3' },
    { title: "SOMEWHERE WE DON'T KNOW", artist: 'ROSTAR / OFFICIAL AUDIO', src: 'assets/track-01.mp3' },
    { title: 'STAY A LITTLE LONGER', artist: 'ROSTAR / OFFICIAL AUDIO', src: 'assets/track-03-stay-a-little-longer.mp3' },
    { title: 'ZIP', artist: 'ROSTAR / OFFICIAL AUDIO', src: 'assets/track-04-zip.mp3' }
  ];
  let currentMusicIndex = 0;
  let musicErrorShown = false;
  const formatAudioTime = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
    const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
    const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${minutes}:${remainder}`;
  };
  const updateMusicTrackSelection = () => {
    const track = musicTracks[currentMusicIndex];
    if (musicTrackTitle) musicTrackTitle.textContent = track.title;
    if (musicTrackArtist) musicTrackArtist.textContent = track.artist;
    $$('.music-track[data-track-index]').forEach((button) => {
      const active = Number(button.dataset.trackIndex) === currentMusicIndex;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  };
  const setMusicPlayState = (playing) => {
    const hardwarePlayer = $('.hardware-player');
    hardwarePlayer?.classList.toggle('is-playing', playing);
    if (!musicPlayPause) return;
    musicPlayPause.textContent = playing ? 'Ⅱ' : '▶';
    musicPlayPause.setAttribute('aria-label', playing ? '일시정지' : '재생');
    musicPlayPause.title = playing ? 'Pause' : 'Play';
  };
  const updateMusicProgress = () => {
    if (!musicAudio) return;
    const duration = musicAudio.duration;
    if (musicCurrentTime) musicCurrentTime.textContent = formatAudioTime(musicAudio.currentTime);
    if (musicDuration) musicDuration.textContent = formatAudioTime(duration);
    if (musicSeek && Number.isFinite(duration) && duration > 0) {
      musicSeek.disabled = false;
      musicSeek.value = String((musicAudio.currentTime / duration) * 100);
    }
  };
  const loadMusicTrack = (index, autoplay = true) => {
    if (!musicAudio || !musicTracks.length) return;
    currentMusicIndex = (index + musicTracks.length) % musicTracks.length;
    const track = musicTracks[currentMusicIndex];
    musicErrorShown = false;
    updateMusicTrackSelection();
    musicAudio.pause();
    musicAudio.src = track.src;
    musicAudio.load();
    if (musicSeek) { musicSeek.value = '0'; musicSeek.disabled = true; }
    if (musicCurrentTime) musicCurrentTime.textContent = '00:00';
    if (musicDuration) musicDuration.textContent = '--:--';
    if (musicPlayerNote) musicPlayerNote.textContent = `LOADING / ${track.title}`;
    setMusicPlayState(false);
    if (autoplay) {
      const playPromise = musicAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // The audio error handler below explains when the file has not been added yet.
          setMusicPlayState(false);
        });
      }
    }
  };
  if (musicAudio) {
    musicAudio.volume = 0.8;
    musicAudio.addEventListener('loadedmetadata', () => {
      updateMusicProgress();
      const durationLabel = formatAudioTime(musicAudio.duration);
      const trackLength = $('#musicTrackLength');
      if (trackLength) trackLength.textContent = durationLabel;
      if (musicPlayerNote) musicPlayerNote.textContent = 'READY TO PLAY / ROSTAR AUDIO';
    });
    musicAudio.addEventListener('timeupdate', updateMusicProgress);
    musicAudio.addEventListener('play', () => {
      setMusicPlayState(true);
      if (musicPlayerNote) musicPlayerNote.textContent = 'NOW PLAYING / ROSTAR AUDIO';
    });
    musicAudio.addEventListener('pause', () => {
      setMusicPlayState(false);
      if (musicPlayerNote && musicAudio.currentTime > 0 && !musicAudio.ended) musicPlayerNote.textContent = 'PAUSED / ROSTAR AUDIO';
    });
    musicAudio.addEventListener('ended', () => {
      setMusicPlayState(false);
      if (musicPlayerNote) musicPlayerNote.textContent = 'PLAYBACK COMPLETE';
    });
    musicAudio.addEventListener('error', () => {
      setMusicPlayState(false);
      if (musicSeek) musicSeek.disabled = true;
      if (musicPlayerNote) musicPlayerNote.textContent = 'AUDIO FILE NOT FOUND / ADD MP3 TO ASSETS';
      if (!musicErrorShown) {
        musicErrorShown = true;
        showToast(`음원 파일을 찾을 수 없어요. ${musicTracks[currentMusicIndex].src} 파일을 추가해 주세요.`);
      }
    });
  }
  $$('.music-track[data-track-index]').forEach((button) => {
    button.addEventListener('click', () => loadMusicTrack(Number(button.dataset.trackIndex) || 0, true));
  });
  musicPlayPause?.addEventListener('click', () => {
    if (!musicAudio) return;
    if (musicAudio.paused) {
      if (!musicAudio.src) {
        loadMusicTrack(currentMusicIndex, true);
      } else {
        const playPromise = musicAudio.play();
        if (playPromise && typeof playPromise.catch === 'function') playPromise.catch(() => {});
      }
    } else {
      musicAudio.pause();
    }
  });
  $('#musicPrevious')?.addEventListener('click', () => loadMusicTrack(currentMusicIndex - 1, true));
  $('#musicNext')?.addEventListener('click', () => loadMusicTrack(currentMusicIndex + 1, true));
  musicSeek?.addEventListener('input', () => {
    if (musicAudio && Number.isFinite(musicAudio.duration) && musicAudio.duration > 0) {
      musicAudio.currentTime = (Number(musicSeek.value) / 100) * musicAudio.duration;
      updateMusicProgress();
    }
  });
  $('#musicVolume')?.addEventListener('input', (event) => {
    if (musicAudio) musicAudio.volume = Number(event.currentTarget.value);
  });
  setMusicPlayState(false);
  loadMusicTrack(0, false);

  // Main highlight and shorts share a video modal.
  const openVideo = (path, label, title) => {
    if (!modalVideo || !videoFallback) return;
    stopModalVideo();
    $('#videoFallbackLabel').textContent = label;
    $('#videoFallbackTitle').innerHTML = title;
    $('#videoFallbackHelp').textContent = `영상 파일을 assets/${path.split('/').pop()} 경로에 넣으면 이곳에서 재생돼요.`;
    modalVideo.src = path;
    modalVideo.onloadeddata = () => {
      modalVideo.classList.add('is-ready');
      videoFallback.hidden = true;
      modalVideo.play().catch(() => {});
    };
    modalVideo.onerror = () => {
      modalVideo.classList.remove('is-ready');
      videoFallback.hidden = false;
    };
    openModal(videoModal);
    modalVideo.load();
  };
  // SHORTS play directly in their cards; pause the other clips when one starts.
  const shortVideos = $$('.short-video');
  shortVideos.forEach((video) => {
    video.addEventListener('play', () => {
      shortVideos.forEach((otherVideo) => {
        if (otherVideo !== video) otherVideo.pause();
      });
    });
  });

  // Gallery stills show real files when present and retain designed placeholders otherwise.
  $$('.gallery-tile').forEach((tile) => {
    const image = $('img.gallery-photo', tile);
    image.addEventListener('load', () => tile.classList.add('has-photo'));
    image.addEventListener('error', () => tile.classList.remove('has-photo'));
    if (image.complete && image.naturalWidth > 0) tile.classList.add('has-photo');
    tile.addEventListener('click', () => {
      const title = tile.dataset.title || 'ROSTAR / STILL CUT';
      const number = (tile.dataset.gallery || 'still-01.jpg').match(/\d+/)?.[0] || '01';
      $('#galleryPreviewNumber').textContent = number.padStart(2, '0');
      $('#galleryPreviewTitle').textContent = title;
      const preview = $('.gallery-preview-art');
      if (tile.classList.contains('has-photo')) {
        preview.style.backgroundImage = `linear-gradient(0deg,rgba(8,31,62,.24),rgba(8,31,62,.04)),url("${image.src}")`;
        preview.classList.add('has-preview-image');
      } else {
        preview.style.backgroundImage = '';
        preview.classList.remove('has-preview-image');
      }
      openModal($('#galleryModal'));
    });
  });

  // Back to top: scroll reliably to the page header.
  document.querySelectorAll('.back-top').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  });

  $('.brand-logo')?.addEventListener('error', (event) => { event.currentTarget.style.display = 'none'; });
})();
