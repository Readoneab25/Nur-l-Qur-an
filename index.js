(function () {
  const cont = document.getElementById("cont");
  const tog = document.getElementById("tog");
  const to = document.getElementById("to");
  const contact = document.getElementById("contact");

  function openMenu() {
    if (!cont) return;
    cont.classList.add("open");
    if (tog) {
      tog.hidden = true;
      tog.setAttribute("aria-expanded", "true");
    }
    if (to) to.hidden = false;
  }

  function closeMenu() {
    if (!cont) return;
    cont.classList.remove("open");
    if (tog) {
      tog.hidden = false;
      tog.setAttribute("aria-expanded", "false");
    }
    if (to) to.hidden = true;
  }

  if (tog) tog.addEventListener("click", openMenu);
  if (to) to.addEventListener("click", closeMenu);

  // Close menu when a nav link is chosen (mobile)
  if (cont) {
    cont.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeMenu);
    });
  }

  // Close when clicking the hero sections
  ["s1", "s2"].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) el.addEventListener("click", closeMenu);
  });

  if (contact) {
    contact.addEventListener("click", function () {
      window.location.href = "https://wa.me/2349138907913";
    });
  }
})();
