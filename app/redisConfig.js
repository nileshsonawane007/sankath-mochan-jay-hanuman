// // app/redisConfig.js
// import { QueueScheduler } from 'bullmq';

// // Redis connection settings
// export const connection = {
//   host: '127.0.0.1',
//   port: 6379,
//   // password: 'yourpassword', // if needed
// };

// // Default options for jobs
// export const defaultJobOptions = {
//   removeOnComplete: true,
//   removeOnFail: false,
//   attempts: 3,
// };


import { Redis } from 'ioredis';
import logger from './log.server.js';

// export const connection = new Redis({
//   host: '127.0.0.1', 
//   port: 6379,
//   maxRetriesPerRequest: null,
//   connectTimeout: 6000,
//   enableReadyCheck: true,
//   retryStrategy: (times) => {
//     console.log('retryStrategy', times);
//     return Math.min(times * 100, 3000);
//   }
// });

// export const connection = {
//     // user: process.env.REDIS_USER,
//     // host: process.env.REDIS_HOST,//'localhost',
//     // port: process.env.REDIS_PORT,
//     // password: process.env.REDIS_PASSWORD,
// };


export const connection = new Redis({
    host: '3qqzrc.easypanel.host',
    port: 6379,
    username: 'default',
    password: '38ZqiNtlOC71PRqc',
    maxRetriesPerRequest: null,
    connectTimeout: 6000,
    enableReadyCheck: true,
  //   db: 0,
  //   lazyConnect: true,
  });

connection.on('error', (error) => {
  if (error.message.includes('timeout')) {
    logger.error('Redis connection timeout', { error: error.message, stack: error.stack });
  } else {
    logger.error('Redis connection error', { error: error.message, stack: error.stack });
  }
});

// Default job options for BullMQ queues
export const defaultJobOptions = {
  attempts: 3, // 1 initial try + 2 retries
  backoff: {
    type: 'exponential',
    delay: 600000 // 10 minutes in milliseconds
  },
  removeOnComplete: { age: 7 * 24 * 3600 }, // 7 days
  removeOnFail: { age: 15 * 24 * 3600 } // 15 days
};