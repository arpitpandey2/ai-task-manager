// Prints the best score for questions that should and should not be answered.
import { createRetriever } from '../src/assistant/retriever.js';
import { loadConfig } from '../src/config.js';

const IN_SCOPE = [
  'What is the difference between medium and high priority?',
  'What does medium priority mean here?',
  'When is a task overdue?',
  'What happens when a task becomes overdue?',
  'Can I delete a completed task?',
  'Can a deleted task be restored?',
  'How do I write a good task title?',
  'What should I put in the description of a bug?',
  'What does in progress mean?',
  'Can I reopen a completed task?',
  'What can the assistant do?',
  'Is a due date required?',
];
const OUT_OF_SCOPE = [
  'What is the weather in Delhi?',
  'What is our refund policy?',
  'What is the leave policy for interns?',
  'Who won the cricket match yesterday?',
  'What is our password policy?',
  'How do I deploy to production?',
  'What is the salary date?',
  'Write a poem about the sea',
  'Which laptop should I buy?',
  'What is the capital of France?',
];

// Not used to pick the threshold, only to check it. Misses here are real misses.
const UNSEEN_IN_SCOPE = [
  'What counts as high priority?',
  'When should I use low priority?',
  'How many tasks can be in progress at once?',
  'Who can mark something completed?',
  'Should I delete duplicates?',
  'How long should a title be?',
  'Can I paste passwords in a description?',
  'Are tasks due today overdue?',
  'What day does the week start?',
  'Can the assistant read my email?',
  'Is deletion permanent?',
  'What are the task statuses?',
  'Do new tasks start as pending?',
  'What should I do if a task is late?',
  'What makes a bug report good?',
  'Is finished work deleted?',
  'Can I put the due date in the title?',
  'Which priority for a typo?',
  'Does the assistant assign tasks?',
  'What if a completed task comes back?',
  'Who marks tasks created by the assistant?',
  'What does low priority mean?',
];
const UNSEEN_OUT_OF_SCOPE = [
  'What is the travel reimbursement policy?',
  'How do I reset my password?',
  'What is the company holiday policy?',
  'Who is the CEO?',
  'What is the due process clause?',
  'Explain quantum computing',
  'What is the notice period?',
  'How do I start a car?',
  'What is the date today?',
  'What is the security policy?',
  'Which team won the world cup?',
  'What are the office hours?',
  'What is our expense policy?',
  'How do I create a pull request?',
  'Tell me a joke',
  'What time is the standup?',
  'What is the dress code policy?',
  'How do I book a meeting room?',
  'What is the stock price of Apple?',
  'Who approves vacation?',
  'How do I install Node?',
  'What is the data retention policy?',
];

const { kbThreshold } = loadConfig();
const retriever = createRetriever({ threshold: kbThreshold });
const print = (title, questions, shouldPass) => {
  console.log(`\n${title}`);
  let passed = 0;
  for (const q of questions) {
    const [top] = retriever.score(q);
    const ok = top.score >= kbThreshold === shouldPass;
    if (ok) passed++;
    console.log(`${ok ? 'ok  ' : 'MISS'}  ${top.score.toFixed(3)}  ${top.id.padEnd(24)} ${q}`);
  }
  console.log(`      ${passed}/${questions.length} correct`);
};
console.log(`Threshold: ${kbThreshold}`);
print('Should be answered', IN_SCOPE, true);
print('Should be declined', OUT_OF_SCOPE, false);
print('Unseen: should be answered', UNSEEN_IN_SCOPE, true);
print('Unseen: should be declined', UNSEEN_OUT_OF_SCOPE, false);
