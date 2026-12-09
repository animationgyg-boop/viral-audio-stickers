chrome.action.onClicked.addListener(() => {
  const studioUrl = chrome.runtime.getURL("studio.html");
  chrome.tabs.query({ url: studioUrl }, (tabs) => {
    if (tabs && tabs.length > 0 && tabs[0].id) {
      chrome.tabs.update(tabs[0].id, { active: true });
    } else {
      chrome.tabs.create({ url: studioUrl });
    }
  });
});
