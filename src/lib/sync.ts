import { fullSyncOutline } from './backend/syncHelpers';
fullSyncOutline().then(r => { 
  if (r.summary) {
    console.log(JSON.stringify(r.summary, null, 2));
  }
  process.exit(r.success ? 0 : 1); 
});