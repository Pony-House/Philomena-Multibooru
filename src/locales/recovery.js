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
};
export default recovery;
