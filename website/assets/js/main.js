// Site-wide settings: update these two values before publishing.
const SITE_CONFIG = {
  supportEmail: "yagneshvakharia@protonmail.com",
  chromeStoreUrl: "https://chromewebstore.google.com/detail/reachin/nacijapnefpmnkpooemppnkejcobdhhl",
};

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-store-link]").forEach((a) => {
    a.href = SITE_CONFIG.chromeStoreUrl;
  });

  document.querySelectorAll("[data-support-email]").forEach((el) => {
    el.href = `mailto:${SITE_CONFIG.supportEmail}?subject=${encodeURIComponent("ReachIn support")}`;
    if (el.hasAttribute("data-show-email")) el.textContent = SITE_CONFIG.supportEmail;
  });

  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = new Date().getFullYear();
  });

  initClock();
  initToc();
  initLog();
  initReveal();
});

/* Local clock in the system bar */
function initClock() {
  const clocks = document.querySelectorAll("[data-clock]");
  if (!clocks.length) return;
  const pad = (n) => String(n).padStart(2, "0");
  const tick = () => {
    const d = new Date();
    const t = `LOCAL ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    clocks.forEach((el) => (el.textContent = t));
  };
  tick();
  setInterval(tick, 1000);
}

/* Build a numbered table of contents from the document's h2 headings */
function initToc() {
  const toc = document.querySelector("[data-toc]");
  const source = document.querySelector("[data-toc-source]");
  if (!toc || !source) return;

  const headings = [...source.querySelectorAll("h2")];
  if (!headings.length) return;

  const list = document.createElement("ol");
  const links = headings.map((h, i) => {
    if (!h.id) {
      h.id = h.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    }
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = `#${h.id}`;
    const num = document.createElement("span");
    num.textContent = `§${String(i + 1).padStart(2, "0")}`;
    const label = document.createElement("span");
    label.textContent = h.textContent.trim();
    a.append(num, label);
    li.append(a);
    list.append(li);
    return a;
  });
  toc.append(list);
  toc.hidden = false;

  if (!("IntersectionObserver" in window)) return;
  const setActive = (id) => links.forEach((a) => a.classList.toggle("active", a.hash === `#${id}`));
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setActive(entry.target.id);
      });
    },
    { rootMargin: "-20% 0px -70% 0px" }
  );
  headings.forEach((h) => observer.observe(h));
}

/* Hero process log: reveal lines one by one, then loop */
function initLog() {
  const log = document.querySelector("[data-log]");
  if (!log || reduceMotion) return;

  const lines = [...log.querySelectorAll("li")];
  let i = 0;
  let timer;
  log.classList.add("is-live");

  const step = () => {
    if (i < lines.length) {
      lines[i].classList.add("on");
      i += 1;
      timer = setTimeout(step, i === 1 ? 900 : 520 + Math.random() * 380);
    } else {
      timer = setTimeout(() => {
        lines.forEach((l) => l.classList.remove("on"));
        i = 0;
        timer = setTimeout(step, 450);
      }, 3200);
    }
  };

  // Only run while visible
  if ("IntersectionObserver" in window) {
    let running = false;
    new IntersectionObserver((entries) => {
      const visible = entries[0].isIntersecting;
      if (visible && !running) {
        running = true;
        step();
      } else if (!visible && running) {
        running = false;
        clearTimeout(timer);
      }
    }).observe(log);
  } else {
    step();
  }
}

/* Scroll reveal with per-group stagger */
function initReveal() {
  const items = document.querySelectorAll(".reveal");
  items.forEach((el) => {
    const siblings = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
    el.style.setProperty("--d", Math.max(0, siblings.indexOf(el)));
  });

  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("visible"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  items.forEach((el) => observer.observe(el));
}
