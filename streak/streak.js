/* Glow Up Streak '27
   Sign-ups and daily check-ins are sent to a Google Form owned by the clinic
   (responses land in a private Google Sheet). This phone also keeps its own
   copy in localStorage so the page can show the streak. */
(function () {
  "use strict";

  var FORM = "https://docs.google.com/forms/d/e/1FAIpQLSf1a4Xo-ueLt-ZvaND54pLWHovA1_zsQMjM05itPLd8r6434Q/formResponse";
  var F = {
    type: "entry.1299060218",
    phone: "entry.2143804178",
    name: "entry.63873542",
    ig: "entry.30283650",
    challenge: "entry.1687159231",
    visit: "entry.608684144",
    day: "entry.566632469",
    tasks: "entry.1843336079",
    streak: "entry.1219619955"
  };

  var SIGNUP_CLOSES = "2026-12-31"; // last day to sign up (IST)
  var LAST_DAY = "2027-01-04";      // last day the streak runs / visit day
  var KEY = "glowup27";

  var LEVELS = [
    { id: "steps", tag: "LVL 1", name: "10K Club", desc: "10,000 steps, every day", task: function () { return "Hit 10,000 steps today"; } },
    { id: "sugar", tag: "LVL 2", name: "Sugar Detox", desc: "No sugary drinks. Chai sugar too.", task: function () { return "No sugary drinks today, chai sugar too"; } },
    { id: "dopamine", tag: "LVL 3", name: "Dopamine Reset", desc: "No phone for the first hour after you wake up", task: function () { return "No phone for the first hour after waking"; } },
    { id: "plank", tag: "LVL 4", name: "Plank Ladder", desc: "30 sec on day 1, add 10 sec every day", task: function (n) { return "Hold a " + (30 + 10 * (n - 1)) + " second plank (day " + n + ")"; } },
    { id: "sleep", tag: "LVL 5", name: "Sleep Like a Pro", desc: "In bed by 11 PM, every night", task: function () { return "In bed by 11 PM last night"; } }
  ];
  var BOSS = { id: "boss", tag: "BOSS", name: "Boss Level", desc: "Any 3 of these at once" };

  /* ── Dates in India time ─────────────────────────────── */
  function todayIST() {
    var p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    return p; // YYYY-MM-DD
  }
  function addDays(iso, n) {
    var d = new Date(iso + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function diffDays(a, b) { // b - a
    return Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 86400000);
  }
  function label(iso) {
    var d = new Date(iso + "T00:00:00Z");
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
  }

  /* ── Storage ─────────────────────────────────────────── */
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} }

  function send(fields) {
    var body = new URLSearchParams();
    Object.keys(fields).forEach(function (k) { if (fields[k] != null) body.append(F[k], String(fields[k])); });
    return fetch(FORM, { method: "POST", mode: "no-cors", body: body });
  }

  function cleanPhone(v) {
    var d = (v || "").replace(/\D/g, "");
    if (d.length === 12 && d.indexOf("91") === 0) d = d.slice(2);
    if (d.length === 11 && d.charAt(0) === "0") d = d.slice(1);
    return /^[6-9]\d{9}$/.test(d) ? d : null;
  }

  function levelById(id) { return LEVELS.filter(function (l) { return l.id === id; })[0]; }
  function levelNames(p) {
    var names = p.levels.map(function (id) { return levelById(id).name; }).join(" + ");
    return p.boss ? "Boss Level: " + names : names;
  }

  function streakOf(p, today) {
    var n = 0, d = p.days[today] ? today : addDays(today, -1);
    while (p.days[d] && d >= p.start) { n++; d = addDays(d, -1); }
    return n;
  }

  /* ── Level cards and sign-up choices ─────────────────── */
  var grid = document.getElementById("levels");
  var choices = document.getElementById("s-levels");
  LEVELS.concat([BOSS]).forEach(function (l) {
    var card = document.createElement("div");
    card.className = "level" + (l.id === "boss" ? " boss" : "");
    card.innerHTML = '<span class="tag"></span><h3></h3><p></p>';
    card.querySelector(".tag").textContent = l.tag;
    card.querySelector("h3").textContent = l.name;
    card.querySelector("p").textContent = l.desc;
    grid.appendChild(card);

    var c = document.createElement("label");
    c.className = "choice";
    c.innerHTML = '<input type="checkbox" name="level"> <span><b></b> <span class="opt"></span></span>';
    c.querySelector("input").value = l.id;
    c.querySelector("b").textContent = l.name;
    c.querySelector(".opt").textContent = l.desc;
    choices.appendChild(c);
  });

  var bossHint = document.getElementById("boss-hint");
  choices.addEventListener("change", function (e) {
    var boxes = choices.querySelectorAll("input");
    var boss = choices.querySelector('input[value="boss"]').checked;
    bossHint.hidden = !boss;
    if (!boss && e.target.value !== "boss" && e.target.checked) {
      // Without Boss Level, only one level at a time.
      boxes.forEach(function (b) { if (b !== e.target && b.value !== "boss") b.checked = false; });
    }
  });

  /* ── Sign-up ─────────────────────────────────────────── */
  var signupForm = document.getElementById("signup-form");
  var signupMsg = document.getElementById("signup-msg");
  var today = todayIST();

  if (today > SIGNUP_CLOSES) {
    signupForm.hidden = true;
    document.getElementById("closed").hidden = false;
  }

  signupForm.addEventListener("submit", function (e) {
    e.preventDefault();
    signupMsg.className = "msg err";
    var name = document.getElementById("s-name").value.trim();
    var phone = cleanPhone(document.getElementById("s-phone").value);
    var ig = document.getElementById("s-ig").value.trim().replace(/^@?/, "@");
    if (ig === "@") ig = "";
    var picked = Array.prototype.map.call(choices.querySelectorAll("input:checked"), function (b) { return b.value; });
    var boss = picked.indexOf("boss") !== -1;
    var levels = picked.filter(function (v) { return v !== "boss"; });
    var visitEl = signupForm.querySelector('input[name="visit"]:checked');

    if (!name) { signupMsg.textContent = "Add your name."; return; }
    if (!phone) { signupMsg.textContent = "Add a 10-digit Indian mobile number."; return; }
    if (boss && levels.length !== 3) { signupMsg.textContent = "Boss Level: tick exactly 3 levels."; return; }
    if (!boss && levels.length !== 1) { signupMsg.textContent = "Pick a level."; return; }
    if (!visitEl) { signupMsg.textContent = "Pick the day you'll come in."; return; }
    if (!document.getElementById("s-consent").checked) { signupMsg.textContent = "Tick the box so we can save your streak."; return; }

    var p = { name: name, phone: phone, ig: ig, levels: levels, boss: boss, visit: visitEl.value, start: today, days: {} };
    var old = load();
    if (old && old.phone === phone) { p.days = old.days || {}; p.start = old.start || today; }

    var btn = signupForm.querySelector("button[type=submit]");
    btn.disabled = true;
    send({ type: "signup", phone: phone, name: name, ig: ig, challenge: levelNames(p), visit: p.visit, day: today })
      .then(function () {
        save(p);
        signupMsg.className = "msg ok";
        signupMsg.textContent = "You're in. Your streak starts today.";
        render();
        document.getElementById("today").scrollIntoView({ behavior: "smooth", block: "start" });
      })
      .catch(function () {
        signupMsg.textContent = "Couldn't reach the clinic just now. Check your internet and try again.";
      })
      .then(function () { btn.disabled = false; });
  });

  /* ── Today's check-in ────────────────────────────────── */
  var todayPanel = document.getElementById("today");
  var tasksEl = document.getElementById("tasks");
  var checkinBtn = document.getElementById("checkin-btn");
  var checkinMsg = document.getElementById("checkin-msg");

  function render() {
    var p = load();
    if (!p) { todayPanel.hidden = true; return; }
    todayPanel.hidden = false;
    document.getElementById("hello").textContent = "Hi " + p.name.split(" ")[0];
    document.getElementById("who").textContent = p.name + " (" + p.phone.slice(0, 2) + "******" + p.phone.slice(-2) + ")";
    var streak = streakOf(p, today);
    document.getElementById("streak-count").textContent = streak;

    // Chain from start to the last day
    var chain = document.getElementById("chain");
    chain.innerHTML = "";
    var total = Math.max(1, diffDays(p.start, LAST_DAY) + 1);
    for (var i = 0; i < total; i++) {
      var d = addDays(p.start, i);
      var el = document.createElement("div");
      el.className = "day" + (p.days[d] ? " done" : "") + (d === today ? " today" : "") + (d < today && !p.days[d] ? " missed" : "");
      el.textContent = label(d);
      chain.appendChild(el);
    }

    var dayN = diffDays(p.start, today) + 1;
    tasksEl.innerHTML = "";
    var over = today > LAST_DAY;
    var notStarted = today < p.start;
    p.levels.forEach(function (id) {
      var li = document.createElement("li");
      li.innerHTML = '<label><input type="checkbox"> <span></span></label>';
      li.querySelector("span").textContent = levelById(id).task(Math.max(1, dayN));
      var box = li.querySelector("input");
      box.value = id;
      if (p.days[today]) { box.checked = true; box.disabled = true; }
      tasksEl.appendChild(li);
    });

    document.getElementById("today-title").textContent = over ? "The streak is over" : "Day " + dayN + " check-in";
    if (over) {
      tasksEl.innerHTML = "";
      checkinBtn.hidden = true;
      checkinMsg.className = "msg ok";
      checkinMsg.textContent = "Thanks for playing. Your check-ins are saved with the clinic.";
    } else if (p.days[today]) {
      checkinBtn.disabled = true;
      checkinBtn.classList.add("done");
      checkinBtn.textContent = "Today's locked in";
      checkinMsg.className = "msg ok";
      checkinMsg.textContent = "Come back tomorrow to keep it going.";
    } else {
      checkinBtn.disabled = notStarted;
      checkinBtn.classList.remove("done");
      checkinBtn.textContent = "Lock in today";
      checkinMsg.className = "msg";
      checkinMsg.textContent = "Tick everything you did today.";
    }
  }

  document.getElementById("checkin-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var p = load();
    if (!p || p.days[today]) return;
    var boxes = tasksEl.querySelectorAll("input");
    var all = Array.prototype.every.call(boxes, function (b) { return b.checked; });
    if (!all) {
      checkinMsg.className = "msg err";
      checkinMsg.textContent = "Tick every task to lock in the day.";
      return;
    }
    var dayN = diffDays(p.start, today) + 1;
    p.days[today] = p.levels.slice();
    var streak = streakOf(p, today);
    var done = p.levels.map(function (id) { return levelById(id).task(dayN); }).join("; ");
    checkinBtn.disabled = true;
    send({ type: "checkin", phone: p.phone, name: p.name, ig: p.ig, challenge: levelNames(p), visit: p.visit, day: today, tasks: done, streak: streak })
      .then(function () { save(p); render(); })
      .catch(function () {
        delete p.days[today];
        checkinBtn.disabled = false;
        checkinMsg.className = "msg err";
        checkinMsg.textContent = "Couldn't reach the clinic just now. Check your internet and try again.";
      });
  });

  document.getElementById("switch").addEventListener("click", function () {
    if (confirm("Remove this sign-up from this phone? Your check-ins stay saved with the clinic.")) {
      localStorage.removeItem(KEY);
      render();
      document.getElementById("signup").scrollIntoView({ behavior: "smooth" });
    }
  });

  render();
})();
