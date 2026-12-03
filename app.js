// =========================
// Mobile Navigation Drawer
// =========================
const drawer = document.getElementById('mobile-nav-drawer');
const drawerOpenBtn = document.getElementById('drawer-open');
const drawerCloseBtn = document.getElementById('drawer-close');
const drawerLinks = drawer.querySelectorAll('a');

function openDrawer() {
  if (drawer.open) return;
  drawer.showModal();
  drawerOpenBtn.setAttribute('aria-expanded', 'true');
}

function closeDrawer() {
  if (!drawer.open) return;
  drawer.close();
  drawerOpenBtn.setAttribute('aria-expanded', 'false');
}

drawerOpenBtn.addEventListener('click', openDrawer);
drawerCloseBtn.addEventListener('click', closeDrawer);

drawer.addEventListener('click', (event) => {
  if (event.target === drawer) closeDrawer();
});

drawer.addEventListener('close', () => {
  drawerOpenBtn.setAttribute('aria-expanded', 'false');
});

drawerLinks.forEach((link) => {
  link.addEventListener('click', () => {
    closeDrawer();
  });
});

// =========================
// Package Pre-Selection CTA
// =========================
const packageSelect = document.getElementById('package-select');
document.querySelectorAll('[data-select-package]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const pkg = btn.getAttribute('data-select-package');
    if (pkg && packageSelect) {
      packageSelect.value = pkg;
      packageSelect.removeAttribute('aria-invalid');
      const err = document.getElementById('package-select-error');
      if (err) err.hidden = true;
    }
  });
});

// =========================
// Testimonials Carousel
// =========================
function initCarousel(root) {
  const track = root.querySelector('.carousel-track');
  const slides = Array.from(track.children);
  const prevBtn = root.querySelector('[data-direction="previous"]');
  const nextBtn = root.querySelector('[data-direction="next"]');
  const markerNav = root.querySelector('.carousel-markers');
  const statusRegion = root.querySelector('.carousel-status');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (!CSS.supports('order: sibling-count()')) {
    track.style.setProperty('--children-count', String(slides.length));
  }

  let currentIndex = 0;
  let pendingTargetIndex = null;
  let lastAnnouncedIndex = 0;
  let suppressScrollSync = false;
  let scrollRaf = null;
  let scrollEndFallbackTimer = null;
  let replayDirection = null;
  let autoPlayTimer = null;

  // Build marker buttons
  const markers = slides.map((slide, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'carousel-marker-btn';
    btn.setAttribute('aria-label', slide.dataset.markerName || `Go to slide ${idx + 1}`);
    if (idx === 0) btn.setAttribute('aria-current', 'true');
    const dot = document.createElement('span');
    dot.className = 'carousel-marker-dot';
    dot.setAttribute('aria-hidden', 'true');
    btn.appendChild(dot);
    btn.addEventListener('click', () => goToSlide(idx, true));
    markerNav.appendChild(btn);
    return btn;
  });

  function updateMarkers(activeIdx) {
    markers.forEach((btn, idx) => {
      if (idx === activeIdx) {
        btn.setAttribute('aria-current', 'true');
      } else {
        btn.removeAttribute('aria-current');
      }
    });
  }

  function getVisualOrderSlides() {
    return [...slides].sort((a, b) => {
      const orderA = Number(getComputedStyle(a).order) || 0;
      const orderB = Number(getComputedStyle(b).order) || 0;
      if (orderA !== orderB) return orderA - orderB;
      return slides.indexOf(a) - slides.indexOf(b);
    });
  }

  function getNearestSlideIndex() {
    const center = track.scrollLeft + track.clientWidth / 2;
    let nearestIdx = currentIndex;
    let minDist = Infinity;
    slides.forEach((slide, idx) => {
      const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
      const dist = Math.abs(slideCenter - center);
      if (dist < minDist) {
        minDist = dist;
        nearestIdx = idx;
      }
    });
    return nearestIdx;
  }

  function parkSlides(index, { lockOverflow = true } = {}) {
    const activeSlide = slides[index];
    const beforeOffset = activeSlide.offsetLeft;
    const prevSnap = track.style.scrollSnapType;

    suppressScrollSync = true;
    track.style.scrollSnapType = 'none';
    if (lockOverflow) track.style.overflowX = 'hidden';

    track.style.setProperty('--current', String(index));

    const afterOffset = activeSlide.offsetLeft;
    const delta = afterOffset - beforeOffset;
    if (delta !== 0) {
      track.scrollBy({ left: delta, behavior: 'instant' });
    }

    track.style.scrollSnapType = prevSnap;
    if (lockOverflow) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          track.style.overflowX = '';
          suppressScrollSync = false;
        });
      });
    } else {
      suppressScrollSync = false;
    }
  }

  function resetToDomOrderForMarker() {
    const activeSlide = slides[currentIndex];
    const beforeOffset = activeSlide.offsetLeft;
    const prevSnap = track.style.scrollSnapType;

    suppressScrollSync = true;
    track.style.scrollSnapType = 'none';
    track.style.setProperty('--current', 'initial');
    const afterOffset = activeSlide.offsetLeft;
    const delta = afterOffset - beforeOffset;
    if (delta !== 0) {
      track.scrollBy({ left: delta, behavior: 'instant' });
    }
    track.style.scrollSnapType = prevSnap;
    suppressScrollSync = false;
  }

  function scrollToSlideElement(slideEl) {
    const targetLeft = slideEl.offsetLeft - (track.clientWidth - slideEl.offsetWidth) / 2;
    const behavior = prefersReducedMotion.matches ? 'instant' : 'smooth';
    track.scrollTo({ left: targetLeft, behavior });
  }

  function stepCarousel(direction) {
    if (track.style.getPropertyValue('--current') === 'initial') {
      replayDirection = direction;
      return;
    }
    const baseIdx = pendingTargetIndex !== null ? pendingTargetIndex : getNearestSlideIndex();
    const visualSlides = getVisualOrderSlides();
    const baseVisualPos = visualSlides.indexOf(slides[baseIdx]);
    const step = direction === 'next' ? 1 : -1;
    const nextVisualPos = Math.max(0, Math.min(visualSlides.length - 1, baseVisualPos + step));
    const targetSlide = visualSlides[nextVisualPos];
    const targetIdx = slides.indexOf(targetSlide);

    pendingTargetIndex = targetIdx;
    updateMarkers(targetIdx);
    scrollToSlideElement(targetSlide);
    if (prefersReducedMotion.matches) handleScrollSettle();
  }

  function goToSlide(targetIdx, isMarker = false) {
    if (targetIdx === currentIndex && pendingTargetIndex === null) return;
    if (isMarker) {
      resetToDomOrderForMarker();
    }
    pendingTargetIndex = targetIdx;
    updateMarkers(targetIdx);
    scrollToSlideElement(slides[targetIdx]);
    if (prefersReducedMotion.matches) handleScrollSettle();
  }

  function handleScrollSettle() {
    if (suppressScrollSync) return;
    const settledIdx = getNearestSlideIndex();
    if (pendingTargetIndex !== null && settledIdx !== pendingTargetIndex) {
      // Ignore intermediate settle from compensating scroll
      return;
    }

    pendingTargetIndex = null;
    currentIndex = settledIdx;
    updateMarkers(currentIndex);
    parkSlides(currentIndex, { lockOverflow: replayDirection === null });

    if (currentIndex !== lastAnnouncedIndex) {
      lastAnnouncedIndex = currentIndex;
      statusRegion.textContent = `Slide ${currentIndex + 1} of ${slides.length}`;
    }

    if (replayDirection) {
      const dir = replayDirection;
      replayDirection = null;
      stepCarousel(dir);
    }
  }

  prevBtn.addEventListener('click', () => {
    stopAutoPlay();
    stepCarousel('previous');
    startAutoPlay();
  });

  nextBtn.addEventListener('click', () => {
    stopAutoPlay();
    stepCarousel('next');
    startAutoPlay();
  });

  track.addEventListener('scroll', () => {
    if (suppressScrollSync) return;
    if (pendingTargetIndex === null) {
      if (!scrollRaf) {
        scrollRaf = requestAnimationFrame(() => {
          scrollRaf = null;
          updateMarkers(getNearestSlideIndex());
        });
      }
    }
    if (!('onscrollend' in window)) {
      clearTimeout(scrollEndFallbackTimer);
      scrollEndFallbackTimer = setTimeout(handleScrollSettle, 140);
    }
  }, { passive: true });

  if ('onscrollend' in window) {
    track.addEventListener('scrollend', handleScrollSettle);
  }

  function startAutoPlay() {
    if (prefersReducedMotion.matches) return;
    clearInterval(autoPlayTimer);
    autoPlayTimer = setInterval(() => {
      if (!document.hidden) stepCarousel('next');
    }, 6000);
  }

  function stopAutoPlay() {
    clearInterval(autoPlayTimer);
  }

  root.addEventListener('mouseenter', stopAutoPlay);
  root.addEventListener('mouseleave', startAutoPlay);
  root.addEventListener('focusin', stopAutoPlay);
  root.addEventListener('focusout', startAutoPlay);

  // Initial parking without announcement
  parkSlides(0, { lockOverflow: false });
  startAutoPlay();
}

const testimonialsEl = document.getElementById('testimonials');
if (testimonialsEl) initCarousel(testimonialsEl);

// =========================
// Interactive Date Picker Popover
// =========================
const dateInput = document.getElementById('event-date');
const dateToggleBtn = document.getElementById('date-picker-toggle');
const datePopover = document.getElementById('date-picker-popover');
const calMonthLabel = document.getElementById('cal-month-label');
const calYearLabel = document.getElementById('cal-year-label');
const calDaysGrid = document.getElementById('cal-days-grid');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

let viewYear = 2026;
let viewMonth = 11; // December (0-indexed)
let selectedDateStr = '';

function renderCalendar() {
  calMonthLabel.textContent = MONTH_NAMES[viewMonth];
  calYearLabel.textContent = String(viewYear);
  calDaysGrid.innerHTML = '';

  const firstDay = new Date(viewYear, viewMonth, 1);
  // Monday-first grid: Mon=0 ... Sun=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  for (let i = 0; i < totalCells; i++) {
    let dayNum;
    let cellMonth = viewMonth;
    let cellYear = viewYear;
    let isOutside = false;

    if (i < startOffset) {
      dayNum = prevMonthDays - startOffset + i + 1;
      cellMonth = viewMonth - 1;
      if (cellMonth < 0) {
        cellMonth = 11;
        cellYear -= 1;
      }
      isOutside = true;
    } else if (i >= startOffset + daysInMonth) {
      dayNum = i - (startOffset + daysInMonth) + 1;
      cellMonth = viewMonth + 1;
      if (cellMonth > 11) {
        cellMonth = 0;
        cellYear += 1;
      }
      isOutside = true;
    } else {
      dayNum = i - startOffset + 1;
    }

    const isoDate = `${cellYear}-${String(cellMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'calendar-day-btn';
    if (isOutside) btn.classList.add('is-outside');
    if (isoDate === selectedDateStr) btn.classList.add('is-selected');
    btn.textContent = String(dayNum);
    btn.setAttribute('aria-label', `${MONTH_NAMES[cellMonth]} ${dayNum}, ${cellYear}`);
    btn.addEventListener('click', () => {
      selectedDateStr = isoDate;
      dateInput.value = `${MONTH_NAMES[cellMonth].slice(0, 3)} ${dayNum}, ${cellYear}`;
      clearFieldError(dateInput);
      closeCalendar();
    });
    calDaysGrid.appendChild(btn);
  }
}

function openCalendar() {
  renderCalendar();
  datePopover.hidden = false;
  dateInput.setAttribute('aria-expanded', 'true');
  dateToggleBtn.setAttribute('aria-expanded', 'true');
}

function closeCalendar() {
  datePopover.hidden = true;
  dateInput.setAttribute('aria-expanded', 'false');
  dateToggleBtn.setAttribute('aria-expanded', 'false');
}

function toggleCalendar() {
  if (datePopover.hidden) openCalendar();
  else closeCalendar();
}

dateInput.addEventListener('click', toggleCalendar);
dateToggleBtn.addEventListener('click', toggleCalendar);

document.getElementById('cal-prev-month').addEventListener('click', () => {
  viewMonth -= 1;
  if (viewMonth < 0) {
    viewMonth = 11;
    viewYear -= 1;
  }
  renderCalendar();
});

document.getElementById('cal-next-month').addEventListener('click', () => {
  viewMonth += 1;
  if (viewMonth > 11) {
    viewMonth = 0;
    viewYear += 1;
  }
  renderCalendar();
});

document.getElementById('cal-prev-year').addEventListener('click', () => {
  viewYear -= 1;
  renderCalendar();
});

document.getElementById('cal-next-year').addEventListener('click', () => {
  viewYear += 1;
  renderCalendar();
});

document.addEventListener('click', (event) => {
  if (!datePopover.hidden && !event.target.closest('.date-field-wrap')) {
    closeCalendar();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !datePopover.hidden) {
    closeCalendar();
    dateToggleBtn.focus();
  }
});

// =========================
// Contact Form Validation
// =========================
const contactForm = document.getElementById('contact-form');
const formStatus = document.getElementById('form-status');
const formFields = Array.from(contactForm.querySelectorAll('input, select, textarea'));
const touchedFields = new Set();

function getErrorMessage(field) {
  const val = field.value.trim();
  if (!val) {
    return 'Please complete this required field.';
  }
  if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
    return 'Please enter a valid email address.';
  }
  if (field.id === 'headcount' && Number(val) < 1) {
    return 'Please enter an approximate guest count of at least 1.';
  }
  return '';
}

function showFieldError(field, message) {
  const errEl = document.getElementById(`${field.id}-error`);
  field.setAttribute('aria-invalid', 'true');
  if (errEl) {
    errEl.textContent = message;
    errEl.hidden = false;
  }
}

function clearFieldError(field) {
  const errEl = document.getElementById(`${field.id}-error`);
  field.removeAttribute('aria-invalid');
  if (errEl) {
    errEl.textContent = '';
    errEl.hidden = true;
  }
}

formFields.forEach((field) => {
  field.addEventListener('input', () => {
    touchedFields.add(field);
    if (field.hasAttribute('aria-invalid')) {
      const msg = getErrorMessage(field);
      if (!msg) clearFieldError(field);
    }
  });

  field.addEventListener('change', () => {
    touchedFields.add(field);
    const msg = getErrorMessage(field);
    if (msg) showFieldError(field, msg);
    else clearFieldError(field);
  });

  field.addEventListener('blur', () => {
    if (field.readOnly) return;
    if (!touchedFields.has(field) && !field.value.trim()) return;
    const msg = getErrorMessage(field);
    if (msg) showFieldError(field, msg);
    else clearFieldError(field);
  });
});

contactForm.addEventListener('submit', (event) => {
  event.preventDefault();
  formStatus.hidden = true;

  let firstInvalid = null;
  formFields.forEach((field) => {
    touchedFields.add(field);
    const msg = getErrorMessage(field);
    if (msg) {
      showFieldError(field, msg);
      if (!firstInvalid) firstInvalid = field;
    } else {
      clearFieldError(field);
    }
  });

  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  const name = document.getElementById('full-name').value.trim();
  const pkg = packageSelect.value;
  formStatus.textContent = `Thank you, ${name}! Your quote request for ${pkg} has been received. We will reply with all the details in under 24 hours.`;
  formStatus.hidden = false;
  contactForm.reset();
  selectedDateStr = '';
  document.getElementById('event-time').value = '14:30';
  touchedFields.clear();
});

// =========================
// Let's Chat Widget
// =========================
const chatToggleBtn = document.getElementById('chat-toggle');
const chatCloseBtn = document.getElementById('chat-close');
const chatPanel = document.getElementById('chat-panel');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatMessages = document.getElementById('chat-messages');
const chatEmojiBtn = document.getElementById('chat-emoji-btn');

let chatInitialized = false;

function appendChatMessage(text, sender) {
  const bubble = document.createElement('div');
  bubble.className = `chat-bubble ${sender === 'user' ? 'chat-bubble-user' : 'chat-bubble-bot'}`;
  bubble.textContent = text;
  chatMessages.appendChild(bubble);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function openChat() {
  chatPanel.hidden = false;
  chatToggleBtn.setAttribute('aria-expanded', 'true');
  if (!chatInitialized) {
    chatInitialized = true;
    appendChatMessage('Hi there! Ask us anything about Aurora Snapshots photobooth packages, availability, or custom add-ons.', 'bot');
  }
  chatInput.focus();
}

function closeChat() {
  chatPanel.hidden = true;
  chatToggleBtn.setAttribute('aria-expanded', 'false');
  chatToggleBtn.focus();
}

chatToggleBtn.addEventListener('click', () => {
  if (chatPanel.hidden) openChat();
  else closeChat();
});

chatCloseBtn.addEventListener('click', closeChat);

chatEmojiBtn.addEventListener('click', () => {
  chatInput.value += ' 😊';
  chatInput.focus();
});

chatInput.addEventListener('keydown', (event) => {
  if (event.isComposing) return;
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});

chatForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const msg = chatInput.value.trim();
  if (!msg) return;
  appendChatMessage(msg, 'user');
  chatInput.value = '';
  setTimeout(() => {
    appendChatMessage('Thanks for reaching out! You can also call 647-865-6003 or email info@aurorasnapshots.com for a fast quote under 24 hours.', 'bot');
  }, 450);
});
