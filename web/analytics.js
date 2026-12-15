import { inject } from '@vercel/analytics';
import { startReaderAnalytics } from './reader-analytics.js';

startReaderAnalytics(inject, window);
