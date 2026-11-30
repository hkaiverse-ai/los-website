"use strict";

for (const link of document.querySelectorAll("[data-open-details]")) {
  link.addEventListener("click", () => {
    document.querySelector(link.hash).open = true;
  });
}
