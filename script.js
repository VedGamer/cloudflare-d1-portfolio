const defaults = {
  name: "Your Name",
  heroTitle: "Your Name.",
  heroText: "Short bio about your role, focus areas, and what you build.",
  portraitImage: "",
  aboutText: "Write a brief background about yourself here.",
  links: {
    email: "mailto:you@example.com",
    linkedin: "",
    discord: "",
    resume: "",
    itch: ""
  },
  skills: [],
  experience: [],
  certifications: [],
  projects: []
};

let content = structuredClone(defaults);
let activeFilter = "all";
let ownerMode = window.location.pathname.replace(/\/+$/, "") === "/admin";

const ADMIN_TOKEN_KEY = "portfolio_admin_token";

function createDraftProject(type = "personal") {
  return {
    type,
    subtype: "design",
    title: "",
    summary: "",
    role: "Game Designer",
    team: "",
    duration: "",
    engine: "",
    gddUrl: "",
    itchUrl: "",
    imageLabel: "",
    imageSrc: "",
    galleryImages: [],
    status: "ongoing",
    bullets: ["", "", ""],
    details: ""
  };
}

function normalizeSubtype(value) {
  return String(value || "").toLowerCase().startsWith("proto") ? "prototypes" : "design";
}

function getAdminToken(forcePrompt = false) {
  let token = forcePrompt ? "" : sessionStorage.getItem(ADMIN_TOKEN_KEY) || "";
  if (!token) {
    token = (window.prompt("Enter Admin token:") || "").trim();
    if (token) sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  }
  return token;
}

async function adminFetch(url, options = {}, retried = false) {
  const headers = new Headers(options.headers || {});
  const token = sessionStorage.getItem(ADMIN_TOKEN_KEY) || "";
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "same-origin"
  });

  if (response.status === 401 && !retried) {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    const entered = getAdminToken(true);
    if (!entered) return response;
    return adminFetch(url, options, true);
  }

  return response;
}

async function saveContent() {
  normalizeLinks();
  const response = await adminFetch("/admin/api/portfolio", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(content)
  });
  if (!response.ok) throw new Error(await responseMessage(response, "Could not save portfolio."));
}

async function compressUploadFile(file, maxDimension = 1400, quality = 0.82) {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality)
    );
    if (!blob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "upload";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

function render() {
  document.body.classList.toggle("owner-mode", ownerMode);
  document.getElementById("ownerToolbar").hidden = !ownerMode;

  const addProjInline = document.getElementById("addProjectInline");
  const addSkillInline = document.getElementById("addSkillInline");
  if (addProjInline) addProjInline.hidden = !ownerMode;
  if (addSkillInline) addSkillInline.hidden = !ownerMode;

  document.querySelectorAll("[data-field]").forEach((node) => {
    const key = node.dataset.field;
    node.textContent = content[key] || "";
    node.toggleAttribute("contenteditable", ownerMode);
  });

  renderPortrait();
  renderLinkTargets();

  document.getElementById("year").textContent = new Date().getFullYear();
  renderProjects();
  renderCredentialSection("experience", "experienceGrid", "addExpInline", "role", "Role name");
  renderCredentialSection("certifications", "certificationsGrid", "addCertInline", "title", "Certificate / course name");
  renderSkills();
  renderLinkEditor();
}

function renderPortrait() {
  const frame = document.querySelector(".orbit-visual");
  if (!frame) return;

  let img = frame.querySelector("[data-portrait-img]");
  if (!img) {
    img = document.createElement("img");
    img.className = "orbit-portrait";
    img.dataset.portraitImg = "";
    img.alt = "Profile portrait";
    frame.prepend(img);
  }

  if (content.portraitImage) {
    img.src = content.portraitImage;
    img.classList.add("has-image");
    img.onerror = () => {
      img.classList.remove("has-image");
      img.removeAttribute("src");
    };
  } else {
    img.classList.remove("has-image");
    img.removeAttribute("src");
  }

  frame.querySelector(".portrait-uploader")?.remove();
  if (!ownerMode) return;

  const uploader = document.createElement("label");
  uploader.className = "image-uploader portrait-uploader";
  uploader.textContent = "Upload photo";

  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.dataset.imageUpload = "portrait";
  input.hidden = true;

  uploader.appendChild(input);
  frame.appendChild(uploader);
}

function renderProjects() {
  const list = document.getElementById("projectList");
  const projectsSection = document.getElementById("projects");
  const publicProjects = (content.projects || []).filter(isPublicProject);
  const sourceProjects = ownerMode ? (content.projects || []) : publicProjects;
  const visibleProjects = sourceProjects.filter((project) => {
    if (activeFilter === "all") return true;
    if (activeFilter === "professional" || activeFilter === "personal") {
      return project.type === activeFilter;
    }
    return normalizeSubtype(project.subtype) === activeFilter;
  });
  const projectsNavLink = document.querySelector('nav a[href="#projects"]');

  projectsSection.hidden = !ownerMode && publicProjects.length === 0;
  if (projectsNavLink) {
    projectsNavLink.hidden = !ownerMode && publicProjects.length === 0;
  }
  list.innerHTML = "";

  visibleProjects.forEach((project) => {
    const sourceIndex = content.projects.indexOf(project);
    const card = document.createElement("article");
    card.className = `project-card ${isPublicProject(project) ? "" : "draft-card"}`;
    card.innerHTML = ownerMode ? editableProject(project, sourceIndex) : publicProject(project, sourceIndex);
    list.appendChild(card);
  });
}

function publicProject(project, index) {
  const isPrototype = normalizeSubtype(project.subtype) === "prototypes";
  const subtypeText = isPrototype ? "prototypes" : "design";
  const typeText = project.type === "professional" ? "professional" : "personal";
  const bullets = (project.bullets || []).map((b) => String(b || "").trim()).filter(Boolean);

  const secondaryButton = isPrototype
    ? hasValidHref(project.itchUrl)
      ? `<a class="button project-action-btn" href="${escapeAttr(normalizedLink("itch", project.itchUrl))}" target="_blank" rel="noopener noreferrer">Play on itch.io</a>`
      : ""
    : hasValidHref(project.gddUrl)
      ? `<a class="button project-action-btn" href="${escapeAttr(project.gddUrl)}" target="_blank" rel="noopener noreferrer">View GDD</a>`
      : "";

  const bulletHtml = bullets.length
    ? `<ul class="project-card-bullets">${bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
    : "";

  return `
    <div class="project-body">
      <div class="project-main-content">
        <div>
          <div class="project-kicker">
            ${statusBadge(project.status)}
            <p class="eyebrow accent project-tags">${escapeHtml(typeText)} · ${escapeHtml(subtypeText)}</p>
          </div>
          <h3 class="project-title">${escapeHtml(project.title)}</h3>
          <p class="hero-text project-summary-text">${escapeHtml(project.summary)}</p>
          ${bulletHtml}
        </div>
        <div class="project-card-actions">
          <button class="button read-more project-action-btn" type="button" data-project="${index}">Read More</button>
          ${secondaryButton}
        </div>
      </div>
      <dl class="meta-grid">
        ${meta("Role", project.role)}
        ${meta("Team", project.team)}
        ${meta("Duration", project.duration)}
        ${meta("Engine", project.engine)}
      </dl>
    </div>
    <div class="media mockup-frame">${renderProjectMedia(project)}</div>
  `;
}

function editableProject(project, index) {
  const isPrototype = normalizeSubtype(project.subtype) === "prototypes";
  const resourceInput = isPrototype
    ? `<input class="inline-input" value="${escapeAttr(project.itchUrl || "")}" data-project-field="${index}:itchUrl" placeholder="itch.io link (e.g. https://yourname.itch.io/game)" style="margin: 8px 0;" />`
    : `<input class="inline-input" value="${escapeAttr(project.gddUrl || "")}" data-project-field="${index}:gddUrl" placeholder="GDD Document URL (optional)" style="margin: 8px 0;" />`;

  const uploadControls = isPrototype
    ? ""
    : `<label class="gdd-upload-btn">
        Upload GDD
        <input type="file" accept=".pdf,.doc,.docx,application/pdf" data-gdd-upload="${index}" />
      </label>
      <span class="gallery-admin-count" style="position:static;">${escapeHtml(project.gddUrl || "No GDD uploaded")}</span>`;

  return `
    <div class="project-body">
      <div>
        <div class="project-edit-row">
          <select class="inline-input compact-input" data-project-field="${index}:type">
            ${["professional", "personal"].map((type) => `<option value="${type}" ${project.type === type ? "selected" : ""}>${type}</option>`).join("")}
          </select>
          <select class="inline-input compact-input" data-project-field="${index}:subtype">
            <option value="design" ${!isPrototype ? "selected" : ""}>design</option>
            <option value="prototypes" ${isPrototype ? "selected" : ""}>prototypes</option>
          </select>
          ${statusToggle(project.status, index)}
        </div>
        <input class="inline-title" value="${escapeAttr(project.title)}" data-project-field="${index}:title" placeholder="Project title" />
        <textarea class="inline-text" data-project-field="${index}:summary" placeholder="Short project summary">${escapeHtml(project.summary)}</textarea>
        ${resourceInput}
        <div class="inline-list">
          ${[0, 1, 2].map((itemIndex) => `<input class="inline-input" value="${escapeAttr((project.bullets || [])[itemIndex] || "")}" data-project-bullet="${index}:${itemIndex}" placeholder="Design outcome bullet" />`).join("")}
        </div>
        <textarea class="inline-text" data-project-field="${index}:details" placeholder="Read more details">${escapeHtml(project.details)}</textarea>
        <div class="project-admin-actions">
          <button class="button danger remove-project" type="button" data-remove-project="${index}">Remove</button>
          ${uploadControls}
        </div>
        ${isPublicProject(project) ? "" : `<span class="draft-label">Hidden from viewers until title, summary, and details are filled.</span>`}
      </div>
      <dl class="meta-grid editable-meta">
        ${editableMeta("Role", project.role, index, "role")}
        ${editableMeta("Team", project.team, index, "team")}
        ${editableMeta("Duration", project.duration, index, "duration")}
        ${editableMeta("Engine", project.engine, index, "engine")}
      </dl>
    </div>
    <div class="media mockup-frame">
      ${renderProjectMedia(project)}
      <label class="image-uploader">Cover image <input type="file" accept="image/*" data-image-upload="project:${index}" /></label>
      <label class="gallery-uploader">Add gallery photos <input type="file" accept="image/*" multiple data-gallery-upload="${index}" /></label>
      <input class="inline-input center-input" value="${escapeAttr(project.imageLabel || "")}" data-project-field="${index}:imageLabel" placeholder="Image label or file note" />
      <small class="gallery-admin-count">${(project.galleryImages || []).length} gallery image(s)</small>
    </div>
  `;
}

function renderCredentialSection(key, gridId, addBtnId, nameField, namePlaceholder) {
  const section = document.getElementById(key);
  const grid = document.getElementById(gridId);
  const addBtn = document.getElementById(addBtnId);
  const navLink = document.querySelector(`nav a[href="#${key}"]`);
  if (!section || !grid) return;

  if (addBtn) addBtn.hidden = !ownerMode;

  const items = content[key] || [];
  const hasVisible = items.some((item) => String(item[nameField] || "").trim().length > 0);
  section.hidden = !ownerMode && !hasVisible;
  if (navLink) navLink.hidden = !ownerMode && !hasVisible;

  grid.innerHTML = items.map((item, index) => {
    const titleText = String(item[nameField] || "").trim();
    if (ownerMode) {
      return `
        <article class="credential-card credential-edit-card">
          <div class="credential-body">
            <div class="credential-main">
              <input class="inline-input" value="${escapeAttr(titleText)}" data-cred-field="${key}:${index}:${nameField}" placeholder="${escapeAttr(namePlaceholder)}" />
              <input class="inline-input" value="${escapeAttr(item.timeline || "")}" data-cred-field="${key}:${index}:timeline" placeholder="Timeline (e.g. Jun 2026 – Aug 2026)" />
              <input class="inline-input" value="${escapeAttr(item.organization || "")}" data-cred-field="${key}:${index}:organization" placeholder="Organization" />
              <textarea class="inline-text credential-summary-input" data-cred-field="${key}:${index}:summary" placeholder="Short summary (optional)">${escapeHtml(item.summary || "")}</textarea>
              <input class="inline-input" value="${escapeAttr(item.certificateUrl || "")}" data-cred-field="${key}:${index}:certificateUrl" placeholder="Certificate image/file URL (or upload below)" />
              <div class="credential-admin-actions">
                <label class="gdd-upload-btn">
                  Upload Certificate
                  <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*" data-cred-upload="${key}:${index}" />
                </label>
                <button class="button danger button-compact" type="button" data-remove-cred="${key}:${index}">Remove</button>
              </div>
            </div>
          </div>
          <div class="credential-media">
            ${renderCredentialMedia(item, titleText)}
          </div>
        </article>
      `;
    }

    if (!titleText) return "";
    const summaryHtml = String(item.summary || "").trim()
      ? `<p class="credential-summary">${escapeHtml(item.summary)}</p>`
      : "";

    return `
      <article class="credential-card">
        <div class="credential-body">
          <div class="credential-main">
            <span class="credential-timeline">${escapeHtml(item.timeline || "")}</span>
            <h3>${escapeHtml(titleText)}</h3>
            <span class="credential-org">${escapeHtml(item.organization || "")}</span>
            ${summaryHtml}
          </div>
        </div>
        <div class="credential-media">
          ${renderCredentialMedia(item, titleText)}
        </div>
      </article>
    `;
  }).join("");
}

function renderCredentialMedia(item, titleText) {
  const url = String(item.certificateUrl || "").trim();
  const isPdf = /\.pdf(\?|#|$)/i.test(url);
  if (hasValidHref(url) && !isPdf) {
    return `<img src="${escapeAttr(url)}" alt="${escapeAttr(titleText || "Certificate")} preview" loading="lazy" />`;
  }
  if (hasValidHref(url) && isPdf) {
    return `<a class="credential-pdf-preview" href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">PDF Certificate Uploaded ↗</a>`;
  }
  const fallback = String(item.certificateLabel || "").trim() || "Certificate not available";
  return `<span class="credential-placeholder">${escapeHtml(fallback)}</span>`;
}

function renderProjectMedia(project) {
  const label = escapeHtml(project.imageLabel || "PROJECT IMAGE");
  if (project.imageSrc) {
    return `<img src="${escapeAttr(project.imageSrc)}" alt="${escapeAttr(project.title || "Project image")}" data-fallback-label="${label}" onerror="this.replaceWith(Object.assign(document.createElement('span'), { textContent: this.dataset.fallbackLabel }))" />`;
  }
  return `<span>${label}</span>`;
}

function statusBadge(status = "ongoing") {
  const safeStatus = status === "completed" ? "completed" : "ongoing";
  const label = safeStatus === "completed" ? "Completed" : "Ongoing";
  return `<span class="status-badge ${safeStatus}">${label}</span>`;
}

function statusToggle(status = "ongoing", index) {
  const checked = status === "completed" ? "checked" : "";
  return `
    <label class="status-toggle">
      <input type="checkbox" data-project-status="${index}" ${checked} />
      <span></span>
      <strong>${status === "completed" ? "Completed" : "Ongoing"}</strong>
    </label>
  `;
}

function editableMeta(label, value, index, field) {
  return `<div><dt>${label}</dt><dd><input class="inline-input" value="${escapeAttr(value)}" data-project-field="${index}:${field}" placeholder="${label}" /></dd></div>`;
}

function isPublicProject(project) {
  return ["title", "summary", "details"].every((field) => String(project[field] || "").trim().length > 0);
}

function renderSkills() {
  const grid = document.getElementById("skillsGrid");
  if (!grid) return;
  grid.innerHTML = (content.skills || []).map((skill, index) => {
    if (ownerMode) {
      return `<article class="skill-card skill-edit-card">
        <span class="skill-index">0${index + 1}</span>
        <input class="inline-input skill-name-input" value="${escapeAttr(skill.name || "")}" data-skill-field="${index}:name" placeholder="Skill or tool" />
        <input class="inline-input skill-level-input" value="${escapeAttr(skill.level || "")}" data-skill-field="${index}:level" placeholder="Proficiency (e.g. Beginner, Intermediate)" />
        <button class="button danger remove-skill" type="button" data-remove-skill="${index}">Remove</button>
      </article>`;
    }
    if (!skill.name) return "";
    return `<article class="skill-card"><h3>${escapeHtml(skill.name)}</h3><span class="skill-level">${escapeHtml(skill.level)}</span></article>`;
  }).join("");
}

function renderLinkEditor() {
  document.querySelector(".link-editor")?.remove();
  if (!ownerMode) return;

  const contact = document.getElementById("contact");
  const editor = document.createElement("div");
  editor.className = "link-editor";
  editor.innerHTML = `
    <label>Email link <input class="inline-input" data-link-input="email" value="${escapeAttr(content.links.email)}" /></label>
    <label>LinkedIn URL <input class="inline-input" data-link-input="linkedin" value="${escapeAttr(content.links.linkedin)}" /></label>
    <label>Discord Tag <input class="inline-input" data-link-input="discord" value="${escapeAttr(content.links.discord || "")}" /></label>
    <label>CV File (PDF/DOC)
      <div class="cv-upload-row">
        <label class="image-uploader cv-upload-label">
          Upload CV <input type="file" accept=".pdf,.doc,.docx,application/pdf" data-cv-upload />
        </label>
        <span class="gallery-admin-count" style="position:static;">${escapeHtml(content.links.resume || "No CV uploaded")}</span>
      </div>
    </label>
    <label>itch.io URL <input class="inline-input" data-link-input="itch" value="${escapeAttr(content.links.itch || "")}" /></label>
  `;
  contact.appendChild(editor);
}

function meta(label, value) {
  return `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value || "")}</dd></div>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}

document.addEventListener("input", (event) => {
  if (!ownerMode) return;
  const target = event.target;

  if (target.matches("[data-field]")) {
    content[target.dataset.field] = target.textContent.trim();
  }

  if (target.matches("[data-link-input]")) {
    content.links[target.dataset.linkInput] = target.value.trim();
    renderLinkTargets();
  }

  if (target.matches("[data-skill-field]")) {
    const [index, field] = target.dataset.skillField.split(":");
    content.skills[Number(index)][field] = target.value;
  }

  if (target.matches("[data-cred-field]")) {
    const [key, index, field] = target.dataset.credField.split(":");
    content[key][Number(index)][field] = target.value;
  }

  if (target.matches("[data-project-field]")) {
    const [index, field] = target.dataset.projectField.split(":");
    content.projects[Number(index)][field] = target.value;
  }

  if (target.matches("[data-project-bullet]")) {
    const [index, bulletIndex] = target.dataset.projectBullet.split(":").map(Number);
    content.projects[index].bullets[bulletIndex] = target.value;
  }
});

document.addEventListener("change", (event) => {
  const target = event.target;
  if (ownerMode && target.matches('[data-project-field$=":subtype"]')) {
    renderProjects();
    return;
  }

  if (ownerMode && target.matches("[data-project-status]")) {
    const index = Number(target.dataset.projectStatus);
    content.projects[index].status = target.checked ? "completed" : "ongoing";
    const label = target.closest(".status-toggle")?.querySelector("strong");
    if (label) {
      label.textContent = target.checked ? "Completed" : "Ongoing";
    }
    return;
  }

  if (ownerMode && target.matches("[data-cred-upload]") && target.files?.[0]) {
    const [key, indexStr] = target.dataset.credUpload.split(":");
    const index = Number(indexStr);
    (async () => {
      setOwnerStatus("Uploading certificate...");
      const rawFile = target.files[0];
      const file = await compressUploadFile(rawFile, 1400, 0.82);
      const formData = new FormData();
      formData.append("file", file);
      const response = await adminFetch("/admin/api/upload", { method: "POST", body: formData });
      if (!response.ok) throw new Error(await responseMessage(response, "Certificate upload failed."));
      const { url } = await response.json();
      content[key][index].certificateUrl = url;
      await saveContent();
      render();
      setOwnerStatus("Certificate uploaded and saved.");
    })().catch((error) => setOwnerStatus(error.message));
    return;
  }

  if (ownerMode && target.matches("[data-gdd-upload]") && target.files?.[0]) {
    const projectIndex = Number(target.dataset.gddUpload);
    (async () => {
      setOwnerStatus("Uploading GDD...");
      const formData = new FormData();
      formData.append("file", target.files[0]);
      const response = await adminFetch("/admin/api/upload", { method: "POST", body: formData });
      if (!response.ok) throw new Error(await responseMessage(response, "GDD upload failed."));
      const { url } = await response.json();
      content.projects[projectIndex].gddUrl = url;
      await saveContent();
      render();
      setOwnerStatus("GDD uploaded and saved.");
    })().catch((error) => setOwnerStatus(error.message));
    return;
  }

  if (ownerMode && target.matches("[data-cv-upload]") && target.files?.[0]) {
    (async () => {
      setOwnerStatus("Uploading CV...");
      const formData = new FormData();
      formData.append("file", target.files[0]);
      const response = await adminFetch("/admin/api/upload", { method: "POST", body: formData });
      if (!response.ok) throw new Error(await responseMessage(response, "CV upload failed."));
      const { url } = await response.json();
      content.links.resume = url;
      renderLinkTargets();
      await saveContent();
      render();
      setOwnerStatus("CV uploaded and saved.");
    })().catch((error) => setOwnerStatus(error.message));
    return;
  }

  if (ownerMode && target.matches("[data-image-upload]") && target.files?.[0]) {
    const upload = async () => {
      const targetId = target.dataset.imageUpload;
      setOwnerStatus("Compressing & uploading image...");
      const file = await compressUploadFile(
        target.files[0],
        targetId === "portrait" ? 900 : 1400,
        targetId === "portrait" ? 0.84 : 0.8
      );
      const formData = new FormData();
      formData.append("file", file);
      const response = await adminFetch("/admin/api/upload", { method: "POST", body: formData });
      if (!response.ok) throw new Error(await responseMessage(response, "Image upload failed."));
      const { url } = await response.json();
      if (targetId === "portrait") content.portraitImage = url;
      else content.projects[Number(targetId.split(":")[1])].imageSrc = url;
      await saveContent();
      render();
      setOwnerStatus("Image uploaded and saved online.");
    };
    upload().catch((error) => setOwnerStatus(error.message));
    return;
  }

  if (ownerMode && target.matches("[data-gallery-upload]") && target.files?.length) {
    const projectIndex = Number(target.dataset.galleryUpload);
    const files = [...target.files];
    (async () => {
      const uploaded = [];
      for (const rawFile of files) {
        setOwnerStatus(`Compressing & uploading ${rawFile.name}…`);
        const file = await compressUploadFile(rawFile, 1400, 0.8);
        const formData = new FormData();
        formData.append("file", file);
        const response = await adminFetch("/admin/api/upload", { method: "POST", body: formData });
        if (!response.ok) throw new Error(await responseMessage(response, `Could not upload ${rawFile.name}.`));
        const result = await response.json();
        if (result.url) uploaded.push(result.url);
      }
      const project = content.projects[projectIndex];
      project.galleryImages = [...(project.galleryImages || []), ...uploaded];
      await saveContent();
      render();
      setOwnerStatus(`${uploaded.length} gallery image(s) uploaded and saved.`);
    })().catch((error) => setOwnerStatus(error.message));
  }
});

function hasValidHref(url) {
  const value = String(url || "").trim();
  return Boolean(value) && value !== "#" && /^(https?:\/\/|mailto:|\/api\/files\/|\.{0,2}\/)/i.test(value);
}

function renderLinkTargets() {
  document.querySelectorAll("[data-link]").forEach((node) => {
    const key = node.dataset.link;
    const href = normalizedLink(key, content.links[key]);
    node.href = href;
    if (key === "resume") {
      const valid = hasValidHref(href);
      node.style.pointerEvents = valid ? "" : "none";
      node.setAttribute("aria-disabled", valid ? "false" : "true");
    }
  });
}

function syncEditableText() {
  document.querySelectorAll("[data-field]").forEach((node) => {
    content[node.dataset.field] = node.textContent.trim();
  });
}

function normalizeLinks() {
  Object.keys(content.links).forEach((key) => {
    if (key !== "discord") {
      content.links[key] = normalizedLink(key, content.links[key]);
    }
  });
  (content.projects || []).forEach((project) => {
    if (project.itchUrl) {
      project.itchUrl = normalizedLink("itch", project.itchUrl);
    }
  });
}

function normalizedLink(key, value) {
  const link = String(value || "").trim();
  if (!link || link === "#") return "#";
  if (/^(https?:|mailto:|tel:)/i.test(link)) return link;
  if (/^(\.{0,2}\/)/.test(link)) return link;
  if (key === "email" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(link)) return `mailto:${link}`;
  if (key === "discord" && !/^https?:/i.test(link)) return "#";
  return `https://${link}`;
}

function addProjectDraft() {
  const nextType = activeFilter === "professional" || activeFilter === "personal" ? activeFilter : "personal";
  const nextSubtype = activeFilter === "prototypes" ? "prototypes" : "design";
  const draft = createDraftProject(nextType);
  draft.subtype = nextSubtype;
  content.projects.push(draft);
  render();
}

function addSkillDraft() {
  content.skills.push({ name: "", level: "" });
  renderSkills();
}

document.addEventListener("click", (event) => {
  const readMore = event.target.closest(".read-more");
  if (readMore) {
    const idx = Number(readMore.dataset.project);
    if (Number.isInteger(idx) && content.projects[idx]) {
      openProject(content.projects[idx]);
    }
  }

  const removeSkill = event.target.closest("[data-remove-skill]");
  if (removeSkill) {
    content.skills.splice(Number(removeSkill.dataset.removeSkill), 1);
    renderSkills();
  }
  if (event.target.closest("#addSkillInline")) {
    addSkillDraft();
  }

  if (event.target.closest("#addExpInline")) {
    content.experience = content.experience || [];
    content.experience.push({ role: "", timeline: "", organization: "", summary: "", certificateUrl: "" });
    renderCredentialSection("experience", "experienceGrid", "addExpInline", "role", "Role name");
  }

  if (event.target.closest("#addCertInline")) {
    content.certifications = content.certifications || [];
    content.certifications.push({ title: "", timeline: "", organization: "", summary: "", certificateUrl: "" });
    renderCredentialSection("certifications", "certificationsGrid", "addCertInline", "title", "Certificate / course name");
  }

  const removeCred = event.target.closest("[data-remove-cred]");
  if (removeCred) {
    const [key, index] = removeCred.dataset.removeCred.split(":");
    content[key].splice(Number(index), 1);
    render();
  }

  const removeButton = event.target.closest("[data-remove-project]");
  if (removeButton) {
    content.projects.splice(Number(removeButton.dataset.remove-project), 1);
    render();
  }

  const emailBtn = event.target.closest('[data-link="email"]');
  if (emailBtn && !ownerMode) {
    const rawEmail = String(content.links.email || "").trim().replace(/^mailto:/i, "");
    if (rawEmail) {
      navigator.clipboard?.writeText(rawEmail).catch(() => {});
      const original = emailBtn.innerHTML;
      emailBtn.innerHTML = `Copied: ${escapeHtml(rawEmail)} <span>✓</span>`;
      setTimeout(() => { emailBtn.innerHTML = original; }, 1800);
    }
  }

  const discordBtn = event.target.closest('[data-link="discord"]');
  if (discordBtn) {
    const rawDiscord = String(content.links.discord || "").trim();
    if (rawDiscord && !/^https?:/i.test(rawDiscord)) {
      event.preventDefault();
      navigator.clipboard?.writeText(rawDiscord).then(() => {
        const original = discordBtn.innerHTML;
        discordBtn.innerHTML = `Copied: ${escapeHtml(rawDiscord)} <span>✓</span>`;
        setTimeout(() => { discordBtn.innerHTML = original; }, 1800);
      }).catch(() => {
        alert(`Discord: ${rawDiscord}`);
      });
    }
  }
});

let currentGallery = [];
let currentGalleryIndex = 0;

function renderDialogGallery() {
  const gallery = document.getElementById("dialogGallery");
  if (!currentGallery.length) {
    gallery.hidden = true;
    return;
  }
  gallery.hidden = false;
  const galleryImg = document.getElementById("galleryImage");
  galleryImg.onerror = () => {
    galleryImg.removeAttribute("src");
    galleryImg.alt = "Image unavailable — upload via Admin";
  };
  galleryImg.src = currentGallery[currentGalleryIndex];
  document.getElementById("galleryCount").textContent = `${currentGalleryIndex + 1} / ${currentGallery.length}`;
  document.getElementById("galleryPrev").disabled = currentGallery.length < 2;
  document.getElementById("galleryNext").disabled = currentGallery.length < 2;
}

function openProject(project) {
  if (!project) return;
  const dialog = document.getElementById("projectDialog");
  const subtypeLabel = normalizeSubtype(project.subtype) === "prototypes" ? "prototypes" : "design";
  document.getElementById("dialogType").textContent = `${project.type} · ${subtypeLabel}`;
  document.getElementById("dialogTitle").textContent = project.title;
  document.getElementById("dialogBody").textContent = project.details;
  const rawSlides = [project.imageSrc, ...(project.galleryImages || [])].filter(Boolean);
  currentGallery = rawSlides.filter((src, idx) => rawSlides.indexOf(src) === idx);
  currentGalleryIndex = 0;
  renderDialogGallery();

  const bulletContainer = document.getElementById("dialogBullets");
  if (bulletContainer) {
    const activeBullets = (project.bullets || []).filter(Boolean);
    if (activeBullets.length > 0) {
      bulletContainer.innerHTML = activeBullets.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
      bulletContainer.hidden = false;
    } else {
      bulletContainer.innerHTML = "";
      bulletContainer.hidden = true;
    }
  }

  document.getElementById("dialogMeta").innerHTML = [
    meta("Status", project.status === "completed" ? "Completed" : "Ongoing"),
    meta("Role", project.role),
    meta("Team", project.team),
    meta("Duration", project.duration),
    meta("Engine", project.engine)
  ].join("");
  dialog.showModal();
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    activeFilter = tab.dataset.filter;
    document.querySelectorAll(".tab").forEach((item) => item.classList.toggle("active", item === tab));
    renderProjects();
  });
});

document.getElementById("closeDialog").addEventListener("click", () => {
  document.getElementById("projectDialog").close();
});
document.getElementById("galleryPrev").addEventListener("click", () => {
  if (!currentGallery.length) return;
  currentGalleryIndex = (currentGalleryIndex - 1 + currentGallery.length) % currentGallery.length;
  renderDialogGallery();
});
document.getElementById("galleryNext").addEventListener("click", () => {
  if (!currentGallery.length) return;
  currentGalleryIndex = (currentGalleryIndex + 1) % currentGallery.length;
  renderDialogGallery();
});

document.getElementById("saveInline").addEventListener("click", async () => {
  syncEditableText();
  try {
    setOwnerStatus("Saving...");
    await saveContent();
    render();
    setOwnerStatus("Saved online.");
  } catch (error) {
    setOwnerStatus(error.message);
  }
});

document.getElementById("exitOwner").addEventListener("click", async () => {
  syncEditableText();
  const button = document.getElementById("exitOwner");
  button.disabled = true;
  button.textContent = "Exiting…";
  try {
    await saveContent();
  } catch (error) {
    console.warn("Portfolio changes could not be saved before exit:", error);
  } finally {
    await fetch("/admin/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    window.location.assign("/");
  }
});

document.getElementById("addProjectInline")?.addEventListener("click", addProjectDraft);

document.getElementById("resetData").addEventListener("click", () => {
  content = structuredClone(defaults);
  saveContent().then(render).catch((error) => setOwnerStatus(error.message));
});

function setOwnerStatus(message) {
  const node = document.getElementById("ownerStatus");
  if (node) node.textContent = message;
}

async function responseMessage(response, fallback) {
  try {
    const result = await response.json();
    return result.error || fallback;
  } catch {
    return fallback;
  }
}

fetch("/api/portfolio")
  .then(async (response) => {
    if (!response.ok) throw new Error(await responseMessage(response, "Portfolio data could not be loaded."));
    return response.json();
  })
  .then((saved) => {
    if (saved && typeof saved === "object") {
      const base = structuredClone(defaults);
      content = {
        ...base,
        ...saved,
        links: { ...base.links, ...(saved.links || {}) },
        skills: Array.isArray(saved.skills) ? saved.skills : base.skills,
        experience: Array.isArray(saved.experience) ? saved.experience : base.experience,
        certifications: Array.isArray(saved.certifications) ? saved.certifications : base.certifications,
        projects: Array.isArray(saved.projects) ? saved.projects : base.projects
      };
    }
    render();
  })
  .catch((error) => {
    if (ownerMode) setOwnerStatus(error.message);
  });
render();