import "./style.css";
import { projects } from "./projects.js";

const grid = document.querySelector("#project-grid");
const dialog = document.querySelector("#project-dialog");
const dialogContent = document.querySelector("#dialog-content");

const safe = (value = "") => String(value).replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

function card(project) {
  const classes = ["personal", "prototype", "design"];
  const visualClass = classes.includes(project.category) ? project.category : "design";
  return `<article class="project-card">
    <button class="project-open" data-open="${safe(project.id)}" aria-label="View ${safe(project.title)}">
      <div class="project-visual visual-${visualClass}">
        <span class="visual-index">${safe(project.number)} / 03</span>
        <div class="visual-shape"><span>${safe(project.number)}</span></div>
        <span class="visual-label">${safe(project.label)}</span>
        <span class="visual-arrow">↗</span>
      </div>
      <div class="project-info"><div class="project-title-row"><h3>${safe(project.title)}</h3><span class="project-status">${safe(project.status)}</span></div>
      <p>${safe(project.summary)}</p><div class="tag-row">${project.tags.map(tag => `<span>${safe(tag)}</span>`).join("")}</div></div>
    </button>
  </article>`;
}

function render(filter = "all") {
  const shown = projects.filter(p => filter === "all" || p.category === filter);
  grid.innerHTML = shown.map(card).join("");
  document.querySelectorAll(".filter").forEach(button => {
    const active = button.dataset.filter === filter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function openProject(id) {
  const p = projects.find(item => item.id === id);
  if (!p) return;
  dialogContent.innerHTML = `
    <p class="eyebrow">PROJECT / ${safe(p.number)}</p>
    <h2>${safe(p.title)}<span class="period">.</span></h2>
    <p class="dialog-summary">${safe(p.summary)}</p>
    <div class="dialog-rule"></div>
    <div class="dialog-detail"><span>OVERVIEW</span><p>${safe(p.description)}</p></div>
    <div class="dialog-meta">
      <div><span>MY ROLE</span><b>${safe(p.role)}</b></div>
      <div><span>TOOLS / FORMAT</span><b>${safe(p.tools)}</b></div>
      <div><span>STATUS</span><b>${safe(p.status)}</b></div>
    </div>
    <p class="dialog-note">${safe(p.note)}</p>`;
  dialog.showModal();
}

document.addEventListener("click", event => {
  const filter = event.target.closest("[data-filter]");
  if (filter) render(filter.dataset.filter);
  const open = event.target.closest("[data-open]");
  if (open) openProject(open.dataset.open);
});
document.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});
const menuButton = document.querySelector(".menu-toggle");
menuButton.addEventListener("click", () => {
  const nav = document.querySelector(".main-nav");
  const open = nav.classList.toggle("nav-open");
  menuButton.setAttribute("aria-expanded", String(open));
});
document.querySelectorAll(".main-nav a").forEach(link => link.addEventListener("click", () => {
  document.querySelector(".main-nav").classList.remove("nav-open");
  menuButton.setAttribute("aria-expanded", "false");
}));
document.querySelector(".contact-mail").addEventListener("click", () => {});
document.querySelector(".site-footer").querySelectorAll("a").forEach(a => a.addEventListener("click", () => {}));
render();
