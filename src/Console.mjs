import TinyDebugger from 'tiny-essentials/libs/tools/TinyDebugger';

/**
 * A debug instance.
 */
const debug = new TinyDebugger({
  logger: console,
  id: '[_main_class_Web_reset_]',
  debugMode: import.meta.env.DEV,
  canEmitLogs: false,
  useLogColors: true,
});

/**
 * A logger instance.
 */
export const logger = debug.toConsole();
