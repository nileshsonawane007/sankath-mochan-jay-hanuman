import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import express from 'express';
import expressBasicAuth from 'express-basic-auth';

// Create a Redis connection used by both Queue and Worker
const connection = new IORedis({ maxRetriesPerRequest: null });

// Create and export a Queue so other modules can add jobs
export const ProductTagSyncQueue = new Queue('tagsSync', { connection });
export const ProductMetafieldSyncQueue = new Queue('metafieldSync', { connection });

export async function addJobs() {
  // Example jobs from the guide
  await ProductTagSyncQueue.add('myJobName', { foo: 'bar' });
  await ProductTagSyncQueue.add('myJobName', { qux: 'baz' });
  await ProductMetafieldSyncQueue.add('myJobName', { foo: 'bar' });
  await ProductMetafieldSyncQueue.add('myJobName', { qux: 'baz' });
}

// Create Workers to process jobs from the queues
export const tagsWorker = new Worker(
  'tagsSync',
  async job => {
    // Job processing logic for tags
    console.log('Processing tags job', job.id, job.name, job.data);
    return { processed: true };
  },
  { connection },
);

export const metafieldWorker = new Worker(
  'metafieldSync',
  async job => {
    // Job processing logic for metafields
    console.log('Processing metafield job', job.id, job.name, job.data);
    return { processed: true };
  },
  { connection },
);

// Attach listeners for completed and failed jobs
tagsWorker.on('completed', job => {
  console.log(`${job.id} has completed!`);
});

tagsWorker.on('failed', (job, err) => {
  console.log(`${job?.id} has failed with ${err?.message}`);
});

metafieldWorker.on('completed', job => {
  console.log(`metafield ${job.id} has completed!`);
});

metafieldWorker.on('failed', (job, err) => {
  console.log(`metafield ${job?.id} has failed with ${err?.message}`);
});

// Optional: Set up Bull Board for monitoring
const app = express();
const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath('/admin/queues');

createBullBoard({
  queues: [new BullMQAdapter(ProductTagSyncQueue), new BullMQAdapter(ProductMetafieldSyncQueue)],
  serverAdapter,
});

// Basic auth for the UI — using fixed credentials (no env vars)
const uiUser = 'admin';
const uiPass = 'password';

// Fixed UI port (do not read from env)
const port = 3007;

app.use(
  '/admin/queues',
  expressBasicAuth({
    users: { [uiUser]: uiPass },
    challenge: true,
  }),
  serverAdapter.getRouter(),
);

app.listen(port, () => {
  console.log(`Bull Board is running on http://localhost:${port}/admin/queues`);
});

// Graceful shutdown
async function shutdown() {
  try {
    console.log('Shutting down workers, queues and Redis connection...');
    await tagsWorker.close();
    await metafieldWorker.close();
    await ProductTagSyncQueue.close();
    await ProductMetafieldSyncQueue.close();
    await connection.quit();
    process.exit(0);
  } catch (err) {
    console.error('Error during shutdown', err);
    process.exit(1);
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);