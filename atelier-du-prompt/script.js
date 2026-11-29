/* ==========================================================================
   L'atelier du prompt — logique de l'application
   Tout se passe en local : aucune donnée n'est envoyée sur le réseau.
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "atelierDuPromptState";
  const TOTAL_STEPS = 5;

  /* ------------------------------------------------------------------ */
  /* État de l'application                                              */
  /* ------------------------------------------------------------------ */

  const defaultState = {
    currentStep: 1,
    maxStepReached: 1,
    situation: null,
    missingChecks: {},
    missingVerified: false,
    fields: {
      role: "",
      contexte: "",
      tache: "",
      contraintes: "",
      format: ""
    },
    finalPrompt: "",
    finalPromptGenerated: false,
    techniqueAnswers: ["", "", ""],
    techniquesVerified: false,
    challengeSelected: null,
    challengeAnswers: { "1": "", "2": "", "3": "" },
    pisteVisible: false,
    iterationAnswer: "",
    iterationChecks: [false, false, false],
    iterationPisteVisible: false,
    checklist: {}
  };

  let state = loadState();

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredCloneState(defaultState);
      const parsed = JSON.parse(raw);
      return Object.assign(structuredCloneState(defaultState), parsed, {
        fields: Object.assign({}, defaultState.fields, parsed.fields),
        challengeAnswers: Object.assign({}, defaultState.challengeAnswers, parsed.challengeAnswers),
        missingChecks: Object.assign({}, defaultState.missingChecks, parsed.missingChecks),
        checklist: Object.assign({}, defaultState.checklist, parsed.checklist),
        techniqueAnswers: Array.isArray(parsed.techniqueAnswers) ? parsed.techniqueAnswers : defaultState.techniqueAnswers.slice(),
        iterationChecks: Array.isArray(parsed.iterationChecks) ? parsed.iterationChecks : defaultState.iterationChecks.slice()
      });
    } catch (err) {
      return structuredCloneState(defaultState);
    }
  }

  function structuredCloneState(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      // Le stockage local peut être indisponible : l'atelier reste utilisable.
    }
  }

  /* ------------------------------------------------------------------ */
  /* Références DOM                                                     */
  /* ------------------------------------------------------------------ */

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  // Boîte de dialogue de confirmation maison : plus fiable que window.confirm()
  // (que certains contextes embarqués bloquent silencieusement) et mieux intégrée
  // visuellement. Retourne une promesse résolue à true (confirmé) ou false (annulé).
  function showConfirm(message, options) {
    options = options || {};
    return new Promise((resolve) => {
      const overlay = $("#modal-overlay");
      const msgEl = $("#modal-message");
      const confirmBtn = $("#modal-confirm");
      const cancelBtn = $("#modal-cancel");
      msgEl.textContent = message;
      confirmBtn.textContent = options.confirmLabel || "Confirmer";
      cancelBtn.textContent = options.cancelLabel || "Annuler";
      overlay.hidden = false;
      const previouslyFocused = document.activeElement;
      confirmBtn.focus();

      function cleanup(result) {
        overlay.hidden = true;
        confirmBtn.removeEventListener("click", onConfirm);
        cancelBtn.removeEventListener("click", onCancel);
        overlay.removeEventListener("click", onOverlayClick);
        document.removeEventListener("keydown", onKeydown);
        if (previouslyFocused && typeof previouslyFocused.focus === "function") previouslyFocused.focus();
        resolve(result);
      }
      function onConfirm() { cleanup(true); }
      function onCancel() { cleanup(false); }
      function onOverlayClick(e) { if (e.target === overlay) cleanup(false); }
      function onKeydown(e) { if (e.key === "Escape") cleanup(false); }

      confirmBtn.addEventListener("click", onConfirm);
      cancelBtn.addEventListener("click", onCancel);
      overlay.addEventListener("click", onOverlayClick);
      document.addEventListener("keydown", onKeydown);
    });
  }

  // Navigation au clavier (flèches) pour les groupes de boutons role="radiogroup".
  function enableRadiogroupArrowKeys(container) {
    const items = $$('[role="radio"]', container);
    items.forEach((item, index) => {
      item.addEventListener("keydown", (e) => {
        if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) return;
        e.preventDefault();
        const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
        const nextIndex = (index + delta + items.length) % items.length;
        items[nextIndex].focus();
      });
    });
  }

  const steps = $$(".step");
  const stepperButtons = $$(".stepper__button");
  const progressFill = $("#progress-fill");
  const bottomNavStatus = $("#bottom-nav-status");
  const btnPrev = $("#btn-prev");
  const btnNext = $("#btn-next");

  /* ------------------------------------------------------------------ */
  /* Navigation entre étapes                                            */
  /* ------------------------------------------------------------------ */

  function goToStep(stepNumber, options) {
    options = options || {};
    stepNumber = Math.min(Math.max(stepNumber, 1), TOTAL_STEPS);

    if (!options.force && stepNumber > state.maxStepReached) {
      stepNumber = state.maxStepReached;
    }

    state.currentStep = stepNumber;
    state.maxStepReached = Math.max(state.maxStepReached, stepNumber);
    saveState();
    renderStep();

    const activeSection = $(`#step-${stepNumber}`);
    if (activeSection) {
      const heading = activeSection.querySelector("h2");
      if (heading) {
        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: false });
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function renderStep() {
    steps.forEach((section) => {
      const num = Number(section.dataset.step);
      section.hidden = num !== state.currentStep;
    });

    stepperButtons.forEach((btn) => {
      const num = Number(btn.dataset.goto);
      btn.classList.toggle("is-done", num < state.currentStep);
      if (num === state.currentStep) {
        btn.setAttribute("aria-current", "step");
      } else {
        btn.removeAttribute("aria-current");
      }
      btn.disabled = num > state.maxStepReached;
    });

    const percent = (state.currentStep / TOTAL_STEPS) * 100;
    progressFill.style.width = percent + "%";
    bottomNavStatus.textContent = `Étape ${state.currentStep} sur ${TOTAL_STEPS}`;

    btnPrev.hidden = state.currentStep === 1;
    btnNext.hidden = state.currentStep === TOTAL_STEPS;

    if (state.currentStep === 5) {
      renderStep5();
    }
  }

  btnPrev.addEventListener("click", () => goToStep(state.currentStep - 1));
  btnNext.addEventListener("click", () => goToStep(state.currentStep + 1, { force: true }));

  stepperButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const num = Number(btn.dataset.goto);
      if (num <= state.maxStepReached) {
        goToStep(num, { force: true });
      }
    });
  });

  /* ------------------------------------------------------------------ */
  /* Grille d'analyse O-C-R-C-F partagée (étapes 3, 4 et 5)             */
  /* Reprend les 5 rubriques enseignées au module : Rôle, Contexte,     */
  /* Tâche, Contraintes, Format.                                        */
  /* ------------------------------------------------------------------ */

  const ACTION_VERBS = /(crée|créer|créez|propose|proposer|proposez|rédige|rédiger|rédigez|prépare|préparer|préparez|explique|expliquer|expliquez|adapte|adapter|adaptez|résume|résumer|résumez|construis|construire|construisez|imagine|imaginer|imaginez|génère|générer|générez|fais|faire|faites|donne|donner|donnez|écris|écrire|écrivez)/i;
  const ROLE_CUES = /(agis comme|en tant qu[e']|tu es un\b|tu es une\b|adopte le rôle|adopte le ton|joue le rôle|incarne|dans le rôle de|endosse le rôle)/i;
  const FORMAT_CUES = /(\btableau\b|liste à puces|liste numérotée|\bliste\b|questionnaire|\bgrille\b|\bfiche\b|\brésumé\b|présentation|paragraphe court|\bplan\b|schéma|carte mentale|diapositive|sous (la )?forme (d'|de ))/i;
  const NIVEAU_CUES = /(maternelle|primaire|secondaire|degré|1re année|première année|deuxième année|troisième année|\b[1-6]e\b|\d{1,2}\s*ans\b)/i;
  const CLASSE_CUES = /(classe de \d+|\d{1,2}\s*élèves|effectif|profil (des|de la)|besoins spécifiques|groupe hétérogène|primo-arrivant|matériel)/i;
  const DUREE_CUES = /(\d+\s?(min|minute|minutes|heure|heures|h)\b)|(\b(une|un|deux|trois|quatre|cinq|dix|quinze|vingt|trente|quarante|cinquante|soixante)\s+(minutes?|heures?)\b)/i;
  const CONTRAINTE_CUES = /(\bcontrainte)|(maximum \d)|(minimum \d)|(pas plus de)|(au moins)|(au maximum)|(nombre de (mots|pages|questions|lignes))|(sans (matériel|ordinateur|numérique))|(vocabulaire (simple|accessible|adapté))|(doit (respecter|contenir|comporter|comprendre))/i;

  function analyzePromptOcrcf(text) {
    const trimmed = text.trim();
    const lower = trimmed.toLowerCase();
    const wordCount = trimmed.length ? trimmed.split(/\s+/).length : 0;

    const hasRole = ROLE_CUES.test(lower);
    const hasFormat = FORMAT_CUES.test(lower);
    const hasNiveau = NIVEAU_CUES.test(lower);
    const hasClasse = CLASSE_CUES.test(lower);
    const hasDuree = DUREE_CUES.test(lower);
    const hasContrainteMot = CONTRAINTE_CUES.test(lower);
    const hasTacheVerbe = ACTION_VERBS.test(lower);

    return [
      {
        letter: "R",
        label: "Rôle",
        present: hasRole,
        whenPresent: "Vous proposez une posture à l'IA (un rôle) : cela oriente le ton et le niveau d'expertise de la réponse.",
        whenAbsent: "Aucune posture n'est suggérée à l'IA, par exemple « agis comme… »."
      },
      {
        letter: "C",
        label: "Contexte",
        present: hasNiveau || hasClasse,
        whenPresent: "Le niveau ou le profil de la classe est précisé : cela aide l'IA à calibrer sa réponse.",
        whenAbsent: "Le niveau, l'âge ou le profil de la classe ne sont pas précisés."
      },
      {
        letter: "T",
        label: "Tâche",
        present: wordCount >= 5,
        whenPresent: hasTacheVerbe
          ? "Votre demande exprime une intention assez développée, avec un verbe d'action clair, pour orienter l'IA."
          : "Votre demande est assez développée pour exprimer une intention, même sans verbe d'action explicite.",
        whenAbsent: "Votre demande est très courte : quelques mots de plus suffiraient à préciser ce que vous attendez."
      },
      {
        letter: "C",
        label: "Contraintes",
        present: hasContrainteMot || hasDuree,
        whenPresent: "Une contrainte ou une durée est indiquée : cela cadre la réponse attendue.",
        whenAbsent: "Aucune contrainte claire (durée, matériel, longueur, vocabulaire…) n'est repérée."
      },
      {
        letter: "F",
        label: "Format",
        present: hasFormat,
        whenPresent: "Le format de réponse souhaité est assez clair.",
        whenAbsent: "La forme attendue de la réponse (tableau, liste, texte court…) n'apparaît pas clairement."
      }
    ];
  }

  function renderOcrcfAnalysis(container, text) {
    const trimmed = text.trim();
    if (!trimmed) {
      container.innerHTML = `<p class="muted small">Écrivez ou collez un prompt avant de lancer l'analyse.</p>`;
      container.hidden = false;
      return;
    }

    const results = analyzePromptOcrcf(text);
    const wordCount = trimmed.split(/\s+/).length;

    let listHtml = '<ul class="ocrcf-analysis-list">';
    results.forEach((r) => {
      const cls = r.present ? "found" : "missing";
      const icon = r.present ? "✅" : "➕";
      const msg = r.present ? r.whenPresent : r.whenAbsent;
      listHtml += `<li class="${cls}"><span class="ocrcf-analysis-list__badge">${r.letter}</span><span><strong>${r.label}</strong><br>${icon} ${msg}</span></li>`;
    });
    listHtml += "</ul>";

    let lengthNote = "";
    if (wordCount < 8) {
      lengthNote = "Votre prompt est encore très court : quelques précisions supplémentaires pourraient l'enrichir.";
    } else {
      lengthNote = "Votre prompt est suffisamment développé pour donner du contexte à l'IA.";
    }

    let html = `<p><strong>Ce que repère l'analyse, section par section :</strong></p>`;
    html += listHtml;
    html += `<p class="muted small">${lengthNote}</p>`;
    html += `<p class="muted small">Cette analyse repère des indices de formulation (mots-clés, longueur) : elle ne juge pas la qualité pédagogique de votre prompt, et il n'y a pas de « bonne note » à obtenir.</p>`;

    container.innerHTML = html;
    container.hidden = false;
  }

  /* ------------------------------------------------------------------ */
  /* Étape 1 — situation de départ                                      */
  /* ------------------------------------------------------------------ */

  const situationCards = $$(".situation-card");
  situationCards.forEach((card) => {
    card.addEventListener("click", () => {
      const value = card.dataset.situation;
      state.situation = state.situation === value ? null : value;
      situationCards.forEach((c) => c.setAttribute("aria-checked", String(c.dataset.situation === state.situation)));
      saveState();
    });
  });

  function restoreStep1() {
    situationCards.forEach((c) => c.setAttribute("aria-checked", String(c.dataset.situation === state.situation)));
  }

  $("#btn-start").addEventListener("click", () => goToStep(2, { force: true }));

  /* ------------------------------------------------------------------ */
  /* Étape 2 — ingrédients manquants + comparaison de formulations       */
  /* ------------------------------------------------------------------ */

  const missingCheckboxes = $$(".missing-checkbox");

  // "present" décrit la réalité de la demande de départ (voir l'étape 2) :
  // la tâche et une partie des contraintes (le niveau) y sont déjà données.
  const missingItemsInfo = {
    role: {
      present: false,
      whenChecked: "Le rôle manque bien : aucune posture n'est suggérée à l'IA, par exemple « agis comme… ».",
      whenUnchecked: "Vous pourriez aussi cocher le rôle : aucune posture n'est suggérée à l'IA."
    },
    tache: {
      present: true,
      whenChecked: "En réalité, la tâche est assez claire : créer une activité qui aide à comprendre les causes du phénomène.",
      whenUnchecked: "Vous avez raison de ne pas cocher la tâche : elle est assez claire dans la demande."
    },
    contraintes: {
      present: true,
      whenChecked: "En réalité, une contrainte est déjà donnée (le niveau, « 4e secondaire »). Il en manque d'autres — durée, effectif — mais ce n'est pas totalement absent.",
      whenUnchecked: "Vous avez raison de ne pas cocher les contraintes : au moins le niveau est précisé, même si la durée et l'effectif manquent encore."
    },
    format: {
      present: false,
      whenChecked: "Le format manque bien : la forme attendue de la réponse (tableau, liste, fiche…) n'est pas précisée.",
      whenUnchecked: "Vous pourriez aussi cocher le format : la forme attendue de la réponse n'est pas précisée."
    }
  };

  missingCheckboxes.forEach((box) => {
    box.addEventListener("change", () => {
      const key = box.dataset.missing;
      state.missingChecks[key] = box.checked;
      state.missingVerified = false;
      $("#missing-result").hidden = true;
      saveState();
    });
  });

  function renderMissingVerification() {
    const aligned = [];
    const toReconsider = [];

    missingCheckboxes.forEach((box) => {
      const key = box.dataset.missing;
      const info = missingItemsInfo[key];
      const checked = box.checked;
      const isAligned = checked !== info.present;
      const text = checked ? info.whenChecked : info.whenUnchecked;
      const icon = isAligned ? (checked ? "✅" : "👍") : (checked ? "🤔" : "➕");
      const cls = isAligned ? "found" : "missing";
      const item = `<li class="${cls}">${icon} ${text}</li>`;
      (isAligned ? aligned : toReconsider).push(item);
    });

    let html = "";
    if (aligned.length) {
      html += `<p><strong>Bien vu :</strong></p><ul>${aligned.join("")}</ul>`;
    }
    if (toReconsider.length) {
      html += `<p><strong>À reconsidérer :</strong></p><ul>${toReconsider.join("")}</ul>`;
    }
    html += `<p class="muted small">Cette demande précise déjà la tâche et le niveau : ce sont surtout le rôle, la durée, l'effectif et le format qui restent à ajouter pour la rendre vraiment exploitable.</p>`;

    const box = $("#missing-result");
    box.innerHTML = html;
    box.hidden = false;
  }

  $("#btn-check-missing").addEventListener("click", () => {
    state.missingVerified = true;
    saveState();
    renderMissingVerification();
  });

  function restoreStep2() {
    missingCheckboxes.forEach((box) => {
      box.checked = !!state.missingChecks[box.dataset.missing];
    });
    if (state.missingVerified) {
      renderMissingVerification();
    } else {
      $("#missing-result").hidden = true;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Étape 3 — constructeur Rôle / Contexte / Tâche / Contraintes / Format */
  /* ------------------------------------------------------------------ */

  const fieldIds = {
    role: "field-role",
    contexte: "field-contexte",
    tache: "field-tache",
    contraintes: "field-contraintes",
    format: "field-format"
  };

  const exampleCompletee = {
    role: "Agis comme un enseignant de sciences expérimenté en 2e secondaire.",
    contexte: "Thème : la digestion de l'amidon par l'amylase. Matériel : tubes à essai, eau iodée, empois d'amidon, bain-marie. Classe de 22 élèves, dont 3 en difficulté de lecture.",
    tache: "Rédige une fiche de laboratoire guidée pour mes élèves.",
    contraintes: "Phrases courtes, vocabulaire simple. Consignes de sécurité en premier. Une page maximum.",
    format: "Sous la forme d'une fiche numérotée : question de recherche, hypothèse à compléter, protocole en étapes, tableau de résultats, conclusion à trous."
  };

  Object.keys(fieldIds).forEach((key) => {
    const el = $(`#${fieldIds[key]}`);
    el.addEventListener("input", () => {
      state.fields[key] = el.value;
      updateLivePreview();
      saveState();
    });
  });

  $$(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const group = chip.closest(".chip-group");
      const targetId = group.dataset.chipsFor;
      const textarea = $(`#${targetId}`);
      if (!textarea) return;
      const sep = textarea.value.trim().length ? " " : "";
      textarea.value = (textarea.value.trim() + sep + chip.textContent.trim()).trim();
      textarea.dispatchEvent(new Event("input"));
      textarea.focus();
    });
  });

  // Version courte, pour l'aperçu en direct pendant la saisie.
  function buildPromptFromFields(fields) {
    const parts = [];
    if (fields.role.trim()) parts.push(fields.role.trim());
    if (fields.contexte.trim()) parts.push(`Contexte : ${fields.contexte.trim()}`);
    if (fields.tache.trim()) parts.push(`Tâche : ${fields.tache.trim()}`);
    if (fields.contraintes.trim()) parts.push(`Contraintes : ${fields.contraintes.trim()}`);
    if (fields.format.trim()) parts.push(`Format : ${fields.format.trim()}`);
    return parts.join("\n\n");
  }

  // Version structurée en Markdown, pour le prompt final (le modèle de méga prompt du module).
  function buildMarkdownFromFields(fields) {
    const sections = [];
    if (fields.role.trim()) sections.push(`## Rôle\n${fields.role.trim()}`);
    if (fields.contexte.trim()) sections.push(`## Contexte\n${fields.contexte.trim()}`);
    if (fields.tache.trim()) sections.push(`## Tâche\n${fields.tache.trim()}`);
    if (fields.contraintes.trim()) sections.push(`## Contraintes\n${fields.contraintes.trim()}`);
    if (fields.format.trim()) sections.push(`## Format\n${fields.format.trim()}`);
    return sections.join("\n\n");
  }

  function updateLivePreview() {
    const preview = $("#live-preview");
    const text = buildPromptFromFields(state.fields);
    if (!text) {
      preview.innerHTML = '<p class="muted small">Votre prompt apparaîtra ici au fur et à mesure que vous complétez les sections.</p>';
      return;
    }
    preview.textContent = text;
  }

  $("#btn-generate").addEventListener("click", async () => {
    const text = buildMarkdownFromFields(state.fields);
    const finalField = $("#field-final-prompt");

    if (state.finalPromptGenerated && finalField.value.trim() && finalField.value.trim() !== state.finalPrompt.trim()) {
      const confirmed = await showConfirm(
        "Vous avez déjà modifié votre prompt final. Voulez-vous vraiment le remplacer par une nouvelle structure Markdown générée à partir des cinq sections ?",
        { confirmLabel: "Remplacer", cancelLabel: "Garder mon texte" }
      );
      if (!confirmed) return;
    }

    finalField.value = text || "Complétez au moins une section ci-dessus pour générer votre prompt.";
    state.finalPrompt = finalField.value;
    state.finalPromptGenerated = true;
    saveState();
    $("#step3-analysis-result").hidden = true;
    finalField.focus();
  });

  $("#field-final-prompt").addEventListener("input", (e) => {
    state.finalPrompt = e.target.value;
    saveState();
    $("#step3-analysis-result").hidden = true;
  });

  $("#btn-fill-example").addEventListener("click", async () => {
    const hasContent = state.fields.role || state.fields.contexte || state.fields.tache || state.fields.contraintes || state.fields.format;
    if (hasContent) {
      const confirmed = await showConfirm(
        "Remplir l'exemple effacera le contenu actuel des cinq sections. Continuer ?",
        { confirmLabel: "Remplacer par l'exemple", cancelLabel: "Annuler" }
      );
      if (!confirmed) return;
    }

    Object.keys(fieldIds).forEach((key) => {
      state.fields[key] = exampleCompletee[key];
      $(`#${fieldIds[key]}`).value = exampleCompletee[key];
    });
    updateLivePreview();
    saveState();
  });

  $("#btn-analyze-step3").addEventListener("click", () => {
    renderOcrcfAnalysis($("#step3-analysis-result"), $("#field-final-prompt").value);
  });

  function restoreStep3() {
    Object.keys(fieldIds).forEach((key) => {
      $(`#${fieldIds[key]}`).value = state.fields[key] || "";
    });
    updateLivePreview();
    $("#field-final-prompt").value = state.finalPrompt || "";
  }

  /* ------------------------------------------------------------------ */
  /* Étape 4 — techniques de prompting + défis                          */
  /* ------------------------------------------------------------------ */

  const techniqueInfo = {
    "zero-shot": "une instruction claire, donnée sans exemple.",
    "few-shot": "des exemples donnés avant la demande, pour que l'IA imite le format attendu.",
    "etapes": "une demande de raisonner étape par étape, utile pour un problème logique."
  };

  const techniqueRows = $$(".technique-row");
  techniqueRows.forEach((row, index) => {
    const choices = $$(".technique-choice", row);
    choices.forEach((btn) => {
      btn.addEventListener("click", () => {
        choices.forEach((b) => b.setAttribute("aria-pressed", "false"));
        btn.setAttribute("aria-pressed", "true");
        state.techniqueAnswers[index] = btn.dataset.choice;
        state.techniquesVerified = false;
        row.querySelector(".technique-row__feedback").classList.remove("is-visible");
        saveState();
      });
    });
  });

  function renderTechniquesVerification() {
    techniqueRows.forEach((row, index) => {
      const answerKey = row.dataset.answer;
      const chosen = state.techniqueAnswers[index];
      const feedback = row.querySelector(".technique-row__feedback");
      if (!chosen) {
        feedback.textContent = "Choisissez une technique pour cet exemple avant de vérifier.";
        feedback.className = "technique-row__feedback is-visible";
        return;
      }
      const correct = chosen === answerKey;
      feedback.textContent = correct
        ? `✅ Exact : c'est ${techniqueInfo[answerKey]}`
        : `➕ C'était plutôt « ${answerKey === "etapes" ? "Étape par étape" : answerKey === "few-shot" ? "Few-shot" : "Zero-shot"} » : ${techniqueInfo[answerKey]}`;
      feedback.className = `technique-row__feedback is-visible ${correct ? "is-correct" : "is-incorrect"}`;
    });
  }

  $("#btn-check-techniques").addEventListener("click", () => {
    state.techniquesVerified = true;
    saveState();
    renderTechniquesVerification();
  });

  function restoreTechniques() {
    techniqueRows.forEach((row, index) => {
      const chosen = state.techniqueAnswers[index];
      const choices = $$(".technique-choice", row);
      choices.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.choice === chosen)));
      row.querySelector(".technique-row__feedback").classList.remove("is-visible");
    });
    if (state.techniquesVerified) {
      renderTechniquesVerification();
    }
  }

  const challenges = {
    1: {
      original: "Prépare une interrogation sur les fractions.",
      piste: "Agis comme un professeur de mathématiques expérimenté. Tâche : créer une interrogation sur les fractions (addition et comparaison) pour des élèves de 4e primaire. Contexte : classe de 20 élèves, 30 minutes disponibles, addition de fractions de même dénominateur déjà vue. Contraintes : 5 questions maximum, vocabulaire simple, une question de mise en situation concrète. Format : présente les questions sous la forme d'un tableau, avec une colonne « points » pour chaque question."
    },
    2: {
      original: "Explique la photosynthèse à mes élèves.",
      piste: "Agis comme un conseiller pédagogique en sciences. Tâche : proposer une explication de la photosynthèse compréhensible pour des élèves de 1re secondaire. Contexte : élèves n'ayant pas encore vu la notion de cellule. Contraintes : vocabulaire accessible, une analogie concrète, pas plus de 15 lignes. Format : un texte court suivi de trois questions de vérification de compréhension."
    },
    3: {
      original: "Fais une activité pour travailler l'orthographe.",
      piste: "Agis comme un instituteur en langue française. Tâche : proposer une activité pour travailler l'accord du participe passé avec l'auxiliaire avoir. Contexte : élèves de 6e primaire, difficultés fréquentes sur ce point. Contraintes : activité de 20 minutes, en sous-groupes de deux, sans matériel numérique. Format : présente la consigne élève, puis une liste de dix phrases à corriger."
    }
  };

  const challengeCards = $$(".challenge-card");
  challengeCards.forEach((card) => {
    card.addEventListener("click", () => {
      const id = card.dataset.challenge;
      state.challengeSelected = id;
      state.pisteVisible = false;
      $("#analysis-result").hidden = true;
      $("#piste-box").hidden = true;
      $("#btn-toggle-piste").textContent = "Afficher une piste d'amélioration";
      saveState();
      renderChallengeSelection();
    });
  });

  function renderChallengeSelection() {
    challengeCards.forEach((c) => c.setAttribute("aria-checked", String(c.dataset.challenge === state.challengeSelected)));
    const workspace = $("#challenge-workspace");
    if (!state.challengeSelected) {
      workspace.hidden = true;
      return;
    }
    workspace.hidden = false;
    const data = challenges[state.challengeSelected];
    $("#challenge-original").textContent = `« ${data.original} »`;
    $("#field-challenge-answer").value = state.challengeAnswers[state.challengeSelected] || "";
    $("#piste-text").textContent = data.piste;
    $("#piste-box").hidden = !state.pisteVisible;
    $("#btn-toggle-piste").textContent = state.pisteVisible ? "Masquer la piste d'amélioration" : "Afficher une piste d'amélioration";
  }

  $("#field-challenge-answer").addEventListener("input", (e) => {
    if (!state.challengeSelected) return;
    state.challengeAnswers[state.challengeSelected] = e.target.value;
    saveState();
    $("#analysis-result").hidden = true;
  });

  $("#btn-toggle-piste").addEventListener("click", () => {
    state.pisteVisible = !state.pisteVisible;
    $("#piste-box").hidden = !state.pisteVisible;
    $("#btn-toggle-piste").textContent = state.pisteVisible ? "Masquer la piste d'amélioration" : "Afficher une piste d'amélioration";
    saveState();
  });

  $("#btn-analyze").addEventListener("click", () => {
    if (!state.challengeSelected) return;
    renderOcrcfAnalysis($("#analysis-result"), $("#field-challenge-answer").value);
  });

  /* ------------------------------------------------------------------ */
  /* Étape 5 — réutiliser                                                */
  /* ------------------------------------------------------------------ */

  function getChecklistText() {
    return [
      "Avant d'utiliser la réponse de l'IA :",
      "- Je relis et j'adapte la réponse à mes élèves et à mon contexte.",
      "- Je vérifie les faits, les dates, les sources et les éventuelles erreurs.",
      "- Je protège les données personnelles : je ne transmets pas d'informations identifiantes sur mes élèves.",
      "- Je respecte les règles de mon établissement et les droits d'auteur.",
      "- Je reste responsable de la décision pédagogique finale."
    ].join("\n");
  }

  // Rendu Markdown minimal (titres ##, gras **texte**, listes à puces -) pour
  // donner un aperçu visuel de la structure, en complément du texte brut modifiable.
  function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function renderMiniMarkdown(text) {
    const escaped = escapeHtml(text);
    const lines = escaped.split("\n");
    let html = "";
    let inList = false;
    lines.forEach((line) => {
      const trimmed = line.trim();
      if (/^##\s+/.test(trimmed)) {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<h4>${trimmed.replace(/^##\s+/, "")}</h4>`;
      } else if (/^-\s+/.test(trimmed)) {
        if (!inList) { html += "<ul>"; inList = true; }
        html += `<li>${trimmed.replace(/^-\s+/, "")}</li>`;
      } else if (trimmed === "---") {
        if (inList) { html += "</ul>"; inList = false; }
        html += "<hr>";
      } else if (trimmed === "") {
        if (inList) { html += "</ul>"; inList = false; }
      } else {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<p>${trimmed}</p>`;
      }
    });
    if (inList) html += "</ul>";
    return html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  }

  function renderStep5() {
    const display = $("#field-final-display");
    const preview = $("#final-markdown-preview");
    const previewLabel = $("#markdown-preview-label");
    const analyzeBtn = $("#btn-analyze-step5");
    const analysisBox = $("#step5-analysis-result");
    const hasPrompt = !!(state.finalPrompt && state.finalPrompt.trim());

    display.value = hasPrompt ? state.finalPrompt : "Vous n'avez pas encore généré de prompt. Retournez à l'étape 3 (« Construire ») pour le construire.";
    $("#btn-copy").disabled = !hasPrompt;
    $("#btn-download").disabled = !hasPrompt;
    analyzeBtn.disabled = !hasPrompt;
    analysisBox.hidden = true;

    if (hasPrompt) {
      preview.innerHTML = renderMiniMarkdown(state.finalPrompt);
      preview.hidden = false;
      previewLabel.hidden = false;
    } else {
      preview.hidden = true;
      previewLabel.hidden = true;
    }
  }

  $("#btn-analyze-step5").addEventListener("click", () => {
    renderOcrcfAnalysis($("#step5-analysis-result"), state.finalPrompt || "");
  });

  $("#btn-copy").addEventListener("click", async () => {
    const text = state.finalPrompt || "";
    const feedback = $("#copy-feedback");
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const helper = document.createElement("textarea");
        helper.value = text;
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        document.execCommand("copy");
        document.body.removeChild(helper);
      }
      feedback.textContent = "Prompt copié dans le presse-papiers ✅";
    } catch (err) {
      feedback.textContent = "La copie automatique n'a pas fonctionné. Sélectionnez le texte manuellement.";
    }
    window.setTimeout(() => { feedback.textContent = ""; }, 4000);
  });

  $("#btn-download").addEventListener("click", () => {
    const content = `L'ATELIER DU PROMPT — mon prompt final\n${"=".repeat(40)}\n\n${state.finalPrompt}\n\n${"=".repeat(40)}\n${getChecklistText()}\n`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mon-prompt.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  });

  $("#btn-restart").addEventListener("click", async () => {
    const confirmed = await showConfirm(
      "Voulez-vous vraiment recommencer ? Toutes vos réponses seront effacées et vous reviendrez à la première étape.",
      { confirmLabel: "Recommencer", cancelLabel: "Annuler" }
    );
    if (!confirmed) return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      // Rien à faire si le stockage local est inaccessible.
    }
    state = structuredCloneState(defaultState);
    applyStateToForm();
    goToStep(1, { force: true });
  });

  // Activité d'itération : réagir à une réponse imparfaite.
  $("#field-iteration-answer").addEventListener("input", (e) => {
    state.iterationAnswer = e.target.value;
    saveState();
  });

  $$(".iteration-check").forEach((box, index) => {
    box.addEventListener("change", () => {
      state.iterationChecks[index] = box.checked;
      saveState();
    });
  });

  $("#btn-toggle-iteration-piste").addEventListener("click", () => {
    state.iterationPisteVisible = !state.iterationPisteVisible;
    $("#iteration-piste-box").hidden = !state.iterationPisteVisible;
    $("#btn-toggle-iteration-piste").textContent = state.iterationPisteVisible ? "Masquer la piste" : "Afficher une piste";
    saveState();
  });

  function restoreIterationActivity() {
    $("#field-iteration-answer").value = state.iterationAnswer || "";
    $$(".iteration-check").forEach((box, index) => {
      box.checked = !!state.iterationChecks[index];
    });
    $("#iteration-piste-box").hidden = !state.iterationPisteVisible;
    $("#btn-toggle-iteration-piste").textContent = state.iterationPisteVisible ? "Masquer la piste" : "Afficher une piste";
  }

  $$(".checklist-item").forEach((box) => {
    box.addEventListener("change", () => {
      state.checklist[box.dataset.check] = box.checked;
      saveState();
    });
  });

  function restoreStep5Checklist() {
    $$(".checklist-item").forEach((box) => {
      box.checked = !!state.checklist[box.dataset.check];
    });
  }

  /* ------------------------------------------------------------------ */
  /* Initialisation                                                     */
  /* ------------------------------------------------------------------ */

  function applyStateToForm() {
    restoreStep1();
    restoreStep2();
    restoreStep3();
    restoreTechniques();
    renderChallengeSelection();
    restoreIterationActivity();
    restoreStep5Checklist();
    renderStep();
  }

  enableRadiogroupArrowKeys($("#situation-grid"));
  enableRadiogroupArrowKeys($("#challenge-picker"));

  applyStateToForm();
  goToStep(state.currentStep, { force: true });
})();
