/* Shared UI interactions: Mobile drawer, Domain Map graph (AI/Software-first), Expandable Systems grid, Reveals, Email copy */
(() => {
  // 1. Mobile Navigation Drawer
  const menuBtn = document.querySelector("[data-menu-toggle]");
  const drawer = document.querySelector("[data-mobile-drawer]");
  if (menuBtn && drawer) {
    const toggle = (open) => {
      const next = typeof open === "boolean" ? open : !drawer.classList.contains("open");
      drawer.classList.toggle("open", next);
      menuBtn.textContent = next ? "CLOSE" : "MENU";
      menuBtn.setAttribute("aria-expanded", String(next));
    };
    menuBtn.addEventListener("click", () => toggle());
    drawer.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => toggle(false)));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") toggle(false);
    });
  }

  // 2. Scroll Reveal Observer
  const revealEls = document.querySelectorAll(".reveal");
  if (revealEls.length) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    revealEls.forEach((el) => io.observe(el));
  }

  // 3. Copy-Email Helper with Toast
  let toastEl = null;
  let toastTimer = 0;
  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2400);
  }

  document.querySelectorAll("[data-copy-email]").forEach((el) => {
    el.addEventListener("click", async (e) => {
      const email = el.getAttribute("data-copy-email");
      if (!email) return;
      if (el.tagName === "BUTTON") {
        e.preventDefault();
        try {
          await navigator.clipboard.writeText(email);
          showToast(`Copied ${email}`);
        } catch {
          showToast(email);
        }
      }
    });
  });

  // 4. Systems & Algorithms Expandable Toggle (/projects/)
  const expandBtn = document.querySelector("[data-expand-systems]");
  if (expandBtn) {
    const extras = document.querySelectorAll(".system-card[data-extra]");
    let expanded = false;
    expandBtn.addEventListener("click", () => {
      expanded = !expanded;
      extras.forEach((card) => card.classList.toggle("is-hidden", !expanded));
      expandBtn.textContent = expanded
        ? "− SHOW LESS"
        : `+ SHOW ${extras.length} MORE PROJECTS`;
      expandBtn.setAttribute("aria-expanded", String(expanded));
    });
  }

  // 5. Interactive AI / Software Engineering Map (Homepage — Non-core first)
  const mapStage = document.querySelector("[data-map-stage]");
  if (mapStage) {
    const svg = mapStage.querySelector(".map-edges");
    const nodes = Array.from(mapStage.querySelectorAll(".map-node"));
    const readout = document.querySelector("[data-map-readout]");

    const DOMAIN_DATA = {
      ai: {
        label: "AI Engineering",
        edges: ["rag", "cv", "nlp", "quant", "cp"],
        projects: [
          { name: "OptiRAG Semantic Cache", href: "/projects/optirag/" },
          { name: "DeepGeo-Mapper", href: "/projects/deepgeo-mapper/" },
          { name: "NLP Support System", href: "/projects/nlp-support-system/" },
          { name: "Nano-GPT Customizations", href: "https://github.com/Chitti-alt/Nano-GPT-testing" },
        ],
      },
      rag: {
        label: "LLM & RAG Systems",
        edges: ["ai", "nlp", "api", "cv"],
        projects: [
          { name: "OptiRAG (ChromaDB + FastAPI)", href: "/projects/optirag/" },
          { name: "Nano-GPT Customizations", href: "https://github.com/Chitti-alt/Nano-GPT-testing" },
        ],
      },
      cv: {
        label: "Computer Vision",
        edges: ["ai", "rag", "matching", "edge"],
        projects: [
          { name: "DeepGeo-Mapper (SuperPoint + LG)", href: "/projects/deepgeo-mapper/" },
          { name: "Green Aero Propulsion (Incoming)", href: "/experience/" },
          { name: "SUAS IITM Mapping CV", href: "/experience/#suas" },
        ],
      },
      nlp: {
        label: "NLP Pipelines",
        edges: ["ai", "rag", "cp"],
        projects: [
          { name: "NLP Support Ticket Classifier", href: "/projects/nlp-support-system/" },
          { name: "OptiRAG Parsing", href: "/projects/optirag/" },
        ],
      },
      quant: {
        label: "Quantitative Systems",
        edges: ["ai", "cp", "api"],
        projects: [
          { name: "Cointegrated Pairs Pipeline", href: "/projects/pairs-trading-pipeline/" },
          { name: "Pairs Trading Strategy", href: "https://github.com/Chitti-alt/Pairs-trading-strategy" },
          { name: "JPMorgan Quant Research Cert", href: "/experience/#certifications" },
        ],
      },
      matching: {
        label: "Feature Matching",
        edges: ["cv", "edge"],
        projects: [
          { name: "SuperPoint + LightGlue Pipeline", href: "/projects/deepgeo-mapper/" },
          { name: "DP / GraphCut Seam Blending", href: "/projects/deepgeo-mapper/#blending" },
        ],
      },
      edge: {
        label: "Edge & Jetson CV",
        edges: ["cv", "matching", "api"],
        projects: [
          { name: "DeepGeo-Mapper (ROS 2 / Jetson)", href: "/projects/deepgeo-mapper/" },
          { name: "SUAS IITM Software Pipeline", href: "/experience/#suas" },
        ],
      },
      cp: {
        label: "DSA & Competitive Prog",
        edges: ["ai", "nlp", "quant", "db"],
        projects: [
          { name: "Codeforces Specialist (1589)", href: "/experience/#cp" },
          { name: "Huffman Encoding (C++)", href: "https://github.com/Chitti-alt/Huffman-encoding" },
        ],
      },
      api: {
        label: "Backend & REST APIs",
        edges: ["rag", "edge", "quant", "db"],
        projects: [
          { name: "OptiRAG (FastAPI Async)", href: "/projects/optirag/" },
          { name: "Wells Fargo Forage (Java)", href: "https://github.com/Chitti-alt/wells-fargo" },
        ],
      },
      db: {
        label: "Databases & Systems",
        edges: ["cp", "api"],
        projects: [
          { name: "Library Management System (MySQL)", href: "https://github.com/Chitti-alt/Library-Management-System" },
          { name: "ChromaDB Vector Store", href: "/projects/optirag/" },
        ],
      },
    };

    const nodeMap = Object.fromEntries(nodes.map((n) => [n.dataset.node, n]));
    const edgeElements = [];

    function drawEdges() {
      if (!svg) return;
      svg.innerHTML = "";
      edgeElements.length = 0;
      const drawn = new Set();

      Object.entries(DOMAIN_DATA).forEach(([id, info]) => {
        const a = nodeMap[id];
        if (!a) return;
        const ax = parseFloat(a.style.left);
        const ay = parseFloat(a.style.top);
        info.edges.forEach((otherId) => {
          const key = [id, otherId].sort().join("--");
          if (drawn.has(key)) return;
          const b = nodeMap[otherId];
          if (!b) return;
          drawn.add(key);

          const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
          line.setAttribute("x1", `${ax}%`);
          line.setAttribute("y1", `${ay}%`);
          line.setAttribute("x2", b.style.left);
          line.setAttribute("y2", b.style.top);
          line.dataset.a = id;
          line.dataset.b = otherId;
          svg.appendChild(line);
          edgeElements.push(line);
        });
      });
    }

    let pinnedId = null;

    function highlightNode(id) {
      if (!id || !DOMAIN_DATA[id]) {
        nodes.forEach((n) => n.classList.remove("active", "neighbor", "dimmed"));
        edgeElements.forEach((l) => l.classList.remove("highlighted", "dimmed"));
        if (readout) {
          readout.classList.remove("active");
          readout.innerHTML =
            "<span>Hover or click a node to explore connected software, AI, and quantitative work.</span>";
        }
        return;
      }

      const info = DOMAIN_DATA[id];
      const neighbors = new Set(info.edges);

      nodes.forEach((n) => {
        const nid = n.dataset.node;
        n.classList.toggle("active", nid === id);
        n.classList.toggle("neighbor", nid !== id && neighbors.has(nid));
        n.classList.toggle("dimmed", nid !== id && !neighbors.has(nid));
      });

      edgeElements.forEach((line) => {
        const hit = line.dataset.a === id || line.dataset.b === id;
        line.classList.toggle("highlighted", hit);
        line.classList.toggle("dimmed", !hit);
      });

      if (readout) {
        readout.classList.add("active");
        const chips = info.projects
          .map((p) => {
            const isExt = p.href.startsWith("http");
            return `<a class="map-readout-chip" href="${p.href}"${
              isExt ? ' target="_blank" rel="noopener noreferrer"' : ""
            }>${p.name}${isExt ? " ↗" : " →"}</a>`;
          })
          .join("");
        readout.innerHTML = `<span class="map-readout-label">${info.label} →</span>${chips}`;
      }
    }

    nodes.forEach((node) => {
      const id = node.dataset.node;
      node.addEventListener("mouseenter", () => {
        if (!pinnedId) highlightNode(id);
      });
      node.addEventListener("mouseleave", () => {
        if (!pinnedId) highlightNode(null);
      });
      node.addEventListener("focus", () => highlightNode(id));
      node.addEventListener("blur", () => {
        if (!pinnedId) highlightNode(null);
      });
      node.addEventListener("click", () => {
        pinnedId = pinnedId === id ? null : id;
        highlightNode(pinnedId);
      });
    });

    drawEdges();
  }
})();
