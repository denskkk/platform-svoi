/** Есть ли куда вернуться внутри сайта (а не на чужую страницу или пустую вкладку). */
export function canGoBack(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.history.length <= 1) return false;
  try {
    const ref = document.referrer;
    // Переход внутри приложения без перезагрузки referrer не меняет, а при прямом заходе он пуст или чужой
    if (ref && new URL(ref).origin !== window.location.origin) return false;
  } catch { /* ignore */ }
  return (window.history.state?.idx ?? 1) > 0 || !!document.referrer;
}
