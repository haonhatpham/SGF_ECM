import app from './app';
import { appConfig } from './config/app';

app.listen(appConfig.port, () => {
  console.log(`Server running on http://localhost:${appConfig.port}`);
  console.log(`Environment: ${appConfig.nodeEnv}`);
});
