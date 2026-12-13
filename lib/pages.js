const fs = require("fs/promises");
const path = require("path");
const { PLANS } = require("./calculator");
const { escapeHtml } = require("./http-utils");

const FORM_FILE = path.join(__dirname, "..", "public", "index.html");

const STUDENT = {
  name: "Kulan Alnur",
  id: "253241",
  group: "SE-2524",
  variant: 25,
  domain: "City Bike Sharing",
};

const CATEGORY_TEXT = {
  optimal: "Optimal: you chose the cheapest plan",
  acceptable: "Acceptable: small overpay (up to 500 KZT)",
  overpaying: "Overpaying: another plan is much cheaper",
};

function footer() {
  return `<footer>${STUDENT.name} · Student ID: ${STUDENT.id} · Variant ${STUDENT.variant}</footer>`;
}

function layout(title, content) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header><a href="/">City Bike Sharing</a> <nav><a href="/">Calculator</a> <a href="/about">About</a></nav></header>
  <main>
${content}
  </main>
  ${footer()}
</body>
</html>`;
}

function errorText(message) {
  if (!message) return "";
  return `<p class="field-error">${escapeHtml(message)}</p>`;
}

async function formPage(values, errors) {
  let html = await fs.readFile(FORM_FILE, "utf8");
  const hasErrors = Object.keys(errors).length > 0;

  const replacements = {
    errorBox: hasErrors
      ? '<div class="error-box">Please fix the errors below.</div>'
      : "",
    minutes: escapeHtml(values.minutes || ""),
    distance: escapeHtml(values.distance || ""),
    "selected-pay-as-you-go": values.plan === "pay-as-you-go" ? "selected" : "",
    "selected-day-pass": values.plan === "day-pass" ? "selected" : "",
    "selected-subscription": values.plan === "subscription" ? "selected" : "",
    minutesError: errorText(errors.minutes),
    planError: errorText(errors.plan),
    distanceError: errorText(errors.distance),
    footer: footer(),
  };

  for (const key in replacements) {
    html = html.replaceAll(`{{${key}}}`, replacements[key]);
  }
  return html;
}

function historyTable(items) {
  if (items.length === 0) {
    return "<p>No calculations yet.</p>";
  }

  let rows = "";
  for (const item of items) {
    rows += `<tr>
      <td>${new Date(item.createdAt).toLocaleString("en-GB")}</td>
      <td>${item.input.minutes} min</td>
      <td>${PLANS[item.input.plan].name}</td>
      <td>${item.input.distance} km</td>
      <td>${PLANS[item.result.cheapestPlan].name}</td>
      <td><span class="badge ${item.result.category}">${item.result.category}</span></td>
    </tr>`;
  }

  return `<div class="table-wrap"><table>
    <tr><th>Date</th><th>Minutes</th><th>Plan</th><th>Distance</th><th>Cheapest</th><th>Category</th></tr>
    ${rows}
  </table></div>`;
}

function resultPage(record, lastTen) {
  const input = record.input;
  const result = record.result;

  let fareRows = "";
  for (const key in result.fares) {
    let marks = "";
    if (key === result.cheapestPlan) marks += " <strong>(cheapest)</strong>";
    if (key === input.plan) marks += " <em>(your plan)</em>";
    fareRows += `<tr><td>${PLANS[key].name}${marks}</td><td>${result.fares[key]} KZT</td></tr>`;
  }

  const content = `
    <h1>Result</h1>
    <section class="card">
      <h2>Your ride</h2>
      <p>Ride time: <strong>${input.minutes} min</strong></p>
      <p>Plan: <strong>${PLANS[input.plan].name}</strong></p>
      <p>Distance: <strong>${input.distance} km</strong></p>
    </section>

    <section class="card">
      <h2>Fare for each plan</h2>
      <table>
        <tr><th>Plan</th><th>Fare</th></tr>
        ${fareRows}
      </table>
      <p>Cheapest plan: <strong>${PLANS[result.cheapestPlan].name}</strong></p>
      <p>Your overpay: <strong>${result.overpay} KZT</strong></p>
      <p class="category ${result.category}">${CATEGORY_TEXT[result.category]}</p>
      <p>CO₂ saved: <strong>${Math.round(result.co2SavedGrams)} g</strong> (${(result.co2SavedGrams / 1000).toFixed(2)} kg)</p>
    </section>

    <p class="links"><a href="/">Calculate again</a> <a href="#history">Last 10 calculations</a></p>

    <section class="card" id="history">
      <h2>Last 10 calculations</h2>
      ${historyTable(lastTen)}
    </section>`;

  return layout("Result - City Bike Sharing", content);
}

function aboutPage() {
  const content = `
    <h1>About</h1>
    <section class="card">
      <p>Name: <strong>${STUDENT.name}</strong></p>
      <p>Student ID: <strong>${STUDENT.id}</strong></p>
      <p>Group: <strong>${STUDENT.group}</strong></p>
      <p>Variant: <strong>${STUDENT.variant}</strong></p>
      <p>Domain: <strong>${STUDENT.domain}</strong></p>
    </section>`;
  return layout("About - City Bike Sharing", content);
}

function errorPage(status, title, message) {
  const content = `
    <h1>${status} ${title}</h1>
    <p>${escapeHtml(message)}</p>
    <p class="links"><a href="/">Back to the calculator</a></p>`;
  return layout(`${status} ${title}`, content);
}

module.exports = { formPage, resultPage, aboutPage, errorPage };
