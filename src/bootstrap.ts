import { App } from './app';
import { cherkoeService } from './services/cherkoe/cherkoe';
import { notifyError } from './common/utils';

// Create and start the app
const appInstance = new App();
appInstance.startServer();

// Re-read the channel every minute so alerts and GET /cherkoe/log don't depend on API traffic.
// Render free sleeps after 15 min without requests; UptimeRobot pings /health every 5 min to keep it up.
if (!process.env.VERCEL) {
  let polling = false; // a hung Telegram read must not pile up a new poll every minute
  setInterval(() => {
    if (polling) return;
    polling = true;
    cherkoeService
      .getSchedule()
      .catch((e) => notifyError(`cherkoe poll failed: ${e?.message ?? e}`))
      .finally(() => (polling = false));
  }, 60_000);
}

// Export for Vercel (if this is your entry point for Vercel)
export default appInstance.app;
