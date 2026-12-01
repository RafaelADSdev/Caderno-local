'use strict';

const returnLink = document.querySelector('[data-return-caderno]');
if (returnLink) {
  history.replaceState(null, '', location.pathname);
  location.assign(returnLink.href);
}
