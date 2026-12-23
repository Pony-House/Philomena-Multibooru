/**
 * Bundle only the recovery screen with the application so it works without a catalog download.
 * @type {Record<string, {error:string,retry:string}>} Error explanation and reload button by locale.
 */
const recovery = {
  en: { error: 'Could not load the language. Check your connection.', retry: 'Retry' },
  'pt-BR': {
    error: 'Não foi possível carregar o idioma. Verifique sua conexão.',
    retry: 'Tentar novamente',
  },
  ru: { error: 'Не удалось загрузить язык. Проверьте подключение.', retry: 'Повторить' },
  es: { error: 'No se pudo cargar el idioma. Comprueba la conexión.', retry: 'Reintentar' },
  he: { error: 'טעינת השפה נכשלה. יש לבדוק את החיבור.', retry: 'ניסיון חוזר' },
  uk: { error: 'Не вдалося завантажити мову. Перевірте з’єднання.', retry: 'Повторити' },
  it: { error: 'Impossibile caricare la lingua. Verifica la connessione.', retry: 'Riprova' },
  fr: { error: 'Impossible de charger la langue. Vérifiez votre connexion.', retry: 'Réessayer' },
  ar: { error: 'تعذر تحميل اللغة. تحقق من الاتصال.', retry: 'إعادة المحاولة' },
  zh: { error: '无法加载语言。请检查网络连接。', retry: '重试' },
  ja: { error: '言語を読み込めません。接続を確認してください。', retry: '再試行' },
  ko: { error: '언어를 불러올 수 없습니다. 연결을 확인하세요.', retry: '다시 시도' },
};
export default recovery;
