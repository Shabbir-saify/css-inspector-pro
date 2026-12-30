// Opening the popup turns the inspector on, or off if it is already on
(async function() {
  const status = document.getElementById('status');

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const [{ result: isOn }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    });

    status.textContent = isOn
      ? 'Inspector is on. Click any element on the page. Press Esc to stop.'
      : 'Inspector is off.';

    setTimeout(() => {
      window.close();
    }, 1500);
  } catch {
    // Chrome blocks extensions on some pages, such as chrome:// and the Web Store
    status.textContent = 'Chrome does not allow extensions on this page. Open a normal website and try again.';
  }
})();
