'use strict';
// MV3 popups are destroyed on focus loss — keep this minimal.
document.getElementById('optionsBtn').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});
