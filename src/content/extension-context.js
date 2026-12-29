export function isExtensionContextValid() {
  try {
    return Boolean(chrome.runtime?.id);
  } catch {
    return false;
  }
}

export async function sendRuntimeMessage(message) {
  if (!isExtensionContextValid()) {
    throw new Error('The extension was reloaded or removed.');
  }

  return chrome.runtime.sendMessage(message);
}
