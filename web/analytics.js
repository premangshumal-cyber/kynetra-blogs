import { inject } from '@vercel/analytics';
import { startReaderAnalytics } from './reader-analytics.js';

startReaderAnalytics(()=>inject({beforeSend:event=>{
 const url=new URL(event.url,location.origin);
 return url.searchParams.has('q')?null:event;
}}),window);
