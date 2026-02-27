// Called when you click the toolbar button
browser.action.onClicked.addListener(async (tab) => {
  if (!tab || tab.id == null) return;

  try {
    await browser.tabs.sendMessage(tab.id, { type: "prepare-and-print" });
  } catch (err) {
    // Content script might not be ready or URL not matched
    console.error("Error sending prepare-and-print message:", err);
  }
});