import { $, callFn, formData, toast, busy, salaryOptions } from "./app.js";

const form = $("#req");
if ($("#salary_band")) { $("#salary_band").innerHTML = salaryOptions("").replace("Not set", "Prefer not to say"); await import("./measure.js"); }
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }
  const btn = form.querySelector("button[type=submit]");
  busy(btn, true, "Sending…");
  try {
    const data = formData(form);
    if (form.elements.whatsapp) data.whatsapp = form.elements.whatsapp.checked;
    if ($("#salary_band") && !$('input[name="height_cm"]').value) { toast("Please add your height.", "err"); busy(btn, false); return; }
    const res = await callFn("submit-request", data);
    form.classList.add("hidden");
    const done = $("#done");
    if (res.duplicate && data.kind === "player") {
      done.querySelector("h2").textContent = res.status === "approved" ? "You're already with us" : "We already have your information";
      done.querySelector("p").textContent = "We'll be in touch with you directly.";
    } else if (res.duplicate) {
      done.querySelector("h2").textContent = res.status === "approved" ? "You're already approved" : "Request already received";
      done.querySelector("p").innerHTML = res.status === "approved"
        ? 'This email already has access. <a href="login.html">Log in</a>, or use "Forgot password" there to get a new link.'
        : "We already have a request with this email and will get back to you soon.";
    }
    done.classList.remove("hidden");
    done.scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (err) {
    toast(err.message, "err");
    busy(btn, false);
  }
});
