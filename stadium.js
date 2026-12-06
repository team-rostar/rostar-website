(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const DB_NAME = 'rostarStadiumDB';
  const DB_VERSION = 1;
  const STORE_NAMES = ['wallPosts', 'mosaicTiles', 'fanLetters'];
  const MOSAIC_TILE_COUNT = 96;
  const MEMBER_NUMBERS = { YUGEON: '17', REN: '23', YUHYEON: '06', YUNJE: '99', JOOWON: '56' };
  let databasePromise;
  let toastTimer;
  let activeScheduleFilter = 'ALL';

  // Add official schedule entries here when dates and details are confirmed.
  // Example: { date: '2027-01-15', time: '18:00', type: 'LIVE', title: 'ROSTAR LIVE', detail: 'Official live broadcast', place: 'ONLINE', link: '' }
  const MATCHDAY_EVENTS = [
    {
      date: '2026-12-06',
      time: '00:00',
      type: 'CONTENT',
      title: 'HIGHLIGHT MEDLEY',
      place: 'YOUTUBE',
      link: ''
    },
    {
      date: '2026-12-07',
      time: '11:00',
      type: 'LIVE',
      title: 'SHOW CASE',
      place: 'STADIUM',
      link: ''
    },
    {
      date: '2026-12-09',
      time: '17:00',
      type: 'EVENT',
      title: 'FAN MEET UP EVENT',
      place: 'STADIUM',
      link: ''
    }
  ];

  const toast = (message) => {
    const element = $('#stadiumToast');
    if (!element) return;
    element.textContent = message;
    element.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => element.classList.remove('show'), 2800);
  };

  const makeId = () => (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

  function openDatabase() {
    if (databasePromise) return databasePromise;
    databasePromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('이 브라우저에서는 로컬 저장 기능을 사용할 수 없습니다.'));
        return;
      }
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        STORE_NAMES.forEach((name) => {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
        });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('저장 공간을 열지 못했습니다.'));
      request.onblocked = () => reject(new Error('다른 탭에서 저장 공간을 사용 중입니다. 탭을 새로고침해 주세요.'));
    });
    return databasePromise;
  }

  async function getAll(storeName) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const request = db.transaction(storeName, 'readonly').objectStore(storeName).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error || new Error('저장된 내용을 불러오지 못했습니다.'));
    });
  }

  async function saveItem(storeName, item) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      transaction.objectStore(storeName).put(item);
      transaction.oncomplete = () => resolve(item);
      transaction.onerror = () => reject(transaction.error || new Error('저장하지 못했습니다.'));
      transaction.onabort = () => reject(transaction.error || new Error('저장이 취소되었습니다.'));
    });
  }

  async function deleteItem(storeName, id) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      transaction.objectStore(storeName).delete(id);
      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => reject(transaction.error || new Error('삭제하지 못했습니다.'));
      transaction.onabort = () => reject(transaction.error || new Error('삭제가 취소되었습니다.'));
    });
  }

  function compressImage(file, { square = false, maxEdge = 1400, quality = 0.82 } = {}) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('이미지 파일을 선택해 주세요.'));
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        reject(new Error('이미지는 8MB 이하의 파일을 선택해 주세요.'));
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const sourceWidth = image.naturalWidth;
        const sourceHeight = image.naturalHeight;
        const side = square ? Math.min(sourceWidth, sourceHeight) : null;
        const cropX = square ? Math.round((sourceWidth - side) / 2) : 0;
        const cropY = square ? Math.round((sourceHeight - side) / 2) : 0;
        const cropWidth = square ? side : sourceWidth;
        const cropHeight = square ? side : sourceHeight;
        const scale = Math.min(1, maxEdge / Math.max(cropWidth, cropHeight));
        const width = Math.max(1, Math.round(cropWidth * scale));
        const height = Math.max(1, Math.round(cropHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('이미지를 처리하지 못했습니다.'));
          return;
        }
        context.drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL('image/webp', quality));
        } catch (error) {
          reject(new Error('이미지를 저장 가능한 형식으로 변환하지 못했습니다.'));
        }
      };
      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('이미지를 읽지 못했습니다. 다른 파일을 선택해 주세요.'));
      };
      image.src = objectUrl;
    });
  }

  function setBusy(form, busy) {
    const button = $('button[type="submit"]', form);
    if (!button) return;
    button.disabled = busy;
    button.setAttribute('aria-busy', String(busy));
  }

  // Mobile navigation.
  const menuToggle = $('#stadiumMenuToggle');
  const mobileNav = $('#stadiumMobileNav');
  const setMenuOpen = (open) => {
    if (!menuToggle || !mobileNav) return;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    mobileNav.classList.toggle('is-open', open);
    mobileNav.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('menu-open', open);
  };
  menuToggle?.addEventListener('click', () => setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true'));
  $$('.stadium-mobile-nav a').forEach((link) => link.addEventListener('click', () => setMenuOpen(false)));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeWallLightbox();
      setMenuOpen(false);
    }
  });

  // 01 — TEAM WALL: local image gallery for fan creations.
  const wallForm = $('#wallForm');
  const wallImage = $('#wallImage');
  const wallImagePreview = $('#wallImagePreview');
  const wallLightbox = $('#wallLightbox');
  const wallLightboxImage = $('#wallLightboxImage');
  const wallLightboxTitle = $('#wallLightboxTitle');
  const wallLightboxMeta = $('#wallLightboxMeta');
  const wallLightboxDescription = $('#wallLightboxDescription');
  const wallLightboxClose = $('#wallLightboxClose');
  let wallPreviewUrl = null;
  let lastWallImageTrigger = null;

  function openWallLightbox(post, trigger) {
    if (!wallLightbox) return;
    lastWallImageTrigger = trigger || null;
    wallLightboxImage.src = post.image;
    wallLightboxImage.alt = `${post.title} — ${post.creator}`;
    wallLightboxTitle.textContent = post.title;
    wallLightboxMeta.textContent = `BY ${post.creator} · ${post.category}`;
    wallLightboxDescription.textContent = post.caption || '';
    wallLightboxDescription.hidden = !post.caption;
    wallLightbox.hidden = false;
    document.body.classList.add('wall-lightbox-open');
    wallLightboxClose?.focus();
  }

  function closeWallLightbox() {
    if (!wallLightbox || wallLightbox.hidden) return;
    wallLightbox.hidden = true;
    wallLightboxImage.removeAttribute('src');
    document.body.classList.remove('wall-lightbox-open');
    if (lastWallImageTrigger?.isConnected) lastWallImageTrigger.focus();
    lastWallImageTrigger = null;
  }

  wallLightboxClose?.addEventListener('click', closeWallLightbox);
  wallLightbox?.addEventListener('click', (event) => {
    if (event.target === wallLightbox) closeWallLightbox();
  });

  wallImage?.addEventListener('change', () => {
    const file = wallImage.files?.[0];
    if (wallPreviewUrl) URL.revokeObjectURL(wallPreviewUrl);
    wallPreviewUrl = null;
    if (!file) {
      wallImagePreview.hidden = true;
      $('#wallUploadTitle').textContent = 'DROP YOUR IMAGE HERE';
      $('#wallUploadHelp').textContent = 'JPG / PNG / WEBP · MAX 8MB';
      return;
    }
    wallPreviewUrl = URL.createObjectURL(file);
    wallImagePreview.src = wallPreviewUrl;
    wallImagePreview.hidden = false;
    $('#wallUploadTitle').textContent = file.name;
    $('#wallUploadHelp').textContent = 'IMAGE READY TO POST';
  });

  function createWallCard(post) {
    const card = document.createElement('article');
    card.className = 'wall-card';
    const imageWrap = document.createElement('div');
    imageWrap.className = 'wall-card-image-wrap';
    imageWrap.setAttribute('role', 'button');
    imageWrap.tabIndex = 0;
    imageWrap.setAttribute('aria-label', `이미지 크게 보기: ${post.title}`);
    imageWrap.addEventListener('click', () => openWallLightbox(post, imageWrap));
    imageWrap.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openWallLightbox(post, imageWrap);
      }
    });
    const image = document.createElement('img');
    image.className = 'wall-card-image';
    image.src = post.image;
    image.alt = `${post.title} — ${post.creator}`;
    image.loading = 'lazy';
    const category = document.createElement('span');
    category.className = 'wall-card-type';
    category.textContent = post.category;
    imageWrap.append(image, category);

    const info = document.createElement('div');
    info.className = 'wall-card-info';
    const title = document.createElement('h4');
    title.className = 'wall-card-title';
    title.textContent = post.title;
    const meta = document.createElement('div');
    meta.className = 'wall-card-meta';
    const creator = document.createElement('span');
    creator.textContent = `BY ${post.creator}`;
    const date = document.createElement('span');
    date.textContent = new Date(post.createdAt).toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' });
    meta.append(creator, date);
    info.append(title, meta);
    if (post.caption) {
      const caption = document.createElement('p');
      caption.className = 'wall-card-caption';
      caption.textContent = post.caption;
      info.append(caption);
    }
    const actions = document.createElement('div');
    actions.className = 'wall-card-actions';
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'wall-delete-button';
    deleteButton.textContent = 'DELETE POST';
    deleteButton.setAttribute('aria-label', `${post.title} 게시물 삭제`);
    deleteButton.addEventListener('click', async (event) => {
      event.stopPropagation();
      const confirmed = window.confirm(`“${post.title}” 게시물을 이 브라우저에서 삭제할까요?`);
      if (!confirmed) return;
      deleteButton.disabled = true;
      try {
        await deleteItem('wallPosts', post.id);
        if (wallLightbox && !wallLightbox.hidden && wallLightboxImage.getAttribute('src') === post.image) closeWallLightbox();
        await renderWall();
        toast('TEAM WALL 게시물을 삭제했어요.');
      } catch (error) {
        deleteButton.disabled = false;
        toast(error.message || '게시물을 삭제하지 못했습니다.');
      }
    });
    actions.append(deleteButton);
    info.append(actions);
    card.append(imageWrap, info);
    return card;
  }

  async function renderWall() {
    const grid = $('#wallGrid');
    const count = $('#wallPostCount');
    if (!grid || !count) return;
    const posts = await getAll('wallPosts');
    posts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    count.textContent = `${String(posts.length).padStart(2, '0')} POSTS`;
    grid.replaceChildren();
    if (!posts.length) {
      const empty = document.createElement('div');
      empty.className = 'stadium-empty-state';
      const star = document.createElement('span');
      star.className = 'empty-star';
      star.textContent = '✳';
      const title = document.createElement('strong');
      title.textContent = 'THE WALL IS WAITING.';
      const copy = document.createElement('p');
      copy.textContent = 'Be the first to share your ROSTAR creation.';
      empty.append(star, title, copy);
      grid.append(empty);
      return;
    }
    posts.forEach((post) => grid.append(createWallCard(post)));
  }

  wallForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const creator = $('#wallCreator').value.trim();
    const title = $('#wallTitle').value.trim();
    const category = $('#wallCategory').value;
    const caption = $('#wallCaption').value.trim();
    const file = wallImage.files?.[0];
    if (!creator || !title || !file) {
      toast('이름, 작품명, 이미지를 모두 입력해 주세요.');
      return;
    }
    setBusy(wallForm, true);
    try {
      const image = await compressImage(file, { maxEdge: 1400, quality: 0.82 });
      await saveItem('wallPosts', { id: makeId(), creator, title, category, caption, image, createdAt: new Date().toISOString() });
      wallForm.reset();
      if (wallPreviewUrl) URL.revokeObjectURL(wallPreviewUrl);
      wallPreviewUrl = null;
      wallImagePreview.hidden = true;
      $('#wallUploadTitle').textContent = 'DROP YOUR IMAGE HERE';
      $('#wallUploadHelp').textContent = 'JPG / PNG / WEBP · MAX 8MB';
      await renderWall();
      toast('TEAM WALL에 작품을 추가했어요.');
    } catch (error) {
      toast(error.message || '작품을 저장하지 못했습니다.');
    } finally {
      setBusy(wallForm, false);
    }
  });

  // 02 — CROWD MOSAIC: fan images become individual tiles.
  const mosaicForm = $('#mosaicForm');
  const mosaicImage = $('#mosaicImage');
  mosaicImage?.addEventListener('change', () => {
    const file = mosaicImage.files?.[0];
    $('#mosaicUploadTitle').textContent = file ? file.name : 'CHOOSE YOUR TILE';
    $('#mosaicUploadHelp').textContent = file ? 'READY TO JOIN THE MOSAIC' : 'SQUARE IMAGES WORK BEST · MAX 8MB';
  });

  async function renderMosaic() {
    const board = $('#mosaicBoard');
    if (!board) return;
    const tiles = await getAll('mosaicTiles');
    tiles.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    $('#mosaicCounter').textContent = `${String(tiles.length).padStart(3, '0')} TILES ADDED`;
    const wordmark = document.createElement('div');
    wordmark.className = 'mosaic-wordmark';
    wordmark.setAttribute('aria-hidden', 'true');
    wordmark.textContent = 'ROSTAR';
    board.replaceChildren(wordmark);
    const placedTiles = new Map();
    tiles.forEach((tile, index) => placedTiles.set((index * 37 + 11) % MOSAIC_TILE_COUNT, tile));
    const palette = [188, 198, 207, 214, 224, 195, 203, 216, 185, 208, 220, 199];
    for (let index = 0; index < MOSAIC_TILE_COUNT; index += 1) {
      const tile = document.createElement('div');
      tile.className = 'mosaic-tile';
      tile.style.setProperty('--tile-hue', palette[index % palette.length]);
      const contribution = placedTiles.get(index);
      if (contribution) {
        tile.classList.add('is-image');
        tile.title = `Contribution by ${contribution.name}`;
        const image = document.createElement('img');
        image.src = contribution.image;
        image.alt = `Mosaic tile by ${contribution.name}`;
        image.loading = 'lazy';
        tile.append(image);
      }
      board.append(tile);
    }

    const manager = $('#mosaicContributionManager');
    if (manager) {
      manager.replaceChildren();
      manager.hidden = tiles.length === 0;
      if (tiles.length) {
        const heading = document.createElement('div');
        heading.className = 'mosaic-manager-heading';
        const label = document.createElement('strong');
        label.textContent = 'YOUR CONTRIBUTIONS';
        const count = document.createElement('span');
        count.textContent = `${tiles.length} TILES`;
        heading.append(label, count);
        const list = document.createElement('div');
        list.className = 'mosaic-contribution-list';
        tiles.forEach((contribution) => {
          const row = document.createElement('div');
          row.className = 'mosaic-contribution-row';
          const thumb = document.createElement('img');
          thumb.src = contribution.image;
          thumb.alt = '';
          const name = document.createElement('span');
          name.className = 'mosaic-contribution-name';
          name.textContent = contribution.name;
          const remove = document.createElement('button');
          remove.type = 'button';
          remove.className = 'mosaic-delete-button';
          remove.textContent = 'DELETE';
          remove.setAttribute('aria-label', `${contribution.name} 모자이크 이미지 삭제`);
          remove.addEventListener('click', async () => {
            const confirmed = window.confirm(`${contribution.name}님의 모자이크 이미지를 이 브라우저에서 삭제할까요?`);
            if (!confirmed) return;
            remove.disabled = true;
            try {
              await deleteItem('mosaicTiles', contribution.id);
              await renderMosaic();
              toast('CROWD MOSAIC 이미지를 삭제했어요.');
            } catch (error) {
              remove.disabled = false;
              toast(error.message || '모자이크 이미지를 삭제하지 못했습니다.');
            }
          });
          row.append(thumb, name, remove);
          list.append(row);
        });
        manager.append(heading, list);
      }
    }
  }

  mosaicForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = $('#mosaicName').value.trim();
    const file = mosaicImage.files?.[0];
    if (!name || !file) {
      toast('닉네임과 이미지를 선택해 주세요.');
      return;
    }
    setBusy(mosaicForm, true);
    try {
      const image = await compressImage(file, { square: true, maxEdge: 240, quality: 0.74 });
      await saveItem('mosaicTiles', { id: makeId(), name, image, createdAt: new Date().toISOString() });
      mosaicForm.reset();
      $('#mosaicUploadTitle').textContent = 'CHOOSE YOUR TILE';
      $('#mosaicUploadHelp').textContent = 'SQUARE IMAGES WORK BEST · MAX 8MB';
      await renderMosaic();
      toast('당신의 타일이 CROWD MOSAIC에 추가됐어요.');
    } catch (error) {
      toast(error.message || '모자이크 타일을 저장하지 못했습니다.');
    } finally {
      setBusy(mosaicForm, false);
    }
  });

  // 03 — MATCHDAY SCHEDULE: populated only with confirmed official information.
  function renderSchedule(filter = activeScheduleFilter) {
    const list = $('#scheduleList');
    if (!list) return;
    const events = MATCHDAY_EVENTS.filter((event) => filter === 'ALL' || event.type === filter)
      .slice().sort((a, b) => new Date(`${a.date}T${a.time || '00:00'}`) - new Date(`${b.date}T${b.time || '00:00'}`));
    list.replaceChildren();
    if (!events.length) {
      const empty = document.createElement('div');
      empty.className = 'schedule-empty';
      const date = document.createElement('span');
      date.className = 'schedule-empty-date';
      date.textContent = 'TBA';
      const content = document.createElement('div');
      const type = document.createElement('span');
      type.className = 'schedule-type';
      type.textContent = 'OFFICIAL UPDATE';
      const title = document.createElement('h4');
      title.textContent = filter === 'ALL' ? 'THE NEXT MATCHDAY IS ON ITS WAY.' : `NO ${filter} SCHEDULE ANNOUNCED YET.`;
      const copy = document.createElement('p');
      copy.textContent = 'ROSTAR’s official schedule will appear here as soon as it is announced.';
      content.append(type, title, copy);
      const status = document.createElement('span');
      status.className = 'schedule-status mono';
      status.textContent = 'STAY TUNED';
      empty.append(date, content, status);
      list.append(empty);
      return;
    }
    events.forEach((event) => {
      const row = document.createElement('article');
      row.className = 'schedule-item';
      const dateParts = event.date.split('-');
      const date = document.createElement('div');
      date.className = 'schedule-date';
      const year = document.createElement('small');
      year.className = 'schedule-year';
      year.textContent = dateParts[0] || '----';
      const monthDay = document.createElement('strong');
      monthDay.className = 'schedule-month-day';
      monthDay.textContent = `${dateParts[1] || '--'}/${dateParts[2] || '--'}`;
      date.append(year, monthDay);
      const detail = document.createElement('div');
      detail.className = 'schedule-detail';
      const type = document.createElement('span');
      type.className = 'schedule-type';
      type.textContent = event.type || 'UPDATE';
      const title = document.createElement('h4');
      title.textContent = event.title || 'ROSTAR SCHEDULE';
      const copy = document.createElement('p');
      copy.textContent = [event.time, event.place, event.detail].filter(Boolean).join(' · ');
      detail.append(type, title, copy);
      row.append(date, detail);
      if (event.link) {
        const link = document.createElement('a');
        link.className = 'schedule-detail-link';
        link.href = event.link;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'DETAILS ↗';
        row.append(link);
      } else {
        const status = document.createElement('span');
        status.className = 'schedule-status mono';
        status.textContent = 'SCHEDULE';
        row.append(status);
      }
      list.append(row);
    });
  }

  $$('[data-schedule-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      activeScheduleFilter = button.dataset.scheduleFilter;
      $$('[data-schedule-filter]').forEach((item) => item.classList.toggle('is-active', item === button));
      renderSchedule(activeScheduleFilter);
    });
  });

  // 04 — MESSAGE ON THE SCREEN: fan letters are saved locally and shown on the jumbotron.
  const fanMessage = $('#fanMessage');
  fanMessage?.addEventListener('input', () => {
    $('#messageCharCount').textContent = `${String(fanMessage.value.length).padStart(3, '0')} / 240`;
  });

  function showLetter(letter) {
    const recipientLabel = letter.recipient === 'ROSTAR' ? 'A MESSAGE FOR ALL OF ROSTAR' : `A MESSAGE FOR ${letter.recipient} #${MEMBER_NUMBERS[letter.recipient] || ''}`;
    $('#screenRecipient').textContent = recipientLabel;
    $('#screenMessage').textContent = letter.message;
    $('#screenSender').textContent = `FROM: ${letter.name}`;
  }

  async function renderLetters() {
    const letters = await getAll('fanLetters');
    letters.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    $('#messageCount').textContent = `${String(letters.length).padStart(3, '0')} LETTERS`;
    const recent = $('#messageRecentList');
    recent.replaceChildren();
    if (!letters.length) {
      const empty = document.createElement('p');
      empty.className = 'message-recent-empty';
      empty.textContent = 'The screen is ready for your first message.';
      recent.append(empty);
      $('#screenRecipient').textContent = 'A MESSAGE FOR ROSTAR';
      $('#screenMessage').textContent = 'YOUR MESSAGE\nCOULD BE HERE.';
      $('#screenSender').textContent = 'FROM: THE CROWD';
      return;
    }
    showLetter(letters[0]);
    letters.slice(0, 5).forEach((letter) => {
      const row = document.createElement('div');
      row.className = 'message-recent-row';

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'message-recent-item';
      button.setAttribute('aria-label', `${letter.name}님의 팬레터 전광판에 표시하기`);
      const sender = document.createElement('strong');
      sender.textContent = letter.name;
      const message = document.createElement('span');
      message.textContent = letter.message;
      button.append(sender, message);
      button.addEventListener('click', () => showLetter(letter));

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'message-delete-button';
      deleteButton.textContent = 'DELETE';
      deleteButton.setAttribute('aria-label', `${letter.name}님의 팬레터 삭제`);
      deleteButton.addEventListener('click', async (event) => {
        event.stopPropagation();
        const confirmed = window.confirm('이 팬레터를 현재 브라우저에서 삭제할까요?');
        if (!confirmed) return;
        deleteButton.disabled = true;
        try {
          await deleteItem('fanLetters', letter.id);
          await renderLetters();
          toast('팬레터를 삭제했어요.');
        } catch (error) {
          deleteButton.disabled = false;
          toast(error.message || '팬레터를 삭제하지 못했습니다.');
        }
      });

      row.append(button, deleteButton);
      recent.append(row);
    });
  }

  const messageForm = $('#messageForm');
  messageForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = $('#messageName').value.trim();
    const recipient = $('#messageRecipient').value;
    const message = fanMessage.value.trim();
    if (!name || !message) {
      toast('닉네임과 메시지를 모두 입력해 주세요.');
      return;
    }
    setBusy(messageForm, true);
    try {
      const letter = { id: makeId(), name, recipient, message, createdAt: new Date().toISOString() };
      await saveItem('fanLetters', letter);
      messageForm.reset();
      $('#messageCharCount').textContent = '000 / 240';
      await renderLetters();
      toast('팬레터가 전광판에 표시됐어요.');
    } catch (error) {
      toast(error.message || '팬레터를 저장하지 못했습니다.');
    } finally {
      setBusy(messageForm, false);
    }
  });

  // Back to top: scroll reliably to the page header.
  document.querySelectorAll('.back-top').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  });

  // Initial render.
  Promise.all([renderWall(), renderMosaic(), renderLetters()]).catch((error) => {
    console.error(error);
    toast(error.message || '커뮤니티 데이터를 불러오지 못했습니다.');
  });
  renderSchedule();
})();
