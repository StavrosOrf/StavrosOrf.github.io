(() => {
  const storageKey = 'so-theme';

  // Dark is the site's default; a visitor's explicit toggle choice is remembered.
  const defaultTheme = 'dark';

  const getStoredTheme = () => {
    try {
      return localStorage.getItem(storageKey);
    } catch (error) {
      return null;
    }
  };

  const persistTheme = (theme) => {
    try {
      localStorage.setItem(storageKey, theme);
    } catch (error) {
      // Ignore storage failures and still apply the theme for this session.
    }
  };

  const applyTheme = (theme) => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#131816' : '#f4f1e8');
    const nextTheme = theme === 'dark' ? 'light' : 'dark';

    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      const icon = button.querySelector('[data-theme-icon]');
      const label = button.querySelector('[data-theme-label]');

      button.setAttribute('aria-pressed', String(theme === 'dark'));
      button.setAttribute('aria-label', `Switch to ${nextTheme} mode`);

      if (icon) {
        icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
      }

      if (label) {
        label.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
      }
    });
  };

  const initialTheme = getStoredTheme() || document.documentElement.dataset.theme || defaultTheme;
  applyTheme(initialTheme);

  const formatCompactNumber = (value) =>
    new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value);

  const updateIndicator = (element, countSelector, label, value) => {
    const formatted = formatCompactNumber(value);
    const countEl = element.querySelector(countSelector);

    if (countEl) {
      countEl.textContent = formatted;
    } else {
      element.textContent = `${label} ${formatted}`;
    }

    element.setAttribute('aria-label', `${label} ${formatted}`);
  };

  const updateGitHubIndicators = async () => {
    const projects = document.querySelectorAll('[data-github-repo]');
    if (!projects.length) {
      return;
    }

    await Promise.all(
      Array.from(projects).map(async (project) => {
        const repo = project.getAttribute('data-github-repo');
        const starsEl = project.querySelector('[data-github-stars]');
        const forksEl = project.querySelector('[data-github-forks]');

        if (!repo || !starsEl || !forksEl) {
          return;
        }

        try {
          const response = await fetch(`https://api.github.com/repos/${repo}`, {
            headers: {
              Accept: 'application/vnd.github+json'
            }
          });

          if (!response.ok) {
            return;
          }

          const data = await response.json();
          if (typeof data.stargazers_count === 'number') {
            updateIndicator(starsEl, '[data-github-stars-count]', 'GitHub stars', data.stargazers_count);
          }
          if (typeof data.forks_count === 'number') {
            updateIndicator(forksEl, '[data-github-forks-count]', 'Forks', data.forks_count);
          }
        } catch (error) {
          // Keep the static fallback values if the API request fails.
        }
      })
    );
  };

  const updateGitHubAccountTotals = async () => {
    const starsEl = document.querySelector('[data-github-total-stars]');
    const forksEl = document.querySelector('[data-github-total-forks]');

    if (!starsEl || !forksEl) {
      return;
    }

    let page = 1;
    let totalStars = 0;
    let totalForks = 0;

    try {
      while (page <= 10) {
        const response = await fetch(`https://api.github.com/users/StavrosOrf/repos?per_page=100&page=${page}`, {
          headers: {
            Accept: 'application/vnd.github+json'
          }
        });

        if (!response.ok) {
          return;
        }

        const repos = await response.json();
        if (!Array.isArray(repos) || !repos.length) {
          break;
        }

        repos.forEach((repo) => {
          if (typeof repo.stargazers_count === 'number') {
            totalStars += repo.stargazers_count;
          }
          if (typeof repo.forks_count === 'number') {
            totalForks += repo.forks_count;
          }
        });

        if (repos.length < 100) {
          break;
        }
        page += 1;
      }

      updateIndicator(starsEl, '[data-github-total-stars-count]', 'Total GitHub stars', totalStars);
      updateIndicator(forksEl, '[data-github-total-forks-count]', 'Total forks', totalForks);
    } catch (error) {
      // Keep the loading fallback if the API request fails.
    }
  };

  const setupSectionNavigation = () => {
    const sections = Array.from(document.querySelectorAll('[data-nav-section]'));
    const navLinks = Array.from(document.querySelectorAll('.so-nav__tab[href^="#"]'));
    if (!sections.length || !navLinks.length) {
      return;
    }

    const linksByHash = new Map(navLinks.map((link) => [link.getAttribute('href'), link]));
    const tabSections = sections.filter((section) => section.id && linksByHash.has(`#${section.id}`));

    const setActiveSection = (sectionId) => {
      navLinks.forEach((link) => {
        link.classList.toggle('is-active', link.getAttribute('href') === `#${sectionId}`);
      });
    };

    navLinks.forEach((link) => {
      link.addEventListener('click', (event) => {
        const hash = link.getAttribute('href');
        if (!hash || !hash.startsWith('#')) {
          return;
        }
        const target = document.querySelector(hash);
        if (!target) {
          return;
        }

        event.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        history.replaceState(null, '', hash);
        setActiveSection(target.id);
      });
    });

    const updatePanelVisibility = (visibleId) => {
      sections.forEach((section) => {
        section.classList.toggle('is-visible', section.id === visibleId);
      });
    };

    const updateActiveTabByScrollPosition = () => {
      if (!tabSections.length) {
        return;
      }

      const navHeight = document.querySelector('.so-nav')?.offsetHeight || 0;
      const anchorY = window.scrollY + navHeight + 20;
      let currentSection = tabSections[0];

      tabSections.forEach((section) => {
        if (section.offsetTop <= anchorY) {
          currentSection = section;
        }
      });

      setActiveSection(currentSection.id);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (!visibleEntries.length) {
          return;
        }

        const active = visibleEntries[0].target;
        const activeTabEntry = visibleEntries.find((entry) =>
          entry.target.id && linksByHash.has(`#${entry.target.id}`)
        );

        if (activeTabEntry) {
          setActiveSection(activeTabEntry.target.id);
        }

        updatePanelVisibility(active.id);
      },
      {
        root: null,
        threshold: [0.15, 0.3, 0.55, 0.75],
        rootMargin: '-14% 0px -52% 0px'
      }
    );

    sections.forEach((section) => observer.observe(section));

    let isTicking = false;
    const queueActiveTabUpdate = () => {
      if (isTicking) {
        return;
      }
      isTicking = true;
      window.requestAnimationFrame(() => {
        updateActiveTabByScrollPosition();
        isTicking = false;
      });
    };

    window.addEventListener('scroll', queueActiveTabUpdate, { passive: true });
    window.addEventListener('resize', queueActiveTabUpdate);

    const initialHash = window.location.hash;
    const initialLink = initialHash ? linksByHash.get(initialHash) : null;
    const initialSection = initialLink ? document.querySelector(initialHash) : tabSections[0];
    if (initialSection) {
      setActiveSection(initialSection.id);
      updatePanelVisibility(initialSection.id);
    }

    updateActiveTabByScrollPosition();
  };

  // Show the newest N news items (photo cards count first); older timeline entries
  // move into an always-visible, independently scrolling "Earlier news" panel.
  const setupNewsArchive = () => {
    const section = document.querySelector('[data-news]');
    const timeline = section?.querySelector('.so-timeline');
    if (!section || !timeline) {
      return;
    }

    const limit = Number.parseInt(section.dataset.newsVisible, 10) || 5;
    const featuredCount = section.querySelectorAll('.so-newscard').length;
    const items = Array.from(timeline.querySelectorAll(':scope > .so-tl-item'));
    const older = items.slice(Math.max(0, limit - featuredCount));
    if (!older.length) {
      return;
    }

    const yearOf = (item) => item.querySelector('.so-tl-year')?.textContent.trim() || '';
    const range = `${yearOf(older[older.length - 1])} – ${yearOf(older[0])}`;

    const archive = document.createElement('div');
    archive.className = 'so-news-archive';
    archive.innerHTML = `
      <div class="so-news-archive__head">
        <h3 class="so-news-archive__title">Earlier news</h3>
        <span class="so-news-archive__range">${range}</span>
      </div>
      <div class="so-news-archive__scroll" tabindex="0" role="region" aria-label="Earlier news">
        <div class="so-timeline so-timeline--archive"></div>
      </div>
      <div class="so-news-archive__hint" aria-hidden="true"><i class="fas fa-chevron-down"></i>Scroll for more</div>`;

    const list = archive.querySelector('.so-timeline--archive');
    older.forEach((item) => list.appendChild(item));
    timeline.after(archive);

    const scroller = archive.querySelector('.so-news-archive__scroll');
    const updateFades = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      scroller.classList.toggle('is-scrolled', scroller.scrollTop > 4);
      archive.classList.toggle('is-end', scroller.scrollTop >= max - 4);
    };
    scroller.addEventListener('scroll', updateFades, { passive: true });
    window.addEventListener('resize', updateFades);
    updateFades();
  };

  document.addEventListener('DOMContentLoaded', () => {
    setupNewsArchive();
    applyTheme(document.documentElement.dataset.theme || initialTheme);

    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      button.addEventListener('click', () => {
        const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        persistTheme(nextTheme);
        applyTheme(nextTheme);
      });
    });
    setupSectionNavigation();
    updateGitHubIndicators();
    updateGitHubAccountTotals();
  });
})();
