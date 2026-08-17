const API_URL = "https://mental-health-score-predictor-1-ih2b.onrender.com/predict";

const form = document.getElementById("predictForm");
const submitBtn = document.getElementById("submitBtn");
const btnText = document.getElementById("btnText");
const formAlert = document.getElementById("formAlert");
const formErrorPanel = document.getElementById("formErrorPanel");

const idleState = document.getElementById("idleState");
const loadingState = document.getElementById("loadingState");
const resultState = document.getElementById("resultState");

const gaugeFill = document.getElementById("gaugeFill");
const gaugeNeedle = document.getElementById("gaugeNeedle");
const scoreValue = document.getElementById("scoreValue");
const signalStrength = document.getElementById("signalStrength");
const signalDesc = document.getElementById("signalDesc");
const resetBtn = document.getElementById("resetBtn");

const stressGroup = document.getElementById("stressGroup");
const stressInput = document.getElementById("stress_level");

const GAUGE_ARC_LENGTH = 283;
const GAUGE_CENTER = { x: 110, y: 120, r: 90 };

// Numeric fields and their validation ranges (mirrors Pydantic model)
const numericFields = {
  age: { min: 10, max: 100 },
  avg_daily_usage_hours: { min: 0, max: 24 },
  daily_unlocks: { min: 0, max: Infinity },
  study_hours: { min: 0, max: 24 },
  physical_activity_hours: { min: 0, max: 24 },
  sleep_hours_per_night: { min: 0, max: 24 },
};

// ---------- Stress pill group ----------

stressGroup.addEventListener("click", (e) => {
  const btn = e.target.closest(".pill");
  if (!btn) return;
  stressGroup.querySelectorAll(".pill").forEach(p => p.classList.remove("active"));
  btn.classList.add("active");
  stressInput.value = btn.dataset.value;
  stressGroup.classList.remove("invalid");
  document.querySelector('.error-msg[data-for="stress_level"]').textContent = "";
});

// ---------- Panel state helpers ----------

function showPanel(state) {
  idleState.classList.toggle("hidden", state !== "idle");
  loadingState.classList.toggle("hidden", state !== "loading");
  resultState.classList.toggle("hidden", state !== "result");
}

function setGaugeAngle(fraction) {
  // fraction: 0 -> left end, 1 -> right end, along the semicircle
  const angle = Math.PI * (1 - fraction); // PI (left) to 0 (right)
  const x = GAUGE_CENTER.x - GAUGE_CENTER.r * Math.cos(angle);
  const y = GAUGE_CENTER.y - GAUGE_CENTER.r * Math.sin(angle);
  gaugeNeedle.setAttribute("cx", x);
  gaugeNeedle.setAttribute("cy", y);
}

function resetGauge() {
  gaugeFill.style.strokeDashoffset = String(GAUGE_ARC_LENGTH);
  setGaugeAngle(0);
}

// ---------- Validation & errors ----------

function clearErrors() {
  document.querySelectorAll(".error-msg").forEach(el => (el.textContent = ""));
  document.querySelectorAll(".invalid").forEach(el => el.classList.remove("invalid"));
  formAlert.classList.add("hidden");
  formAlert.textContent = "";
  formErrorPanel.classList.add("hidden");
  formErrorPanel.textContent = "";
}

function setFieldError(fieldName, message) {
  const input = document.getElementById(fieldName);
  const errorSpan = document.querySelector(`.error-msg[data-for="${fieldName}"]`);
  if (input) input.classList.add("invalid");
  if (errorSpan) errorSpan.textContent = message;
}

function showFormAlert(message) {
  formAlert.textContent = message;
  formAlert.classList.remove("hidden");
  formErrorPanel.textContent = message;
  formErrorPanel.classList.remove("hidden");
}

function setSubmitting(isSubmitting) {
  submitBtn.disabled = isSubmitting;
  btnText.textContent = isSubmitting ? "Predicting…" : "Read my signal";
}

function validateForm(data) {
  let isValid = true;

  const requiredFields = [
    "gender", "country", "academic_level", "most_used_platform", "purpose_of_use"
  ];
  requiredFields.forEach(field => {
    if (!data[field] || data[field].trim() === "") {
      setFieldError(field, "Required");
      isValid = false;
    }
  });

  if (!stressInput.value) {
    stressGroup.classList.add("invalid");
    document.querySelector('.error-msg[data-for="stress_level"]').textContent = "Please select one.";
    isValid = false;
  }

  Object.entries(numericFields).forEach(([field, rule]) => {
    const raw = data[field];
    if (raw === "" || raw === null || raw === undefined) {
      setFieldError(field, "Required");
      isValid = false;
      return;
    }
    const num = Number(raw);
    if (Number.isNaN(num)) {
      setFieldError(field, "Invalid number");
      isValid = false;
    } else if (num < rule.min || num > rule.max) {
      setFieldError(field, `Must be ${rule.min}–${rule.max}`);
      isValid = false;
    }
  });

  return isValid;
}

function buildPayload(formData) {
  return {
    age: Number(formData.get("age")),
    gender: formData.get("gender"),
    country: formData.get("country").trim(),
    academic_level: formData.get("academic_level"),
    most_used_platform: formData.get("most_used_platform"),
    purpose_of_use: formData.get("purpose_of_use"),
    avg_daily_usage_hours: Number(formData.get("avg_daily_usage_hours")),
    daily_unlocks: Number(formData.get("daily_unlocks")),
    study_hours: Number(formData.get("study_hours")),
    physical_activity_hours: Number(formData.get("physical_activity_hours")),
    sleep_hours_per_night: Number(formData.get("sleep_hours_per_night")),
    stress_level: stressInput.value,
  };
}

// ---------- Submit flow ----------

async function handleSubmit(e) {
  e.preventDefault();
  clearErrors();

  const formData = new FormData(form);
  const rawValues = Object.fromEntries(formData.entries());

  if (!validateForm(rawValues)) {
    showFormAlert("Please fix the highlighted fields before submitting.");
    return;
  }

  const payload = buildPayload(formData);
  setSubmitting(true);
  showPanel("loading");

  const minDelay = new Promise(resolve => setTimeout(resolve, 1000));

  try {
    const [response] = await Promise.all([
      fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
      minDelay,
    ]);

    if (!response.ok) {
      let message = `Request failed with status ${response.status}.`;
      try {
        const errBody = await response.json();
        if (errBody?.detail) {
          message = Array.isArray(errBody.detail)
            ? errBody.detail.map(d => `${d.loc?.slice(-1)[0]}: ${d.msg}`).join(" | ")
            : String(errBody.detail);
        }
      } catch (_) {}
      showPanel("idle");
      showFormAlert(message);
      return;
    }

    const result = await response.json();
    displayResult(result.predicted_mental_health_score);
  } catch (err) {
    showPanel("idle");
    showFormAlert("Could not reach the server. Make sure the API is running at " + API_URL + ".");
  } finally {
    setSubmitting(false);
  }
}

function displayResult(score) {
  const numericScore = Number(score);
  const max = numericScore > 10 ? Math.ceil(numericScore / 10) * 10 : 10;
  const fraction = Math.max(0, Math.min(1, numericScore / max));

  showPanel("result");

  requestAnimationFrame(() => {
    gaugeFill.style.strokeDashoffset = String(GAUGE_ARC_LENGTH * (1 - fraction));
    setGaugeAngle(fraction);
  });

  let strength = "Fair";
  let desc = "Your habits show a mixed pattern — some healthy signals, some worth adjusting.";
  if (fraction >= 0.66) {
    strength = "Strong";
    desc = "Your habits point to a well-supported, resilient baseline. Keep it up.";
  } else if (fraction < 0.34) {
    strength = "Weak";
    desc = "Your current habits may be putting strain on your wellbeing — small changes could help.";
  }

  signalStrength.textContent = `Signal: ${strength}`;
  signalDesc.textContent = desc;

  animateCount(numericScore, max);
}

function animateCount(target, max) {
  const duration = 900;
  const start = performance.now();
  const decimals = max === 10 ? 2 : 1;

  function tick(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const value = target * eased;
    scoreValue.textContent = value.toFixed(decimals);
    if (progress < 1) requestAnimationFrame(tick);
    else scoreValue.textContent = target.toFixed(decimals);
  }
  requestAnimationFrame(tick);
}

function resetForm() {
  form.reset();
  clearErrors();
  stressGroup.querySelectorAll(".pill").forEach(p => p.classList.remove("active"));
  stressInput.value = "";
  resetGauge();
  showPanel("idle");
}

form.addEventListener("submit", handleSubmit);
resetBtn.addEventListener("click", resetForm);
resetGauge();
