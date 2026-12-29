import { MessageType } from '../shared/constants.js';
import { SHOPEE_URL_PATTERNS } from '../shared/shopee/regions.js';
import { DetailRunStore } from '../shared/storage/detail-run-store.js';
import { HistoryStore } from '../shared/storage/history-store.js';
import { DetailWorkerCoordinator } from './detail-worker-coordinator.js';

const NETWORK_HOOK_FILE = 'src/injected/network-hook.js';
const CONTENT_BOOTSTRAP_FILE = 'src/content/bootstrap.js';

const historyStore = new HistoryStore();
const detailWorkers = new DetailWorkerCoordinator({ store: new DetailRunStore(), tabs: chrome.tabs, windows: chrome.windows });

const TAB_MESSAGE_HANDLERS = Object.freeze({
  [MessageType.RECORD_SNAPSHOT]: async (message) => {
    await historyStore.record(message.snapshot);

    return { ok: true };
  },
  [MessageType.BEGIN_DETAIL_WORKER]: (message, tabId) => detailWorkers.begin(tabId, message),
  [MessageType.CANCEL_DETAIL_WORKER]: (_message, tabId) => detailWorkers.cancel(tabId),
  [MessageType.CLAIM_DETAIL_TASK]: (_message, tabId) => detailWorkers.claim(tabId),
  [MessageType.FINISH_DETAIL_TASK]: (message, tabId) => detailWorkers.complete(tabId, message),
});

const PANEL_MESSAGE_HANDLERS = Object.freeze({
  [MessageType.SET_TRACKED]: async (message) => {
    await historyStore.setTracked(message.entity, Boolean(message.tracked));

    return { ok: true };
  },
});

chrome.runtime.onInstalled.addListener(() => {
  enableSidePanelOnActionClick();
  injectIntoOpenShopeeTabs();
});

chrome.runtime.onStartup.addListener(enableSidePanelOnActionClick);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const tabId = sender.tab?.id;
  const handler = tabId != null ? TAB_MESSAGE_HANDLERS[message?.type] : PANEL_MESSAGE_HANDLERS[message?.type];

  if (!handler) {
    return false;
  }

  handler(message, tabId)
    .then(sendResponse)
    .catch((error) => sendResponse({ ok: false, error: String(error) }));

  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  detailWorkers.handleTabRemoved(tabId).catch((error) => console.error('[Shopee Analytics] Could not end a detail run.', error));
});

function enableSidePanelOnActionClick() {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error('[Shopee Analytics] Could not configure the side panel.', error));
}

async function injectIntoOpenShopeeTabs() {
  const tabs = await chrome.tabs.query({ url: [...SHOPEE_URL_PATTERNS] });

  await Promise.allSettled(tabs.map((tab) => injectIntoTab(tab.id)));
}

async function injectIntoTab(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: [NETWORK_HOOK_FILE],
    world: 'MAIN',
    injectImmediately: true,
  });

  await chrome.scripting.executeScript({
    target: { tabId },
    files: [CONTENT_BOOTSTRAP_FILE],
    injectImmediately: true,
  });
}
