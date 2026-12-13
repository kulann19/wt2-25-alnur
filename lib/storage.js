const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const DATA_FOLDER = path.join(__dirname, '..', 'data');
const HISTORY_FILE = path.join(DATA_FOLDER, 'history.json');

let queue = Promise.resolve();

function addToQueue(task) {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

async function readHistory() {
  try {
    const text = await fs.readFile(HISTORY_FILE, 'utf8');
    return JSON.parse(text);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

async function writeHistory(items) {
  await fs.mkdir(DATA_FOLDER, { recursive: true });
  await fs.writeFile(HISTORY_FILE, JSON.stringify(items, null, 2));
}

async function createFileIfMissing() {
  try {
    await fs.access(HISTORY_FILE);
  } catch {
    await writeHistory([]);
  }
}

function addRecord(input, result) {
  return addToQueue(async () => {
    const items = await readHistory();
    const record = {
      id: crypto.randomUUID(),
      input: input,
      result: result,
      createdAt: new Date().toISOString()
    };
    items.push(record);
    await writeHistory(items);
    return record;
  });
}

async function getHistory(limit) {
  const items = await readHistory();
  return items.reverse().slice(0, limit);
}

function clearHistory() {
  return addToQueue(() => writeHistory([]));
}

module.exports = { addRecord, getHistory, clearHistory, createFileIfMissing };
