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
    const nav = document.querySelector('.so-nav');
    const links = Array.from(document.querySelectorAll('.so-nav__tab[href^="#"]'));
    const sections = links.map((link) => document.getElementById(link.hash.slice(1)));
    if (!nav || !sections.length || sections.some((section) => !section)) return;

    const updateActiveLink = () => {
      const readingPosition = nav.getBoundingClientRect().bottom + 16;
      let activeIndex = 0;
      sections.forEach((section, index) => {
        if (section.getBoundingClientRect().top <= readingPosition) activeIndex = index;
      });
      links.forEach((link, index) => {
        const active = index === activeIndex;
        link.classList.toggle('is-active', active);
        if (active) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      });
    };

    let frame = 0;
    const queueUpdate = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        updateActiveLink();
      });
    };
    const syncHeaderHeight = () => {
      document.documentElement.style.setProperty('--nav-h', `${nav.offsetHeight}px`);
      queueUpdate();
    };

    window.addEventListener('scroll', queueUpdate, { passive: true });
    window.addEventListener('resize', syncHeaderHeight);
    if ('ResizeObserver' in window) new ResizeObserver(syncHeaderHeight).observe(nav);
    syncHeaderHeight();
  };

  const setupFooterClearance = () => {
    const footer = document.querySelector('.so-foot');
    if (!footer) return;

    const syncFooterHeight = () => {
      document.documentElement.style.setProperty('--foot-h', `${footer.offsetHeight}px`);
    };

    window.addEventListener('resize', syncFooterHeight);
    if ('ResizeObserver' in window) new ResizeObserver(syncFooterHeight).observe(footer);
    syncFooterHeight();
  };

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(document.documentElement.dataset.theme || initialTheme);

    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      button.addEventListener('click', () => {
        const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        persistTheme(nextTheme);
        applyTheme(nextTheme);
      });
    });
    setupFooterClearance();
    setupSectionNavigation();
    updateGitHubIndicators();
    updateGitHubAccountTotals();
  });
})();
