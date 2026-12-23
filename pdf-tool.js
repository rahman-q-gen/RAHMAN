(() => {
  "use strict";

  const dialog = document.querySelector("#pdf-tool-dialog");
  const launch = document.querySelector(".pdf-project-launch");
  const close = dialog.querySelector(".pdf-tool-close");
  const modeButtons = [...dialog.querySelectorAll("[data-pdf-mode]")];
  const mergeForm = dialog.querySelector("#pdf-merge-form");
  const splitForm = dialog.querySelector("#pdf-split-form");
  const mergeList = mergeForm.querySelector(".pdf-tool-files");
  const mergeHelp = mergeForm.querySelector(".pdf-tool-help");
  const mergeSubmit = mergeForm.querySelector('button[type="submit"]');
  const splitControls = splitForm.querySelector(".pdf-tool-split-range");
  const splitRange = splitForm.querySelector("#pdf-split-range");
  const splitName = splitForm.querySelector(".pdf-tool-split-name");
  const splitDetail = splitForm.querySelector(".pdf-tool-split-detail");
  const status = dialog.querySelector("#pdf-tool-status");
  const download = dialog.querySelector("#pdf-tool-download");

  const mergeFiles = [];
  let splitFile;
  let nextFileId = 0;
  let busy = false;
  let downloadUrl;

  function showStatus(message = "", error = false) {
    status.toggleAttribute("data-error", error);
    status.textContent = message;
  }

  function clearResult() {
    if (downloadUrl) {
      const previousUrl = downloadUrl;
      // Leave it available briefly for a download already handed to the browser.
      window.setTimeout(() => URL.revokeObjectURL(previousUrl), 60_000);
      downloadUrl = undefined;
    }
    download.hidden = true;
    download.removeAttribute("href");
    showStatus();
    dialog.querySelector('[aria-invalid="true"]')?.removeAttribute("aria-invalid");
  }

  function setBusy(value) {
    busy = value;
    close.disabled = value;
    modeButtons.forEach((button) => { button.disabled = value; });
    mergeForm.querySelector("fieldset").disabled = value;
    splitForm.querySelector("fieldset").disabled = value;
  }

  function selectMode(mode) {
    clearResult();
    mergeForm.hidden = mode !== "merge";
    splitForm.hidden = mode !== "split";
    modeButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.pdfMode === mode));
    });
  }

  launch.addEventListener("click", () => {
    selectMode("merge");
    dialog.showModal();
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("cancel", (event) => {
    if (busy) event.preventDefault();
  });
  dialog.addEventListener("close", () => launch.focus());
  modeButtons.forEach((button) => {
    button.addEventListener("click", () => selectMode(button.dataset.pdfMode));
  });

  function pageCountLabel(count) {
    return count === 1 ? "1 page" : `${count} pages`;
  }

  async function openPdf(file) {
    let doc;
    try {
      doc = await window.PDFLib.PDFDocument.load(await file.arrayBuffer(), {
        updateMetadata: false,
      });
    } catch (error) {
      // The browser build emits a plain Error for encrypted documents.
      if (error.message?.startsWith("Input document to `PDFDocument.load` is encrypted.")) {
        throw new Error(`${file.name} is protected. Choose an unlocked copy.`);
      }
      throw new Error(`${file.name} could not be opened as a PDF.`);
    }

    const pageCount = doc.getPageCount();
    if (!pageCount) throw new Error(`${file.name} has no pages.`);
    return { doc, name: file.name, pageCount, range: "" };
  }

  async function run(message, task) {
    if (busy) return;
    clearResult();
    setBusy(true);
    showStatus(message);
    let focusTarget;
    try {
      focusTarget = await task();
    } finally {
      setBusy(false);
      if (focusTarget && dialog.open) focusTarget.focus();
    }
  }

  function addButton(container, text, label, disabled, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.setAttribute("aria-label", label);
    button.title = label;
    button.disabled = disabled;
    button.addEventListener("click", action);
    container.append(button);
    return button;
  }

  function renderMergeFiles() {
    mergeList.replaceChildren();
    mergeHelp.hidden = mergeFiles.length === 0;
    mergeSubmit.hidden = mergeFiles.length < 2;

    mergeFiles.forEach((file, index) => {
      const row = document.createElement("li");
      row.className = "pdf-tool-file";
      const top = document.createElement("div");
      top.className = "pdf-tool-file-top";
      const title = document.createElement("div");
      title.className = "pdf-tool-file-title";
      const name = document.createElement("strong");
      name.textContent = `${index + 1}. ${file.name}`;
      const count = document.createElement("span");
      count.className = "pdf-tool-count";
      count.textContent = pageCountLabel(file.pageCount);
      title.append(name, count);

      const actions = document.createElement("div");
      actions.className = "pdf-tool-file-actions";
      addButton(actions, "↑", `Move ${file.name} up`, index === 0, () => moveFile(index, -1));
      addButton(actions, "↓", `Move ${file.name} down`, index === mergeFiles.length - 1, () => moveFile(index, 1));
      addButton(actions, "×", `Remove ${file.name}`, false, () => {
        clearResult();
        mergeFiles.splice(index, 1);
        renderMergeFiles();
        const nextRow = mergeList.children[Math.min(index, mergeFiles.length - 1)];
        (nextRow?.querySelector('input[type="text"]') ?? mergeForm.querySelector(".pdf-tool-picker")).focus();
      });

      top.append(title, actions);
      const range = document.createElement("input");
      range.type = "text";
      range.id = file.rangeId;
      range.value = file.range;
      range.placeholder = "All pages or e.g. 1–3, 5";
      range.autocomplete = "off";
      range.spellcheck = false;

      const label = document.createElement("label");
      label.htmlFor = file.rangeId;
      label.textContent = "Page ranges";
      range.setAttribute("aria-label", `Page ranges for file ${index + 1}, ${file.name}`);
      range.addEventListener("input", () => {
        file.range = range.value;
        clearResult();
      });

      row.append(top, label, range);
      mergeList.append(row);
    });
  }

  function moveFile(index, direction) {
    clearResult();
    const destination = index + direction;
    const [file] = mergeFiles.splice(index, 1);
    mergeFiles.splice(destination, 0, file);
    renderMergeFiles();
    document.getElementById(file.rangeId).focus();
    showStatus(`${file.name} moved to position ${destination + 1}.`);
  }

  function bindPicker(form, multiple, handleFiles) {
    const picker = form.querySelector(".pdf-tool-picker");
    const input = form.querySelector('input[type="file"]');

    async function acceptFiles(files) {
      if (busy || !files.length) return;
      if (!multiple && files.length !== 1) {
        clearResult();
        showStatus("Choose one PDF for Split.", true);
        return;
      }
      if (!window.PDFLib?.PDFDocument) {
        clearResult();
        showStatus("The PDF library could not load. Check the deployed files and reload the page.", true);
        return;
      }
      await handleFiles([...files], picker);
    }

    picker.addEventListener("click", () => input.click());
    input.addEventListener("change", () => {
      const files = [...input.files];
      input.value = "";
      void acceptFiles(files);
    });
    picker.addEventListener("dragover", (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = busy ? "none" : "copy";
      if (!busy) picker.classList.add("is-dragging");
    });
    picker.addEventListener("dragleave", (event) => {
      if (!picker.contains(event.relatedTarget)) picker.classList.remove("is-dragging");
    });
    picker.addEventListener("drop", (event) => {
      event.preventDefault();
      picker.classList.remove("is-dragging");
      void acceptFiles(event.dataTransfer.files);
    });
  }

  dialog.addEventListener("dragover", (event) => event.preventDefault());
  dialog.addEventListener("drop", (event) => event.preventDefault());

  bindPicker(mergeForm, true, (files, picker) => run("Reading PDF files…", async () => {
    const errors = [];
    let added = 0;
    for (const file of files) {
      try {
        const entry = await openPdf(file);
        entry.rangeId = `pdf-merge-range-${++nextFileId}`;
        mergeFiles.push(entry);
        added++;
      } catch (error) {
        errors.push(error.message);
      }
    }
    renderMergeFiles();
    const count = added ? `${added} PDF${added === 1 ? "" : "s"} added. ` : "";
    const guidance = mergeFiles.length === 1 ? "Add another PDF to merge." : "";
    showStatus([count.trim(), ...errors, guidance].filter(Boolean).join(" "), errors.length > 0);
    return picker;
  }));

  bindPicker(splitForm, false, (files, picker) => run("Reading PDF…", async () => {
    try {
      splitFile = await openPdf(files[0]);
      splitName.textContent = splitFile.name;
      splitDetail.textContent = `${pageCountLabel(splitFile.pageCount)} · Choose or drop another PDF to replace`;
      splitRange.value = "";
      splitControls.hidden = false;
      showStatus();
      return splitRange;
    } catch (error) {
      const guidance = splitFile ? " The previous PDF is still selected." : "";
      showStatus(error.message + guidance, true);
      return picker;
    }
  }));

  splitRange.addEventListener("input", clearResult);

  function parsePages(value, pageCount, allowBlank) {
    const normalized = value.trim()
      .replace(/[০-৯]/g, (digit) => String("০১২৩৪৫৬৭৮৯".indexOf(digit)))
      .replace(/[–—−]/g, "-");
    if (!normalized) {
      if (allowBlank) return Array.from({ length: pageCount }, (_, index) => index);
      throw new Error("Enter at least one page or page range.");
    }

    const indexes = new Set();
    for (const item of normalized.split(",")) {
      const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(item.trim());
      if (!match) throw new Error("Use page numbers or ranges separated by commas, such as 1–3, 5.");
      const first = Number(match[1]);
      const last = Number(match[2] ?? match[1]);
      if (!(first >= 1 && last <= pageCount && first <= last)) {
        throw new Error(`Use ascending ranges and page numbers from 1 to ${pageCount}.`);
      }
      for (let number = first; number <= last; number++) indexes.add(number - 1);
    }
    return [...indexes];
  }

  function selectPages(file, field, allowBlank) {
    try {
      return { doc: file.doc, indexes: parsePages(field.value, file.pageCount, allowBlank) };
    } catch (error) {
      field.setAttribute("aria-invalid", "true");
      field.focus();
      showStatus(`${file.name} — ${error.message}`, true);
      return null;
    }
  }

  function generatePdf(selections, filename, actionButton) {
    return run("Creating your PDF…", async () => {
      try {
        const output = await window.PDFLib.PDFDocument.create();
        for (const { doc, indexes } of selections) {
          const pages = await output.copyPages(doc, indexes);
          pages.forEach((page) => output.addPage(page));
        }

        const bytes = await output.save();
        downloadUrl = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
        download.href = downloadUrl;
        download.download = filename;
        download.hidden = false;
        download.click();
        showStatus(`PDF ready · ${pageCountLabel(output.getPageCount())}`);
        return download;
      } catch {
        showStatus("The PDF could not be created. Try fewer pages or a different PDF.", true);
        return actionButton;
      }
    });
  }

  mergeForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (busy || mergeFiles.length < 2) return;
    clearResult();
    const selections = [];
    for (const file of mergeFiles) {
      const selection = selectPages(file, document.getElementById(file.rangeId), true);
      if (!selection) return;
      selections.push(selection);
    }
    void generatePdf(selections, "merged.pdf", mergeSubmit);
  });

  splitForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (busy || !splitFile) return;
    clearResult();
    const selection = selectPages(splitFile, splitRange, false);
    if (!selection) return;
    const stem = splitFile.name.replace(/\.pdf$/i, "") || "document";
    void generatePdf([selection], `${stem}-selected-pages.pdf`, splitForm.querySelector('button[type="submit"]'));
  });
})();
