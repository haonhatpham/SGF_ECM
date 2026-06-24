import app from './app';
import { appConfig } from './config/app';
import { logger } from './config/logger';
import prisma from './config/database';

const server = app.listen(appConfig.port, () => {
  logger.info(
    { port: appConfig.port, env: appConfig.nodeEnv },
    `Server running on http://localhost:${appConfig.port}`,
  );
});

function shutdown(signal: string): void {
  logger.info(`${signal} received, shutting down gracefully`);
  server.close(async () => {
    await prisma.$disconnect();
    logger.info('Server closed');
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
