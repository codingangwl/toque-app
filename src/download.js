// Saves a file the app generated (CSV or JSON backup) without any server: the content never
// leaves the device unless the owner chooses where to send it.

const isTouchDevice = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

/**
 * On phones it opens the share sheet ("Guardar en Archivos", Drive, AirDrop...), because a plain
 * download is unreliable in an iPhone home-screen app. Elsewhere it downloads the file.
 * @returns {Promise<boolean>} false if the owner cancelled the share sheet.
 */
export async function saveFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });

  if (isTouchDevice() && typeof File === 'function' && navigator.canShare) {
    const file = new File([blob], filename, { type: mimeType });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        return true;
      } catch (error) {
        if (error.name === 'AbortError') return false; // the owner closed the share sheet
        // any other error: fall back to a normal download below
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before freeing the memory.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
