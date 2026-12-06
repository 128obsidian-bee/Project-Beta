(() => {
  const STORAGE_KEY = "lyfjshsLeaveRequests";
  const pad = (value) => String(value).padStart(2, "0");
  const toDateString = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  function getRequests() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const requests = JSON.parse(saved);
    if (!Array.isArray(requests)) throw new Error("Saved request data is invalid.");
    return requests;
  }

  function saveRequests(requests) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
  }

  function countLeavesOnDate(requests, department, dateString) {
    return requests.filter((request) => {
      const status = String(request.status || "Pending").toLowerCase();
      const start = request.start_date;
      const end = request.end_date || start;
      return request.department === department && status !== "rejected" && start && end && start <= dateString && dateString <= end;
    }).length;
  }

  function findFullDate(requests, department, startString, endString) {
    const date = new Date(`${startString}T00:00:00`);
    const lastDate = new Date(`${endString}T00:00:00`);
    while (date <= lastDate) {
      const dateString = toDateString(date);
      if (countLeavesOnDate(requests, department, dateString) >= 5) return dateString;
      date.setDate(date.getDate() + 1);
    }
    return null;
  }

  const historyLink = document.getElementById("history-link");
  if (historyLink) {
    historyLink.addEventListener("click", () => {
      sessionStorage.setItem("lyfjshsHistoryAccess", "allowed");
    });
  }

  if (document.body.dataset.page === "history") {
    const allowed = sessionStorage.getItem("lyfjshsHistoryAccess") === "allowed";
    sessionStorage.removeItem("lyfjshsHistoryAccess");
    if (!allowed) {
      window.location.replace("approver.html");
      return;
    }
  }

  const form = document.getElementById("leave-form");
  if (form) {
    const startInput = document.getElementById("start");
    const endInput = document.getElementById("end");
    const departmentInput = document.getElementById("department");
    const leaveTypeInput = document.getElementById("type");
    const message = document.getElementById("form-message");
    const calendar = document.getElementById("calendar");
    const monthLabel = document.getElementById("calendar-month");
    let viewDate = new Date(today.getFullYear(), today.getMonth(), 1);
    const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    startInput.min = toDateString(today);
    endInput.min = startInput.value || toDateString(today);

    function renderCalendar() {
      const year = viewDate.getFullYear();
      const month = viewDate.getMonth();
      monthLabel.textContent = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(viewDate);
      document.getElementById("prev-month").disabled = viewDate <= currentMonth;
      calendar.replaceChildren();
      ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].forEach((name) => {
        const heading = document.createElement("div");
        heading.className = "dow";
        heading.textContent = name;
        calendar.appendChild(heading);
      });

      const offset = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      let savedRequests = [];
      if (departmentInput.value) {
        try {
          savedRequests = getRequests();
        } catch (error) {
          savedRequests = [];
        }
      }
      for (let i = 0; i < offset; i += 1) {
        const blank = document.createElement("span");
        blank.setAttribute("aria-hidden", "true");
        calendar.appendChild(blank);
      }
      for (let day = 1; day <= daysInMonth; day += 1) {
        const date = new Date(year, month, day);
        const dateString = toDateString(date);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "day";
        button.textContent = String(day);
        const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(date);
        const leavesBooked = departmentInput.value
          ? countLeavesOnDate(savedRequests, departmentInput.value, dateString)
          : null;
        const leaveTypeCanExceedCapacity = ["Emergency", "Sick", "Maternity", "Paternity"].includes(leaveTypeInput.value);
        if (leavesBooked !== null) {
          const slotsLeft = Math.max(0, 5 - leavesBooked);
          button.classList.add(slotsLeft > 0 ? "free" : "full");
          button.setAttribute("aria-label", `${dateLabel}: ${slotsLeft > 0 ? `${slotsLeft} leave slot${slotsLeft === 1 ? "" : "s"} available` : `full, 5 leaves${leaveTypeCanExceedCapacity ? "; eligible leave types may still be requested" : ""}`}`);
          if (slotsLeft === 0 && !leaveTypeCanExceedCapacity) button.disabled = true;
        } else {
          button.setAttribute("aria-label", dateLabel);
        }
        if (date < today) button.classList.add("past");
        button.disabled = button.disabled || date < today;
        if (dateString === startInput.value) {
          button.classList.add("selected");
          button.setAttribute("aria-pressed", "true");
        }
        button.addEventListener("click", () => {
          startInput.value = dateString;
          startInput.dispatchEvent(new Event("change", { bubbles: true }));
        });
        calendar.appendChild(button);
      }
    }

    document.getElementById("prev-month").addEventListener("click", () => {
      if (viewDate <= currentMonth) return;
      viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
      renderCalendar();
    });
    document.getElementById("next-month").addEventListener("click", () => {
      viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1);
      renderCalendar();
    });
    departmentInput.addEventListener("change", renderCalendar);
    leaveTypeInput.addEventListener("change", renderCalendar);
    window.addEventListener("storage", (event) => {
      if (event.key === STORAGE_KEY) renderCalendar();
    });

    startInput.addEventListener("change", () => {
      endInput.min = startInput.value || toDateString(today);
      if (endInput.value && endInput.value < startInput.value) endInput.value = startInput.value;
      if (startInput.value) {
        const selected = new Date(`${startInput.value}T00:00:00`);
        viewDate = new Date(selected.getFullYear(), selected.getMonth(), 1);
      }
      renderCalendar();
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      message.hidden = true;
      if (!form.reportValidity()) return;
      if (endInput.value < startInput.value) {
        endInput.setCustomValidity("End date must be the same as or later than the start date.");
        endInput.reportValidity();
        endInput.setCustomValidity("");
        return;
      }

      const submitButton = form.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      try {
        const request = Object.fromEntries(new FormData(form).entries());
        const requests = getRequests();
        const leaveTypeCanExceedCapacity = ["Emergency", "Sick", "Maternity", "Paternity"].includes(request.leave_type);
        const fullDate = leaveTypeCanExceedCapacity
          ? null
          : findFullDate(requests, request.department, request.start_date, request.end_date);
        if (fullDate) {
          throw new Error(`This department already has 5 leaves on ${fullDate}. Please choose different dates or an eligible leave type.`);
        }
        request.id = `LYF-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
        request.status = "Pending";
        request.submittedAt = new Date().toISOString();
        request.reviewedAt = null;
        requests.unshift(request);
        saveRequests(requests);

        message.classList.remove("error");
        message.replaceChildren(document.createTextNode("Request saved in this browser. "));
        const link = document.createElement("a");
        link.href = "status.html";
        link.textContent = "Check request status";
        message.append(link, document.createTextNode("."));
        message.hidden = false;
        form.reset();
        startInput.min = toDateString(today);
        endInput.min = toDateString(today);
        viewDate = new Date(today.getFullYear(), today.getMonth(), 1);
        renderCalendar();
        message.focus();
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (error) {
        message.textContent = error.message || "Unable to save the request in this browser.";
        message.classList.add("error");
        message.hidden = false;
      } finally {
        submitButton.disabled = false;
      }
    });
    renderCalendar();
  }

  const statusForm = document.getElementById("status-form");
  if (statusForm) {
    const result = document.getElementById("status-results");
    const teacherIdInput = document.getElementById("status-teacher-id");
    statusForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!statusForm.reportValidity()) return;
      result.replaceChildren();
      result.className = "request-list";
      try {
        const teacherId = teacherIdInput.value.trim();
        if (!teacherId) return;
        const requests = getRequests().filter((request) => String(request.teacher_id).trim() === teacherId);
        if (!requests.length) {
          result.className = "status-result error";
          result.textContent = "No leave requests for this school ID were found in this browser.";
          result.hidden = false;
          return;
        }
        const title = document.createElement("h2");
        title.textContent = `Your requests (${requests.length})`;
        const list = document.createElement("div");
        list.className = "request-list";
        requests.forEach((request) => {
          const card = document.createElement("article");
          card.className = "request-card";
          const heading = document.createElement("h3");
          heading.append(document.createTextNode(`${request.leave_type || "Leave request"} — `));
          const status = document.createElement("span");
          const statusText = request.status || "Pending";
          status.className = `status-label ${statusText.toLowerCase()}`;
          status.textContent = statusText;
          heading.appendChild(status);
          const details = document.createElement("dl");
          [
            ["Dates", `${request.start_date || "—"} to ${request.end_date || "—"}`],
            ["Reason", request.reason],
            ["Submitted", request.submittedAt ? new Date(request.submittedAt).toLocaleString() : "—"],
          ].forEach(([label, value]) => {
            const term = document.createElement("dt");
            term.textContent = label;
            const description = document.createElement("dd");
            description.textContent = value || "—";
            details.append(term, description);
          });
          card.append(heading, details);
          list.appendChild(card);
        });
        result.className = "status-result";
        result.append(title, list);
        result.hidden = false;
      } catch (error) {
        result.className = "status-result error";
        result.textContent = error.message || "Unable to read saved requests.";
        result.hidden = false;
      }
    });
  }

  const approverList = document.getElementById("approver-requests");
  if (approverList) {
    const message = document.getElementById("approver-message");
    const historyOnly = document.body.dataset.page === "history";

    function renderApproverRequests() {
      approverList.replaceChildren();
      try {
        const requests = getRequests();
        const pendingRequests = requests.filter((request) => (request.status || "Pending") === "Pending");
        const reviewedRequests = requests.filter((request) => (request.status || "Pending") !== "Pending");
        const visibleRequests = historyOnly ? reviewedRequests : pendingRequests;
        if (!visibleRequests.length) {
          const empty = document.createElement("p");
          empty.className = "empty-state";
          empty.textContent = historyOnly ? "There are no reviewed requests yet." : "There are no pending leave requests.";
          approverList.appendChild(empty);
        }
        visibleRequests.forEach((request) => {
          const card = document.createElement("article");
          card.className = "request-card approver-card";
          const heading = document.createElement("h2");
          const leaveType = request.leave_type || "Leave request";
          const typeClass = {
            Emergency: "emergency",
            Sick: "sick",
            Maternity: "maternity",
            Paternity: "paternity",
            Vacation: "vacation",
            "Solo Parent": "solo-parent",
            Study: "study",
          }[leaveType] || "other";
          const typeBadge = document.createElement("span");
          typeBadge.className = `leave-type leave-type-${typeClass}`;
          typeBadge.textContent = leaveType;
          const statusLabel = document.createElement("span");
          statusLabel.className = "leave-status-label";
          statusLabel.textContent = request.status || "Pending";
          heading.append(typeBadge, document.createTextNode(" — "), statusLabel);
          const details = document.createElement("dl");
          [
            ["Teacher", request.name],
            ["School ID", request.teacher_id],
            ["Department", request.department],
            ["Contact", request.contact ? `+63 ${request.contact}` : "—"],
            ["Dates", `${request.start_date || "—"} to ${request.end_date || "—"}`],
            ["Reason", request.reason],
            ["Submitted", request.submittedAt ? new Date(request.submittedAt).toLocaleString() : "—"],
          ].forEach(([label, value]) => {
            const term = document.createElement("dt");
            term.textContent = label;
            const description = document.createElement("dd");
            description.textContent = value || "—";
            details.append(term, description);
          });
          const actions = document.createElement("div");
          actions.className = "approver-actions";
          if ((request.status || "Pending") === "Pending") {
            ["Approved", "Rejected"].forEach((status) => {
              const button = document.createElement("button");
              button.type = "button";
              button.className = `decision-btn ${status.toLowerCase()}`;
              button.dataset.requestId = request.id;
              button.dataset.status = status;
              button.textContent = status === "Approved" ? "Approve" : "Reject";
              actions.appendChild(button);
            });
          } else {
            const current = document.createElement("span");
            current.className = `decision-status ${String(request.status).toLowerCase()}`;
            current.textContent = `Status: ${request.status}`;
            actions.appendChild(current);
          }
          card.append(heading, details, actions);
          approverList.appendChild(card);
        });
      } catch (error) {
        const failure = document.createElement("p");
        failure.className = "empty-state";
        failure.textContent = error.message || "Unable to read saved requests.";
        approverList.appendChild(failure);
      }
    }

    approverList.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-request-id]");
      if (!button) return;
      try {
        const requests = getRequests();
        const request = requests.find((item) => item.id === button.dataset.requestId);
        if (!request || request.status !== "Pending") throw new Error("This request has already been reviewed or no longer exists.");
        request.status = button.dataset.status;
        request.reviewedAt = new Date().toISOString();
        saveRequests(requests);
        message.textContent = `Request marked ${request.status.toLowerCase()}.`;
        message.classList.remove("error");
        message.hidden = false;
        renderApproverRequests();
      } catch (error) {
        message.textContent = error.message || "Unable to update this request.";
        message.classList.add("error");
        message.hidden = false;
      }
    });

    window.addEventListener("storage", (event) => {
      if (event.key === STORAGE_KEY) renderApproverRequests();
    });

    renderApproverRequests();
  }
})();
