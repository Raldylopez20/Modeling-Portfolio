// ====== Sistema SPA Ultra Rápido + Animaciones Apple al Scroll ======
(function () {
  const pageCache = new Map();
  let revealObserver = null;

  function normalizePath(url) {
    if (!url) return 'index.html';
    const clean = url.split('?')[0].split('#')[0];
    const file = clean.split('/').pop();
    return (file === '' || file === '.' || file === './') ? 'index.html' : file;
  }

  function updateActiveNav(currentFile) {
    const norm = normalizePath(currentFile);
    document.querySelectorAll('.nav-links a').forEach((link) => {
      const linkFile = normalizePath(link.getAttribute('href'));
      link.classList.toggle('active', linkFile === norm);
    });
  }

  // Carga suave de imágenes (evita saltos bruscos con lazy-loading)
  function initSmoothImages() {
    document.querySelectorAll('#page-content .grid img').forEach((img) => {
      if (img.complete && img.naturalWidth > 0) {
        img.classList.add('img-loaded');
      } else {
        const markLoaded = () => img.classList.add('img-loaded');
        img.addEventListener('load', markLoaded, { once: true });
        img.addEventListener('error', markLoaded, { once: true });
      }
    });
  }

  // Animación Apple / Flow Mantequilla al hacer scroll
  function initScrollReveal() {
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }

    const targets = document.querySelectorAll(
      '#page-content .page-header, #page-content .grid-item, #page-content .lang-switch-wrap, #page-content .about-card, #page-content .contact-actions, #page-content .contact-form'
    );

    if (!targets.length) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const cols = window.innerWidth <= 820 ? 2 : 3;
    let gridIndex = 0;

    targets.forEach((el) => {
      el.classList.remove('is-visible');
      el.classList.add('reveal-item');

      if (el.classList.contains('grid-item')) {
        const col = gridIndex % cols;
        el.dataset.stagger = String(col * 85);
        gridIndex++;
      } else {
        el.dataset.stagger = '0';
      }
    });

    revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const delay = Number(el.dataset.stagger || 0);
          el.style.transitionDelay = `${delay}ms`;

          requestAnimationFrame(() => {
            el.classList.add('is-visible');
          });

          // Limpiar delay tras terminar la entrada para que el hover sea inmediato
          window.setTimeout(() => {
            el.style.transitionDelay = '';
            el.style.willChange = 'auto';
          }, delay + 950);

          observer.unobserve(el);
        });
      },
      {
        rootMargin: '0px 0px -6% 0px',
        threshold: 0.06,
      }
    );

    targets.forEach((el) => revealObserver.observe(el));
  }

  async function preloadPage(url) {
    const norm = normalizePath(url);
    if (pageCache.has(norm)) return pageCache.get(norm);
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const htmlText = await res.text();
      const doc = new DOMParser().parseFromString(htmlText, 'text/html');
      const contentEl = doc.getElementById('page-content');
      const title = doc.querySelector('title')?.innerText || document.title;
      if (contentEl) {
        const data = { html: contentEl.innerHTML, title };
        pageCache.set(norm, data);
        return data;
      }
    } catch (err) {
      console.warn('Preload failed for', url, err);
    }
    return null;
  }

  function rebindFancybox() {
    if (typeof Fancybox !== 'undefined') {
      try {
        Fancybox.unbind('[data-fancybox]');
        Fancybox.bind('[data-fancybox]', {
          compact: () => window.innerWidth < 768,
          animated: true,
          showClass: 'f-fadeIn',
          hideClass: 'f-fadeOut',
          dragToClose: true,
          Images: {
            initialSize: 'fit',
            zoom: false,
            Panzoom: {
              maxScale: 3,
            },
          },
          Thumbs: {
            autoStart: true,
            minCount: 2,
          },
          Toolbar: {
            display: {
              left: ['infobar'],
              middle: ['zoomIn', 'zoomOut', 'toggle1to1'],
              right: ['slideshow', 'fullscreen', 'download', 'thumbs', 'close'],
            },
          },
          preload: 2,
          wheel: 'zoom',
          click: 'toggleZoom',
          on: {
            'Carousel.change': (fancybox, carousel, to) => {
              const slide = carousel.slides ? carousel.slides[to] : null;
              if (slide && slide.panzoom) {
                slide.panzoom.updateMetrics();
                slide.panzoom.zoomToFit();
              }
            },
            'Carousel.settle': (fancybox) => {
              const slide = fancybox.getSlide();
              if (slide && slide.panzoom) {
                slide.panzoom.updateMetrics();
                slide.panzoom.zoomToFit();
              }
            },
            ready: (fancybox) => {
              const slide = fancybox.getSlide();
              if (slide && slide.panzoom) {
                slide.panzoom.updateMetrics();
                slide.panzoom.zoomToFit();
              }
            },
          },
        });
      } catch (e) {
        console.error('Fancybox bind error', e);
      }
    }
  }

  async function spaNavigate(url, push = true) {
    const norm = normalizePath(url);
    const container = document.getElementById('page-content');
    if (!container) {
      window.location.href = url;
      return;
    }

    // Cerrar menú móvil inmediatamente
    const toggle = document.getElementById('menu-toggle');
    const navLinks = document.getElementById('nav-links');
    if (toggle) toggle.classList.remove('active');
    if (navLinks) navLinks.classList.remove('active');

    container.style.opacity = '0';
    container.style.transition = 'opacity 0.14s ease';

    let data = pageCache.get(norm);
    if (!data) {
      data = await preloadPage(url);
    }

    if (data) {
      container.innerHTML = data.html;
      document.title = data.title;
      updateActiveNav(norm);
      if (push) {
        history.pushState({ page: norm }, data.title, url);
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
      rebindFancybox();
      initSmoothImages();
      initScrollReveal();
      requestAnimationFrame(() => {
        container.style.opacity = '1';
      });
    } else {
      window.location.href = url;
    }
  }

  function initHeaderScroll() {
    const header = document.querySelector('header');
    if (!header) return;
    const onScroll = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 12);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function initSPA() {
    const currentKey = normalizePath(window.location.pathname);
    updateActiveNav(currentKey);
    initHeaderScroll();

    const contentEl = document.getElementById('page-content');
    if (contentEl) {
      pageCache.set(currentKey, {
        html: contentEl.innerHTML,
        title: document.title,
      });
      if (currentKey === 'index.html') {
        pageCache.set('', { html: contentEl.innerHTML, title: document.title });
        pageCache.set('./', { html: contentEl.innerHTML, title: document.title });
      }
    }

    // Precargar todas las páginas en segundo plano
    ['index.html', 'fitness.html', 'lifestyle.html', 'about.html', 'contact.html'].forEach((p) => {
      if (normalizePath(p) !== currentKey) {
        preloadPage(p);
      }
    });

    rebindFancybox();
    initSmoothImages();
    initScrollReveal();

    // Toggle del menú hamburguesa
    const toggle = document.getElementById('menu-toggle');
    const navLinks = document.getElementById('nav-links');
    if (toggle && navLinks) {
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        toggle.classList.toggle('active');
        navLinks.classList.toggle('active');
      });

      document.addEventListener('click', (e) => {
        if (
          navLinks.classList.contains('active') &&
          !navLinks.contains(e.target) &&
          !toggle.contains(e.target)
        ) {
          toggle.classList.remove('active');
          navLinks.classList.remove('active');
        }
      });
    }

    // Delegación de clics: switch ES/EN y navegación SPA
    document.addEventListener('click', (e) => {
      const langBtn = e.target.closest('.lang-btn');
      if (langBtn) {
        const lang = langBtn.dataset.lang;
        document.querySelectorAll('.lang-btn').forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.lang === lang);
        });
        document.querySelectorAll('.about-lang-panel').forEach((panel) => {
          panel.classList.toggle('active', panel.dataset.lang === lang);
        });
        return;
      }

      const a = e.target.closest('.nav-links a, .brand-link');
      if (!a) return;
      const href = a.getAttribute('href');
      if (
        !href ||
        href.startsWith('http') ||
        href.startsWith('#') ||
        href.startsWith('mailto:') ||
        href.startsWith('tel:')
      ) {
        return;
      }
      e.preventDefault();
      spaNavigate(href, true);
    });

    // Botón Atrás / Adelante
    window.addEventListener('popstate', (e) => {
      const target = e.state && e.state.page ? e.state.page : normalizePath(window.location.pathname);
      spaNavigate(target, false);
    });
  }

  // Registro del Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSPA);
  } else {
    initSPA();
  }
})();
