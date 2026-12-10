// popup.js
document.addEventListener("DOMContentLoaded", () => {
  const collectButton = document.getElementById("collectButton");
  const copyButton = document.getElementById("copyButton");
  const documentsButton = document.getElementById("documentsButton");
  const backFromDocuments = document.getElementById("backFromDocuments");
  const documentsView = document.getElementById("documentsView");
  const outreachAttachments = document.getElementById("outreachAttachments");
  const outreachAttachmentChips = document.getElementById("outreachAttachmentChips");
  const downloadAllButton = document.getElementById("downloadAllButton");
  const draftBanner = document.getElementById("draftBanner");
  const draftBannerMessage = document.getElementById("draftBannerMessage");
  let draftTabId = null;
  const templateResumeLinkInput = document.getElementById("templateResumeLinkInput");
  const historyButton = document.getElementById("historyButton");
  const settingsButton = document.getElementById("settingsButton");
  const backFromHistory = document.getElementById("backFromHistory");
  const backFromSettings = document.getElementById("backFromSettings");
  const appTitle = document.getElementById("appTitle");

  const keywordsInput = document.getElementById("keywords");
  const scrollCountInput = document.getElementById("scrollCount");
  const excludeKeywordsInput = document.getElementById("excludeKeywords");
  const includeUniqueCheckbox = document.getElementById("includeUnique");

  const resultContainer = document.getElementById("resultContainer");
  const emailList = document.getElementById("emailList");
  const emailCount = document.getElementById("emailCount");
  const statusText = document.getElementById("statusText");
  const scrollProgressContainer = document.getElementById("scrollProgressContainer");
  const scrollProgressFill = document.getElementById("scrollProgressFill");
  const scrollProgressText = document.getElementById("scrollProgressText");
  const collectionFlowProgress = document.getElementById("collectionFlowProgress");

  const outreachContainer = document.getElementById("outreachContainer");
  const outreachTemplateSelect = document.getElementById("outreachTemplate");
  const outreachSubjectInput = document.getElementById("outreachSubject");
  const outreachBodyInput = document.getElementById("outreachBody");
  const openDraftButton = document.getElementById("openDraftButton");
  const addAttachmentsButton = document.getElementById("addAttachmentsButton");

  const mainView = document.getElementById("mainView");
  const historyView = document.getElementById("historyView");
  const settingsView = document.getElementById("settingsView");
  const historyList = document.getElementById("historyList");
  const emptyHistory = document.getElementById("emptyHistory");

  const themeSelect = document.getElementById("themeSelect");
  const scrollSpeedSelect = document.getElementById("scrollSpeedSelect");
  const preferredMailClientSelect = document.getElementById("preferredMailClient");
  const defaultTemplateSelect = document.getElementById("defaultTemplateSelect");
  const storageUsage = document.getElementById("storageUsage");
  const clearStorageButton = document.getElementById("clearStorageButton");
  const templateManageSelect = document.getElementById("templateManageSelect");
  const templateNameInput = document.getElementById("templateNameInput");
  const templateSubjectInput = document.getElementById("templateSubjectInput");
  const templateBodyInput = document.getElementById("templateBodyInput");
  const saveTemplateButton = document.getElementById("saveTemplateButton");
  const addTemplateButton = document.getElementById("addTemplateButton");
  const deleteTemplateButton = document.getElementById("deleteTemplateButton");
  const resetTemplateButton = document.getElementById("resetTemplateButton");
  const unsavedIndicator = document.getElementById("unsavedIndicator");

  let collectedEmails = [];
  let currentTabUrl = "";
  let currentTabId = null;
  let placeholderIndex = 0;
  let generatedSubject = "";
  let generatedBody = "";
  let outreachTemplates = [];
  let preferredMailClient = MAIL_CLIENTS.gmail;
  let templateEditorBaseline = null;
  let untickedAttachmentIds = new Set();
  const templateAttachmentField = createAttachmentField(
    document.getElementById("templateAttachments"),
    { onChange: () => updateDirtyState() }
  );
  createDocumentsPanel(document.getElementById("documentsPanel"));
  const outreachBodyEditor = createMarkdownEditor(outreachBodyInput, {
    onExpand: () => openFullEditor(outreachTemplateSelect.value),
  });
  const templateBodyEditor = createMarkdownEditor(templateBodyInput, {
    onExpand: () => openFullEditor(templateManageSelect.value),
  });

  const placeholders = [
    "python, mumbai, hiring",
    "data scientist, remote, USA",
    "frontend developer, react, startup",
    "marketing manager, B2B, enterprise",
    "product manager, AI, San Francisco",
    "sales executive, SaaS, New York",
    "designer, UX, portfolio",
    "engineer, machine learning, PhD",
  ];

  init();

  function init() {
    initStaticIcons();
    loadSettings();
    loadOutreachTemplatesAndRefreshUI(() => {
      resetStateOnOpen();
      checkCurrentTab();
      startPlaceholderRotation();
      setupEventListeners();
      setupStorageListener();
    });
  }

  function initStaticIcons() {
    document.getElementById("appTitleIcon").appendChild(renderIcon(Icons.home));
    documentsButton.appendChild(renderIcon(Icons.paperclip));
    backFromDocuments.appendChild(renderIcon(Icons.back));
    downloadAllButton.appendChild(renderIcon(Icons.download));
    addAttachmentsButton.appendChild(renderIcon(Icons.plus));
    document.getElementById("draftBannerIcon").appendChild(renderIcon(Icons.paperclip));
    document.getElementById("draftBannerDismiss").appendChild(renderIcon(Icons.x));
    historyButton.appendChild(renderIcon(Icons.history));
    settingsButton.appendChild(renderIcon(Icons.settings));
    backFromHistory.appendChild(renderIcon(Icons.back));
    backFromSettings.appendChild(renderIcon(Icons.back));
    copyButton.appendChild(renderIcon(Icons.copy));
    document.getElementById("openDraftIcon").appendChild(renderIcon(Icons.mail));
    document.getElementById("emptyHistoryIcon").appendChild(renderIcon(Icons.history));
    document.getElementById("saveTemplateIcon").appendChild(renderIcon(Icons.save));
    document.getElementById("addTemplateIcon").appendChild(renderIcon(Icons.plus));
    document.getElementById("deleteTemplateIcon").appendChild(renderIcon(Icons.delete));
    document.getElementById("resetTemplateIcon").appendChild(renderIcon(Icons.rotateCcw));
    document.getElementById("clearStorageIcon").appendChild(renderIcon(Icons.delete));
    document.getElementById("privacyLinkIcon").appendChild(renderIcon(Icons.externalLink));
    updateOpenDraftButtonLabel();
  }

  function updateOpenDraftButtonLabel() {
    const label = getMailClientDraftLabel(preferredMailClient);
    openDraftButton.setAttribute("aria-label", label);
    openDraftButton.setAttribute("title", label);
  }

  /* =============== RESET STATE =============== */
  function resetStateOnOpen() {
    chrome.storage.local.get(
      ["collectionFlowState", "activeCollectionTabId"],
      (data) => {
        const inProgress = isFlowInProgress(data.collectionFlowState);
        if (inProgress && data.activeCollectionTabId) {
          chrome.tabs.get(data.activeCollectionTabId, (tab) => {
            if (chrome.runtime.lastError || !tab) {
              chrome.storage.local.set({
                collectionFlowState: COLLECTION_FLOW_STATE.ERROR,
                collectionError: "Collection interrupted",
                collectionState: "idle",
                activeCollectionTabId: null,
                collectionIntent: null,
              });
            }
          });
        }
        loadState();
      }
    );
  }

  function startPlaceholderRotation() {
    setInterval(() => {
      if (document.activeElement !== keywordsInput && !keywordsInput.value) {
        placeholderIndex = (placeholderIndex + 1) % placeholders.length;
        keywordsInput.placeholder = placeholders[placeholderIndex];
      }
    }, 3000);
  }

  /* =============== SETTINGS =============== */
  function loadSettings() {
    chrome.storage.local.get(
      [
        "theme",
        "scrollSpeed",
        "includeUnique",
        "preferredMailClient",
        "outreachTemplate",
      ],
      (data) => {
        themeSelect.value = data.theme || "system";
        scrollSpeedSelect.value = data.scrollSpeed || "2000";
        includeUniqueCheckbox.checked = data.includeUnique !== false;
        preferredMailClient = data.preferredMailClient || MAIL_CLIENTS.gmail;
        preferredMailClientSelect.value = preferredMailClient;

        applyTheme(themeSelect.value);
        calculateStorageUsage();
        updateOpenDraftButtonLabel();
      }
    );
  }

  function applyTheme(theme) {
    if (theme === "system") {
      const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.body.setAttribute("data-theme", isDark ? "dark" : "light");
    } else {
      document.body.setAttribute("data-theme", theme);
    }
  }

  function calculateStorageUsage() {
    chrome.storage.local.getBytesInUse(null, (bytes) => {
      const kb = (bytes / 1024).toFixed(2);
      storageUsage.textContent = `${kb} KB used`;
    });
  }

  themeSelect.addEventListener("change", (e) => {
    chrome.storage.local.set({ theme: e.target.value });
    applyTheme(e.target.value);
    showToast("Settings saved", "success");
  });

  scrollSpeedSelect.addEventListener("change", (e) => {
    chrome.storage.local.set({ scrollSpeed: e.target.value });
    showToast("Settings saved", "success");
  });

  includeUniqueCheckbox.addEventListener("change", (e) => {
    chrome.storage.local.set({ includeUnique: e.target.checked });
    showToast("Settings saved", "success");
  });

  preferredMailClientSelect.addEventListener("change", (e) => {
    preferredMailClient = e.target.value;
    chrome.storage.local.set({ preferredMailClient });
    updateOpenDraftButtonLabel();
    showToast("Settings saved", "success");
  });

  defaultTemplateSelect.addEventListener("change", (e) => {
    const templateId = e.target.value;
    chrome.storage.local.set({ outreachTemplate: templateId });
    outreachTemplateSelect.value = templateId;
    applySelectedTemplate(true);
    showToast("Default template updated", "success");
  });

  clearStorageButton.addEventListener("click", () => {
    if (
      confirm(
        "This will clear all data including history, cached emails, templates and uploaded documents. Continue?"
      )
    ) {
      DocStore.clearFiles();
      chrome.storage.local.clear(() => {
        chrome.storage.local.set({
          theme: "system",
          scrollSpeed: "2000",
          includeUnique: true,
          preferredMailClient: MAIL_CLIENTS.gmail,
          collectionFlowState: COLLECTION_FLOW_STATE.IDLE,
          outreachTemplates: DEFAULT_OUTREACH_TEMPLATES,
          outreachTemplate: "jobApplication",
        });
        showToast("All data cleared", "success");
        calculateStorageUsage();
        loadHistory();
        loadOutreachTemplatesAndRefreshUI();
        loadSettings();
      });
    }
  });

  /* =============== STATE MANAGEMENT =============== */
  function loadState() {
    chrome.storage.local.get(
      [
        "keywords",
        "scrollCount",
        "excludeKeywords",
        "collectionFlowState",
        "collectionError",
        "collectionState",
        "collectedEmails",
        "activeCollectionTabId",
        "outreachTemplate",
        "generatedSubject",
        "generatedBody",
        "scrollProgress",
        "preferredMailClient",
        "includeUnique",
        "collectionCompleteToast",
      ],
      (data) => {
        if (data.keywords) keywordsInput.value = data.keywords;
        if (data.scrollCount) scrollCountInput.value = data.scrollCount;
        if (data.excludeKeywords)
          excludeKeywordsInput.value = data.excludeKeywords;

        if (data.preferredMailClient) {
          preferredMailClient = data.preferredMailClient;
          preferredMailClientSelect.value = preferredMailClient;
          updateOpenDraftButtonLabel();
        }

        if (data.includeUnique !== undefined) {
          includeUniqueCheckbox.checked = data.includeUnique;
        }

        let flowState =
          data.collectionFlowState || COLLECTION_FLOW_STATE.IDLE;
        if (
          !data.collectionFlowState &&
          data.collectionState === "collecting"
        ) {
          flowState = COLLECTION_FLOW_STATE.COLLECTING;
        }

        loadOutreachTemplatesAndRefreshUI(() => {
          const selectedId = data.outreachTemplate || "jobApplication";
          if (
            outreachTemplates.some((template) => template.id === selectedId)
          ) {
            outreachTemplateSelect.value = selectedId;
            defaultTemplateSelect.value = selectedId;
          }

          generatedSubject = data.generatedSubject || "";
          generatedBody = data.generatedBody || "";
          outreachSubjectInput.value = generatedSubject;
          outreachBodyInput.value = generatedBody;
          outreachBodyEditor.refresh();
          renderOutreachAttachments();

          if (!generatedSubject && !generatedBody) {
            applySelectedTemplate(false);
          }

          chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            const activeTab = tabs?.[0];
            currentTabId = activeTab?.id || null;
            currentTabUrl = activeTab?.url || "";

            if (
              activeTab &&
              data.collectedEmails?.length &&
              data.activeCollectionTabId === activeTab.id
            ) {
              collectedEmails = data.collectedEmails;
              displayEmails(collectedEmails);
            } else if (flowState !== COLLECTION_FLOW_STATE.COMPLETED) {
              hideResults();
            }

            renderCollectionFlow(
              flowState,
              data.collectionError || "",
              data.scrollProgress
            );

            if (
              flowState === COLLECTION_FLOW_STATE.WAITING_FOR_PAGE ||
              flowState === COLLECTION_FLOW_STATE.NAVIGATING_TO_SEARCH ||
              flowState === COLLECTION_FLOW_STATE.OPENING_LINKEDIN
            ) {
              chrome.runtime.sendMessage({ action: "resumeCollectionFlow" });
            }

            if (data.collectionCompleteToast) {
              showToast("Collection complete", "success");
              chrome.storage.local.set({ collectionCompleteToast: false });
            }
          });
        });
      }
    );
  }

  function checkCurrentTab() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs?.[0];
      if (!tab) return;

      currentTabUrl = tab.url || "";
      currentTabId = tab.id;
      chrome.storage.local.set({ currentTabUrl });

      chrome.storage.local.get(
        ["collectionFlowState", "collectedEmails", "activeCollectionTabId"],
        (data) => {
          if (
            data.collectionFlowState === COLLECTION_FLOW_STATE.COMPLETED &&
            data.collectedEmails?.length &&
            data.activeCollectionTabId === tab.id
          ) {
            collectedEmails = data.collectedEmails;
            displayEmails(collectedEmails);
          }
          renderCollectionFlow(
            data.collectionFlowState || COLLECTION_FLOW_STATE.IDLE,
            "",
            null
          );
        }
      );
    });
  }

  function setCollectButtonInProgress(inProgress) {
    if (inProgress) {
      collectButton.textContent = "Collecting...";
      collectButton.disabled = true;
    } else {
      collectButton.textContent = "Collect";
      collectButton.disabled = false;
    }
  }

  function getFlowStepStatuses(flowState) {
    const afterOpening = [
      COLLECTION_FLOW_STATE.NAVIGATING_TO_SEARCH,
      COLLECTION_FLOW_STATE.WAITING_FOR_PAGE,
      COLLECTION_FLOW_STATE.PREPARING_COLLECTION,
      COLLECTION_FLOW_STATE.COLLECTING,
      COLLECTION_FLOW_STATE.COMPLETED,
    ];
    const afterLoading = [
      COLLECTION_FLOW_STATE.COLLECTING,
      COLLECTION_FLOW_STATE.COMPLETED,
    ];

    return {
      opening:
        flowState === COLLECTION_FLOW_STATE.OPENING_LINKEDIN
          ? "active"
          : afterOpening.includes(flowState)
            ? "done"
            : "pending",
      loading: [
        COLLECTION_FLOW_STATE.NAVIGATING_TO_SEARCH,
        COLLECTION_FLOW_STATE.WAITING_FOR_PAGE,
        COLLECTION_FLOW_STATE.PREPARING_COLLECTION,
      ].includes(flowState)
        ? "active"
        : afterLoading.includes(flowState)
          ? "done"
          : "pending",
      collecting:
        flowState === COLLECTION_FLOW_STATE.COLLECTING
          ? "active"
          : flowState === COLLECTION_FLOW_STATE.COMPLETED
            ? "done"
            : "pending",
      complete:
        flowState === COLLECTION_FLOW_STATE.COMPLETED ? "done" : "pending",
    };
  }

  function renderCollectionFlow(flowState, errorMessage, scrollProgress) {
    const inProgress = isFlowInProgress(flowState);
    setCollectButtonInProgress(inProgress);

    if (
      flowState === COLLECTION_FLOW_STATE.IDLE ||
      flowState === COLLECTION_FLOW_STATE.ERROR
    ) {
      collectionFlowProgress.classList.add("hidden");
    } else {
      collectionFlowProgress.classList.remove("hidden");
      const statuses = getFlowStepStatuses(flowState);

      collectionFlowProgress.querySelectorAll(".flow-step").forEach((stepEl) => {
        const step = stepEl.dataset.step;
        const status = statuses[step] || "pending";
        stepEl.className = `flow-step flow-step-${status}`;

        const iconEl = stepEl.querySelector(".flow-step-icon");
        iconEl.innerHTML = "";
        if (status === "done") {
          iconEl.appendChild(renderIcon(Icons.check));
        }
      });
    }

    if (flowState === COLLECTION_FLOW_STATE.COLLECTING) {
      showScrollProgress();
      if (scrollProgress) {
        updateScrollProgress(scrollProgress);
      }
    } else {
      hideScrollProgress();
    }

    if (flowState === COLLECTION_FLOW_STATE.ERROR && errorMessage) {
      updateStatus(errorMessage);
    } else if (flowState !== COLLECTION_FLOW_STATE.ERROR) {
      updateStatus("");
    }
  }

  function noEmailsMessage(value) {
    return typeof value === "string" ? value : "No emails found on this page.";
  }

  function handleCollectionStorageChanges(changes) {
    if (changes.collectionFlowState) {
      const flowState = changes.collectionFlowState.newValue;
      chrome.storage.local.get(
        ["collectionError", "scrollProgress", "collectedEmails", "activeCollectionTabId"],
        (data) => {
          renderCollectionFlow(
            flowState,
            data.collectionError || "",
            data.scrollProgress
          );

          if (flowState === COLLECTION_FLOW_STATE.COMPLETED) {
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
              const activeTab = tabs?.[0];
              if (
                data.collectedEmails?.length &&
                data.activeCollectionTabId === activeTab?.id
              ) {
                collectedEmails = data.collectedEmails;
                displayEmails(collectedEmails);
              } else if (changes.collectionNoEmails?.newValue) {
                updateStatus(noEmailsMessage(changes.collectionNoEmails.newValue));
              }
              chrome.storage.local.set({ collectionNoEmails: false });
            });
          }
        }
      );
    }

    if (changes.collectedEmails?.newValue?.length) {
      chrome.storage.local.get(["activeCollectionTabId", "collectionFlowState"], (data) => {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (
            data.collectionFlowState === COLLECTION_FLOW_STATE.COMPLETED &&
            data.activeCollectionTabId === tabs[0]?.id
          ) {
            collectedEmails = changes.collectedEmails.newValue;
            displayEmails(collectedEmails);
          }
        });
      });
    }

    if (changes.collectionCompleteToast?.newValue) {
      showToast("Collection complete", "success");
      chrome.storage.local.set({ collectionCompleteToast: false });
    }

    if (changes.collectionNoEmails?.newValue) {
      updateStatus(noEmailsMessage(changes.collectionNoEmails.newValue));
      chrome.storage.local.set({ collectionNoEmails: false });
    }

    if (changes.scrollProgress) {
      chrome.storage.local.get(["collectionFlowState"], (data) => {
        if (data.collectionFlowState === COLLECTION_FLOW_STATE.COLLECTING) {
          showScrollProgress();
          updateScrollProgress(changes.scrollProgress.newValue);
        }
      });
    }

    if (changes.collectionError?.newValue) {
      updateStatus(changes.collectionError.newValue);
    }
  }

  /* =============== EVENT LISTENERS =============== */
  function setupEventListeners() {
    collectButton.addEventListener("click", handleCollect);
    copyButton.addEventListener("click", handleCopy);
    documentsButton.addEventListener("click", () => switchView("documents"));
    backFromDocuments.addEventListener("click", () => switchView("main"));
    downloadAllButton.addEventListener("click", downloadTickedAttachments);
    document.getElementById("draftBannerDownload").addEventListener("click", downloadTickedAttachments);
    document.getElementById("draftBannerDismiss").addEventListener("click", hideDraftBanner);
    document.getElementById("draftBannerGo").addEventListener("click", goToDraft);
    templateResumeLinkInput.addEventListener("input", updateDirtyState);
    historyButton.addEventListener("click", () => switchView("history"));
    settingsButton.addEventListener("click", () => switchView("settings"));
    backFromHistory.addEventListener("click", () => switchView("main"));
    backFromSettings.addEventListener("click", () => switchView("main"));
    appTitle.addEventListener("click", () => switchView("main"));
    openDraftButton.addEventListener("click", openMailDraft);
    addAttachmentsButton.addEventListener("click", openOutreachAttachmentPicker);
    outreachTemplateSelect.addEventListener("change", () =>
      applySelectedTemplate(true)
    );
    outreachSubjectInput.addEventListener("input", saveOutreachEdits);
    outreachBodyInput.addEventListener("input", saveOutreachEdits);
    templateManageSelect.addEventListener("change", () => {
      loadTemplateIntoEditor(templateManageSelect.value);
      updateTemplateActionButtons();
      resetTemplateEditorBaseline();
    });
    templateNameInput.addEventListener("input", updateDirtyState);
    templateSubjectInput.addEventListener("input", updateDirtyState);
    templateBodyInput.addEventListener("input", updateDirtyState);
    saveTemplateButton.addEventListener("click", saveTemplate);
    addTemplateButton.addEventListener("click", addNewTemplate);
    deleteTemplateButton.addEventListener("click", deleteTemplate);
    resetTemplateButton.addEventListener("click", resetTemplateToDefault);
  }

  /* =============== COLLECT EMAILS =============== */
  function handleCollect() {
    const keywords = keywordsInput.value.trim();
    const scrollCount = normalizeScrollCount(scrollCountInput.value);
    scrollCountInput.value = scrollCount;
    const excludeKeywords = excludeKeywordsInput.value.trim();

    hideResults();
    collectedEmails = [];

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs?.[0];

      chrome.runtime.sendMessage(
        {
          action: "startSmartCollect",
          keywords,
          scrollCount,
          excludeKeywords,
          includeUnique: includeUniqueCheckbox.checked,
          tabId: activeTab?.id,
          tabUrl: activeTab?.url || "",
          windowId: activeTab?.windowId,
        },
        (response) => {
          if (chrome.runtime.lastError) {
            updateStatus("Communication error: " + chrome.runtime.lastError.message);
            return;
          }
          if (!response?.success) {
            updateStatus(response?.error || "Unable to start collection");
            return;
          }
          updateStatus("");
          chrome.storage.local.get(
            ["collectionFlowState", "collectionError", "scrollProgress"],
            (data) => {
              renderCollectionFlow(
                data.collectionFlowState || COLLECTION_FLOW_STATE.IDLE,
                data.collectionError || "",
                data.scrollProgress
              );
            }
          );
        }
      );
    });
  }

  /* =============== COPY EMAILS =============== */
  function handleCopy() {
    if (!collectedEmails.length) return;

    navigator.clipboard.writeText(collectedEmails.join(", ")).then(() => {
      setButtonIcon(copyButton, Icons.check);
      copyButton.classList.add("is-success");
      showToast("Emails copied", "success");
      setTimeout(() => {
        setButtonIcon(copyButton, Icons.copy);
        copyButton.classList.remove("is-success");
      }, 1500);
    }).catch(() => updateStatus("Could not copy to clipboard"));
  }

  /* =============== HISTORY =============== */
  function loadHistory() {
    chrome.storage.local.get(["history"], (data) => {
      const history = data.history || [];

      if (history.length === 0) {
        historyList.innerHTML = "";
        emptyHistory.classList.remove("hidden");
        return;
      }

      emptyHistory.classList.add("hidden");
      historyList.innerHTML = "";

      history.forEach((item) => {
        historyList.appendChild(createHistoryItem(item));
      });
    });
  }

  function createHistoryItem(item) {
    const div = document.createElement("div");
    div.className = "history-item";

    const date = new Date(item.date);
    const formattedDate = date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const emailsListId = `emails-list-${item.id}`;

    const header = document.createElement("div");
    header.className = "history-header";

    const info = document.createElement("div");
    info.className = "history-info";
    info.innerHTML = `
      <div class="history-date">${formattedDate}</div>
      <div class="history-keywords">${escapeHtml(item.keywords)}</div>
      <div class="history-count">${item.count} emails collected</div>
    `;

    const toggleBtn = createIconButton(Icons.chevronDown, {
      label: "Expand emails",
      className: "btn btn-icon history-toggle-btn",
    });
    toggleBtn.dataset.id = item.id;

    header.appendChild(info);
    header.appendChild(toggleBtn);

    const emailsContainer = document.createElement("div");
    emailsContainer.className = "history-emails-container hidden";
    emailsContainer.id = emailsListId;

    const emailsListEl = document.createElement("div");
    emailsListEl.className = "history-emails-list";
    emailsListEl.textContent = item.emails.join("\n");

    const actions = document.createElement("div");
    actions.className = "history-emails-actions";

    const copyBtn = createIconButton(Icons.copy, {
      label: "Copy Emails",
      className: "btn btn-icon btn-success-icon",
    });
    copyBtn.dataset.id = item.id;

    const deleteBtn = createIconButton(Icons.delete, {
      label: "Delete",
      className: "btn btn-icon btn-danger",
    });
    deleteBtn.dataset.id = item.id;

    actions.appendChild(copyBtn);
    actions.appendChild(deleteBtn);
    emailsContainer.appendChild(emailsListEl);
    emailsContainer.appendChild(actions);

    div.appendChild(header);
    div.appendChild(emailsContainer);

    toggleBtn.addEventListener("click", () => {
      const isHidden = emailsContainer.classList.contains("hidden");
      if (isHidden) {
        emailsContainer.classList.remove("hidden");
        toggleBtn.classList.add("is-expanded");
        toggleBtn.setAttribute("aria-label", "Collapse emails");
        toggleBtn.setAttribute("title", "Collapse emails");
      } else {
        emailsContainer.classList.add("hidden");
        toggleBtn.classList.remove("is-expanded");
        toggleBtn.setAttribute("aria-label", "Expand emails");
        toggleBtn.setAttribute("title", "Expand emails");
      }
    });

    copyBtn.addEventListener("click", () => {
      navigator.clipboard.writeText(item.emails.join(", ")).then(() => {
        setButtonIcon(copyBtn, Icons.check);
        copyBtn.classList.add("is-success");
        showToast("Emails copied", "success");
        setTimeout(() => {
          setButtonIcon(copyBtn, Icons.copy);
          copyBtn.classList.remove("is-success");
        }, 1500);
      }).catch(() => showToast("Could not copy to clipboard", "error"));
    });

    deleteBtn.addEventListener("click", () => {
      deleteHistoryItem(item.id);
    });

    return div;
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  function deleteHistoryItem(id) {
    chrome.storage.local.get(["history"], (data) => {
      let history = data.history || [];
      history = history.filter((item) => item.id !== id);
      chrome.storage.local.set({ history }, () => {
        loadHistory();
        showToast("History item deleted", "success");
      });
    });
  }

  /* =============== VIEW SWITCHING =============== */
  function switchView(view) {
    mainView.classList.add("hidden");
    historyView.classList.add("hidden");
    settingsView.classList.add("hidden");
    documentsView.classList.add("hidden");

    switch (view) {
      case "documents":
        documentsView.classList.remove("hidden");
        break;
      case "history":
        historyView.classList.remove("hidden");
        loadHistory();
        break;
      case "settings":
        settingsView.classList.remove("hidden");
        calculateStorageUsage();
        loadOutreachTemplatesAndRefreshUI(() => {
          if (templateManageSelect.value) {
            loadTemplateIntoEditor(templateManageSelect.value);
            resetTemplateEditorBaseline();
          }
          updateTemplateActionButtons();
        });
        break;
      case "main":
      default:
        mainView.classList.remove("hidden");
        checkCurrentTab();
        loadOutreachTemplatesAndRefreshUI();
        break;
    }
  }

  /* =============== OUTREACH TEMPLATES =============== */
  function loadOutreachTemplatesAndRefreshUI(callback) {
    chrome.storage.local.get(["outreachTemplates", "outreachTemplate"], (data) => {
      outreachTemplates =
        data.outreachTemplates && data.outreachTemplates.length
          ? data.outreachTemplates
          : DEFAULT_OUTREACH_TEMPLATES;

      if (!data.outreachTemplates || !data.outreachTemplates.length) {
        chrome.storage.local.set({ outreachTemplates });
      }

      populateOutreachTemplateSelect();
      populateTemplateManageSelect();
      populateDefaultTemplateSelect();

      const selectedId = data.outreachTemplate || "jobApplication";
      if (outreachTemplates.some((t) => t.id === selectedId)) {
        outreachTemplateSelect.value = selectedId;
        defaultTemplateSelect.value = selectedId;
      }

      if (templateManageSelect.options.length && !templateManageSelect.value) {
        templateManageSelect.value = outreachTemplates[0].id;
      }

      if (callback) callback();
    });
  }

  function populateSelect(select, templates) {
    select.innerHTML = "";
    templates.forEach((template) => {
      const option = document.createElement("option");
      option.value = template.id;
      option.textContent = template.name;
      select.appendChild(option);
    });
  }

  function populateOutreachTemplateSelect() {
    populateSelect(outreachTemplateSelect, outreachTemplates);
  }

  function populateTemplateManageSelect() {
    populateSelect(templateManageSelect, outreachTemplates);
  }

  function populateDefaultTemplateSelect() {
    populateSelect(defaultTemplateSelect, outreachTemplates);
  }

  function getTemplateById(id) {
    return outreachTemplates.find((template) => template.id === id);
  }

  function applySelectedTemplate(persistTemplate = true) {
    const templateId = outreachTemplateSelect.value;
    const template = getTemplateById(templateId);
    if (!template) return;

    generatedSubject = template.subject;
    generatedBody = withResumeLink(template);
    outreachSubjectInput.value = generatedSubject;
    outreachBodyInput.value = generatedBody;
    outreachBodyEditor.refresh();

    const payload = { generatedSubject, generatedBody };
    if (persistTemplate) {
      payload.outreachTemplate = templateId;
      defaultTemplateSelect.value = templateId;
    }
    chrome.storage.local.set(payload);
    untickedAttachmentIds = new Set();
    hideDraftBanner();
    renderOutreachAttachments();
  }

  function withResumeLink(template) {
    const link = (template.resumeLink || "").trim();
    if (!/^https?:\/\/\S+$/i.test(link)) return template.body;
    const safe = link.replace(/\)/g, "%29");
    return `${template.body}\n\nResume: [${safe}](${safe})`;
  }

  /* =============== OUTREACH ATTACHMENTS =============== */
  async function renderOutreachAttachments() {
    const template = getTemplateById(outreachTemplateSelect.value);
    const library = await DocStore.list();
    const docs = (template?.attachmentIds || [])
      .map((id) => library.find((d) => d.id === id))
      .filter(Boolean);

    outreachAttachmentChips.innerHTML = "";
    downloadAllButton.classList.toggle("hidden", docs.length === 0);
    if (!docs.length) {
      const empty = document.createElement("span");
      empty.className = "attachment-empty";
      empty.textContent = "No documents attached. Click + to upload or choose files.";
      outreachAttachmentChips.appendChild(empty);
      return;
    }

    docs.forEach((doc) => {
      const chip = document.createElement("label");
      chip.className = "attachment-chip" + (untickedAttachmentIds.has(doc.id) ? " is-off" : "");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = !untickedAttachmentIds.has(doc.id);
      box.addEventListener("change", () => {
        if (box.checked) untickedAttachmentIds.delete(doc.id);
        else untickedAttachmentIds.add(doc.id);
        chip.classList.toggle("is-off", !box.checked);
        updateDownloadAllLabel(docs);
      });
      const name = document.createElement("span");
      name.className = "chip-name";
      name.textContent = doc.name;
      name.title = `${doc.name} (${DocStore.formatBytes(doc.size)})`;
      const download = createIconButton(Icons.download, {
        label: `Download ${doc.name}`,
        className: "chip-download",
      });
      download.addEventListener("click", (e) => {
        e.preventDefault();
        downloadDocument(doc.id);
      });
      chip.append(box, docBadge(doc.name), name, download);
      outreachAttachmentChips.appendChild(chip);
    });
    updateDownloadAllLabel(docs);
  }

  function getTickedAttachmentIds() {
    const template = getTemplateById(outreachTemplateSelect.value);
    return (template?.attachmentIds || []).filter(
      (id) => !untickedAttachmentIds.has(id)
    );
  }

  function showDraftBanner() {
    draftBanner.classList.remove("hidden");
    updateDraftBannerMessage(getTickedAttachmentIds().length);
    outreachAttachments.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function hideDraftBanner() {
    draftBanner.classList.add("hidden");
  }

  function updateDraftBannerMessage(count) {
    if (draftBanner.classList.contains("hidden")) return;
    if (!count) {
      hideDraftBanner();
      return;
    }
    draftBannerMessage.textContent =
      `Draft opened in a new tab. Download the ${count} file${count === 1 ? "" : "s"} below, ` +
      `then attach ${count === 1 ? "it" : "them"} in your draft — it can't be added automatically.`;
  }

  function goToDraft() {
    if (draftTabId == null) return;
    chrome.tabs.update(draftTabId, { active: true }, () => {
      if (chrome.runtime.lastError) {
        showToast("The draft tab was closed", "error");
        draftTabId = null;
        hideDraftBanner();
      }
    });
  }

  function updateDownloadAllLabel(docs) {
    const count = docs.filter((d) => !untickedAttachmentIds.has(d.id)).length;
    updateDraftBannerMessage(count);
    const label = count ? `Download all (${count})` : "Download all";
    downloadAllButton.title = label;
    downloadAllButton.setAttribute("aria-label", label);
    downloadAllButton.disabled = count === 0;
  }

  // Attach documents to the selected template without leaving Outreach.
  function openOutreachAttachmentPicker() {
    const template = getTemplateById(outreachTemplateSelect.value);
    if (!template) return;
    openAttachmentPicker({
      selectedIds: template.attachmentIds || [],
      onConfirm: (ids) => {
        template.attachmentIds = ids;
        chrome.storage.local.set({ outreachTemplates });
      },
    });
  }

  async function downloadTickedAttachments() {
    const ids = getTickedAttachmentIds();
    if (!ids.length) return;
    const count = await downloadDocuments(ids);
    if (count) showToast(`${count} file${count === 1 ? "" : "s"} downloaded`, "success");
  }


  function getEditorValues() {
    return {
      name: templateNameInput.value,
      subject: templateSubjectInput.value,
      body: templateBodyInput.value,
      attachmentIds: JSON.stringify(templateAttachmentField.getIds()),
      resumeLink: templateResumeLinkInput.value.trim(),
    };
  }

  function resetTemplateEditorBaseline() {
    templateEditorBaseline = getEditorValues();
    updateDirtyState();
  }

  function updateDirtyState() {
    if (!templateEditorBaseline) {
      saveTemplateButton.disabled = true;
      unsavedIndicator.classList.add("hidden");
      return;
    }

    const current = getEditorValues();
    const isDirty =
      current.name !== templateEditorBaseline.name ||
      current.subject !== templateEditorBaseline.subject ||
      current.body !== templateEditorBaseline.body ||
      current.attachmentIds !== templateEditorBaseline.attachmentIds ||
      current.resumeLink !== templateEditorBaseline.resumeLink;

    saveTemplateButton.disabled = !isDirty;
    unsavedIndicator.classList.toggle("hidden", !isDirty);
  }

  function loadTemplateIntoEditor(templateId) {
    const template = getTemplateById(templateId);
    if (!template) return;

    templateNameInput.value = template.name;
    templateSubjectInput.value = template.subject;
    templateBodyInput.value = template.body;
    templateBodyEditor.refresh();
    templateAttachmentField.setIds(template.attachmentIds || []);
    templateResumeLinkInput.value = template.resumeLink || "";
    resetTemplateEditorBaseline();
  }

  function updateTemplateActionButtons() {
    const template = getTemplateById(templateManageSelect.value);
    const isBuiltIn = template?.builtIn === true;

    deleteTemplateButton.disabled = isBuiltIn;
    deleteTemplateButton.classList.toggle("hidden", isBuiltIn);
    resetTemplateButton.classList.toggle("hidden", !isBuiltIn);
  }

  function saveTemplate() {
    const templateId = templateManageSelect.value;
    const name = templateNameInput.value.trim();
    const subject = templateSubjectInput.value.trim();
    const body = templateBodyInput.value.trim();

    if (!name || !subject || !body) {
      updateStatus("Template name, subject, and body are required.");
      return;
    }
    const resumeLink = templateResumeLinkInput.value.trim();
    if (resumeLink && !/^https?:\/\/\S+$/i.test(resumeLink)) {
      updateStatus("Resume link must start with http:// or https://");
      return;
    }

    const index = outreachTemplates.findIndex(
      (template) => template.id === templateId
    );
    if (index === -1) return;

    outreachTemplates[index] = {
      ...outreachTemplates[index],
      name,
      subject,
      body,
      attachmentIds: templateAttachmentField.getIds(),
      resumeLink,
    };

    chrome.storage.local.set({ outreachTemplates }, () => {
      populateOutreachTemplateSelect();
      populateTemplateManageSelect();
      populateDefaultTemplateSelect();
      templateManageSelect.value = templateId;
      updateTemplateActionButtons();
      resetTemplateEditorBaseline();
      flashButtonSuccess(saveTemplateButton);
      showToast("Template saved", "success");
      updateStatus("");
    });
  }

  function addNewTemplate() {
    const newTemplate = {
      id: "custom_" + Date.now(),
      name: "New Template",
      subject: "",
      body: "",
      attachmentIds: [],
      resumeLink: "",
      builtIn: false,
    };

    outreachTemplates.push(newTemplate);

    chrome.storage.local.set({ outreachTemplates }, () => {
      populateOutreachTemplateSelect();
      populateTemplateManageSelect();
      populateDefaultTemplateSelect();
      templateManageSelect.value = newTemplate.id;
      loadTemplateIntoEditor(newTemplate.id);
      updateTemplateActionButtons();
      showToast("New template created", "success");
    });
  }

  function deleteTemplate() {
    const templateId = templateManageSelect.value;
    const template = getTemplateById(templateId);

    if (!template || template.builtIn) return;
    if (outreachTemplates.length <= 1) {
      updateStatus("At least one template is required.");
      return;
    }

    if (!confirm(`Delete template "${template.name}"?`)) return;

    outreachTemplates = outreachTemplates.filter(
      (item) => item.id !== templateId
    );

    chrome.storage.local.get(["outreachTemplate"], (data) => {
      const updates = { outreachTemplates };
      if (data.outreachTemplate === templateId) {
        updates.outreachTemplate = outreachTemplates[0].id;
      }

      chrome.storage.local.set(updates, () => {
        populateOutreachTemplateSelect();
        populateTemplateManageSelect();
        populateDefaultTemplateSelect();
        templateManageSelect.value = outreachTemplates[0].id;
        loadTemplateIntoEditor(outreachTemplates[0].id);
        updateTemplateActionButtons();
        showToast("Template deleted", "success");
      });
    });
  }

  function resetTemplateToDefault() {
    const templateId = templateManageSelect.value;
    const defaultTemplate = DEFAULT_OUTREACH_TEMPLATES.find(
      (template) => template.id === templateId
    );

    if (!defaultTemplate) return;
    if (!confirm(`Reset "${defaultTemplate.name}" to default content?`)) return;

    const index = outreachTemplates.findIndex(
      (template) => template.id === templateId
    );
    if (index === -1) return;

    outreachTemplates[index] = {
      ...defaultTemplate,
      attachmentIds: outreachTemplates[index].attachmentIds || [],
      resumeLink: outreachTemplates[index].resumeLink || "",
    };

    chrome.storage.local.set({ outreachTemplates }, () => {
      loadTemplateIntoEditor(templateId);
      showToast("Template reset to default", "success");
    });
  }

  function openMailDraft() {
    if (!collectedEmails.length) {
      updateStatus("Collect emails first");
      return;
    }

    const subject = outreachSubjectInput.value.trim();
    const body = Markdown.toPlainText(outreachBodyInput.value).trim();

    if (!subject || !body) {
      updateStatus("Subject and message are required");
      return;
    }

    const draft = buildMailDraftUrlLimited(preferredMailClient, {
      bcc: collectedEmails,
      subject,
      body,
    });

    const attachCount = getTickedAttachmentIds().length;
    // With attachments, keep the popup open (a foreground tab would close it) so
    // the banner with the download buttons stays visible.
    chrome.tabs.create({ url: draft.url, active: attachCount === 0 }, (tab) => {
      draftTabId = tab?.id ?? null;
    });
    if (attachCount) showDraftBanner();
    if (draft.included < draft.total) {
      showToast(`Draft has ${draft.included} of ${draft.total} recipients — use Copy for the rest`, "success");
    } else {
      showToast(
        attachCount
          ? `Draft opened in a new tab — attach ${attachCount} file${attachCount === 1 ? "" : "s"}`
          : "Draft opened",
        "success"
      );
    }
    updateStatus("");
  }

  function openFullEditor(id) {
    const url = chrome.runtime.getURL(
      "editor.html" + (id ? "?id=" + encodeURIComponent(id) : "")
    );
    chrome.tabs.create({ url });
  }

  function saveOutreachEdits() {
    generatedSubject = outreachSubjectInput.value;
    generatedBody = outreachBodyInput.value;
    chrome.storage.local.set({
      generatedSubject,
      generatedBody,
    });
  }

  /* =============== SCROLL PROGRESS =============== */
  function showScrollProgress() {
    scrollProgressContainer.classList.remove("hidden");
  }

  function hideScrollProgress() {
    scrollProgressContainer.classList.add("hidden");
    scrollProgressFill.style.width = "0%";
    scrollProgressText.textContent = "Scrolling 0/0";
  }

  function updateScrollProgress(progress) {
    if (!progress) return;

    const current = progress.current || 0;
    const total = progress.total || 0;
    const percent = total > 0 ? Math.min(100, (current / total) * 100) : 0;

    scrollProgressFill.style.width = `${percent}%`;

    if (progress.phase === "extracting") {
      scrollProgressText.textContent = "Extracting emails...";
    } else {
      scrollProgressText.textContent = `Scrolling ${current}/${total}`;
    }
  }

  function setupStorageListener() {
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace !== "local") return;
      if (changes[DocStore.META_KEY] || changes.outreachTemplates) {
        renderOutreachAttachments();
      }
      handleCollectionStorageChanges(changes);
    });
  }

  /* =============== HELPERS =============== */
  function updateStatus(text) {
    statusText.textContent = text;
    if (text) {
      statusText.classList.remove("hidden");
    } else {
      statusText.classList.add("hidden");
    }
  }

  function hideResults() {
    hideDraftBanner();
    resultContainer.classList.add("hidden");
    outreachContainer.classList.add("hidden");
    collectedEmails = [];
  }

  function displayEmails(emails) {
    resultContainer.classList.remove("hidden");
    outreachContainer.classList.remove("hidden");
    emailCount.textContent = `Found ${emails.length} email${
      emails.length === 1 ? "" : "s"
    }`;
    emailList.textContent = emails.join("\n");
    applySelectedTemplate(true);
  }

  chrome.tabs.onActivated.addListener(() => {
    checkCurrentTab();
    loadState();
  });
});
